import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServiceHost, readSessionEventRequest } from '@openchamber/sdk';
import { normalizeRelPath } from '../shared/coverage.ts';
import { LIVE_LOOP_DECISION_INSTRUCTION } from '../shared/nudge.ts';
import type {
  ClassifiedFileDiff,
  DecisionEntry,
  DiagramSpec,
  ReviewCallout,
  SemanticHunkOverride,
  WhiteboardReview,
} from '../shared/schema.ts';
import {
  getProjectStoreDir,
  isValidReviewId,
  listProjects,
  listReviews,
  readReview,
  writeReview,
} from '../shared/storage.ts';
import { mapDiffHunksToSymbols } from './ast.ts';
import { buildClassifiedDiffs, getWorkspaceChangeStatus, loadGitAttributeOverrides } from './classifier.ts';
import {
  BadRequestError,
  NotFoundError,
  PathTraversalError,
  getReviewDiff,
  getReviewFreshness,
  isValidGitRef,
  readFileSnippet,
  resolveDefaultDiffRefs,
} from './git.ts';

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_WATCHERS = 16;
const WATCH_DEBOUNCE_MS = 200;
const serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
const port = Number.parseInt(process.env.OPENCHAMBER_SERVICE_PORT ?? process.env.PORT ?? '0', 10) || 0;

interface StoreWatcherEntry {
  watcher: fs.FSWatcher;
  timer: NodeJS.Timeout | null;
}

const storeWatchers = new Map<string, StoreWatcherEntry>();

function closeWatcherEntry(entry: StoreWatcherEntry): void {
  if (entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }
  try {
    entry.watcher.close();
  } catch {
    // ignore watcher close errors
  }
}

function emitRefreshBestEffort(projectDir: string): void {
  if (!process.env.OPENCHAMBER_HOST_CALLBACK_URL) return;
  try {
    const host = createServiceHost({ env: process.env });
    void host.emit('whiteboard:refresh', { directory: projectDir }).catch(() => {});
  } catch {
    // ignore callback errors
  }
}

function watchProjectStore(projectDir: string): void {
  const normalized = path.resolve(projectDir);
  if (storeWatchers.has(normalized)) return;

  if (storeWatchers.size >= MAX_WATCHERS) {
    const oldestKey = storeWatchers.keys().next().value;
    if (oldestKey) {
      const oldest = storeWatchers.get(oldestKey);
      if (oldest) closeWatcherEntry(oldest);
      storeWatchers.delete(oldestKey);
    }
  }

  const storeDir = getProjectStoreDir(normalized);
  try {
    fs.mkdirSync(storeDir, { recursive: true });
    const entry: StoreWatcherEntry = {
      timer: null,
      watcher: fs.watch(storeDir, { persistent: false }, (_eventType, filename) => {
        const name = typeof filename === 'string' ? filename : null;
        if (name && (name.endsWith('.tmp') || !name.endsWith('.json'))) {
          return;
        }
        if (entry.timer) clearTimeout(entry.timer);
        entry.timer = setTimeout(() => {
          entry.timer = null;
          emitRefreshBestEffort(normalized);
        }, WATCH_DEBOUNCE_MS);
      }),
    };
    entry.watcher.on('error', () => {
      closeWatcherEntry(entry);
      storeWatchers.delete(normalized);
    });
    storeWatchers.set(normalized, entry);
  } catch {
    // Best-effort live watch; polling / manual refresh still works
  }
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function isAuthorized(req: http.IncomingMessage): boolean {
  if (!serviceToken) return true;
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return false;
  const provided = header.slice('Bearer '.length);
  const expectedBuf = Buffer.from(serviceToken, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async function readBody(req: http.IncomingMessage): Promise<string> {
  return await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new BadRequestError('Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function requireProjectDir(url: URL): string {
  const raw = url.searchParams.get('dir')?.trim();
  if (!raw) {
    throw new BadRequestError('Missing required "dir" query parameter.');
  }
  return path.resolve(raw);
}

function requireExistingDir(projectDir: string): void {
  if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
    throw new NotFoundError(`Project directory not found: ${projectDir}`);
  }
}

function parseOptionalInt(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestError(`Invalid integer parameter "${value}".`);
  }
  return parsed;
}

async function computeEnrichedDiff(
  projectDir: string,
  baseRef: string,
  headRef: string,
  overrides: SemanticHunkOverride[],
  fileFilter?: string,
): Promise<ClassifiedFileDiff[]> {
  const parsedFiles = await getReviewDiff(projectDir, baseRef, headRef, fileFilter);
  const gitAttributes = loadGitAttributeOverrides(projectDir);
  const files = buildClassifiedDiffs(parsedFiles, overrides, gitAttributes);
  await Promise.all(
    files.map(async (file) => {
      if (file.status === 'deleted') return;
      if (file.category !== 'logic' && file.category !== 'test') return;
      try {
        const symbols = await mapDiffHunksToSymbols(projectDir, file.filePath, file.rawDiff);
        if (symbols.length > 0) {
          file.hunkSymbols = symbols;
        }
      } catch {
        // AST enrichment is best-effort; never fail diff response
      }
    }),
  );
  return files;
}

function parseJsonBody(raw: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestError('Request body must be valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadRequestError('Request body must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

function sanitizeIncomingOverrides(raw: unknown): SemanticHunkOverride[] {
  if (!Array.isArray(raw)) {
    throw new BadRequestError('"overrides" must be an array.');
  }
  const result: SemanticHunkOverride[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const filePath = typeof obj.filePath === 'string' ? normalizeRelPath(obj.filePath) : '';
    const symbol = typeof obj.symbol === 'string' ? obj.symbol.trim() : '';
    const pseudocode = typeof obj.pseudocode === 'string' ? obj.pseudocode.trim() : '';
    const imp =
      obj.importance === 'high' || obj.importance === 'medium' || obj.importance === 'low'
        ? obj.importance
        : 'medium';
    if (!filePath || !symbol || !pseudocode) continue;
    result.push({
      filePath,
      symbol,
      pseudocode,
      importance: imp,
      ...(typeof obj.collapsedByDefault === 'boolean'
        ? { collapsedByDefault: obj.collapsedByDefault }
        : {}),
    });
  }
  return result;
}

function upsertOverrides(
  existing: SemanticHunkOverride[],
  incoming: SemanticHunkOverride[],
): SemanticHunkOverride[] {
  const merged = [...existing];
  const keyIndex = new Map<string, number>();
  merged.forEach((entry, idx) => {
    keyIndex.set(`${normalizeRelPath(entry.filePath)}::${entry.symbol}`, idx);
  });
  for (const entry of incoming) {
    const key = `${normalizeRelPath(entry.filePath)}::${entry.symbol}`;
    const existingIdx = keyIndex.get(key);
    if (existingIdx !== undefined) {
      merged[existingIdx] = entry;
    } else {
      keyIndex.set(key, merged.length);
      merged.push(entry);
    }
  }
  return merged;
}

const server = http.createServer(async (req, res) => {
  try {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return;
    }

    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'GET' && pathname === '/health') {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === 'POST' && pathname === '/session-events') {
      const rawBody = await readBody(req);
      const parsed = readSessionEventRequest(rawBody);
      if (!parsed) {
        sendJson(res, 400, { ok: false, error: 'Invalid session event payload.' });
        return;
      }
      if (process.env.OPENCHAMBER_HOST_CALLBACK_URL) {
        try {
          const host = createServiceHost({ env: process.env });
          await host.emit('whiteboard:refresh', {
            directory: parsed.event.project.directory,
            sessionId: parsed.event.session.id,
            trigger: parsed.event.type,
          });
        } catch {
          // Best-effort panel refresh notification; do not fail session-events delivery
        }
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === 'GET' && pathname === '/projects') {
      const projects = listProjects();
      sendJson(res, 200, { projects });
      return;
    }

    if (method === 'POST' && pathname === '/instructions') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body = parseJsonBody(await readBody(req));
      const decisionTracking = body.decisionTracking;
      if (decisionTracking !== 'on-demand' && decisionTracking !== 'live-loop') {
        throw new BadRequestError('decisionTracking must be "on-demand" or "live-loop".');
      }

      const text = decisionTracking === 'live-loop' ? LIVE_LOOP_DECISION_INSTRUCTION : '';
      if (!process.env.OPENCHAMBER_HOST_CALLBACK_URL) {
        sendJson(res, 200, { applied: false, decisionTracking, reason: 'no-host-callback' });
        return;
      }

      try {
        const host = createServiceHost({ env: process.env });
        await host.setInstructions(projectDir, text);
        sendJson(res, 200, {
          applied: true,
          decisionTracking,
          instructionLength: text.length,
        });
      } catch (err) {
        sendJson(res, 200, {
          applied: false,
          decisionTracking,
          warning: err instanceof Error ? err.message : String(err),
        });
      }
      return;
    }

    if (method === 'GET' && pathname === '/change-status') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const summaries = listReviews(projectDir);
      const existingHeadShas = new Set<string>();
      for (const item of summaries) {
        if (item.mode === 'explain' || !item.baseRef.trim()) continue;
        const full = readReview(projectDir, item.id);
        if (full?.headSha) {
          existingHeadShas.add(full.headSha.toLowerCase());
        }
      }
      const status = await getWorkspaceChangeStatus(projectDir, existingHeadShas);
      sendJson(res, 200, status);
      return;
    }

    if (method === 'GET' && pathname === '/diff-preview') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const { baseRef, headRef, headSha } = await resolveDefaultDiffRefs(
        projectDir,
        url.searchParams.get('base') ?? undefined,
        url.searchParams.get('head') ?? undefined,
      );
      const files = await computeEnrichedDiff(projectDir, baseRef, headRef, []);
      sendJson(res, 200, {
        baseRef,
        headRef,
        ...(headSha ? { headSha } : {}),
        files,
      });
      return;
    }

    if (method === 'GET' && pathname === '/reviews') {
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const reviews = listReviews(projectDir);
      sendJson(res, 200, { reviews });
      return;
    }

    if (method === 'POST' && pathname === '/reviews') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body = parseJsonBody(await readBody(req));

      const baseRef = typeof body.baseRef === 'string' ? body.baseRef.trim() : '';
      const headRef = typeof body.headRef === 'string' && body.headRef.trim() ? body.headRef.trim() : 'HEAD';
      const summary = typeof body.summary === 'string' ? body.summary.trim() : '';

      if (!isValidGitRef(baseRef)) {
        throw new BadRequestError(`Invalid baseRef "${baseRef}".`);
      }
      if (!isValidGitRef(headRef)) {
        throw new BadRequestError(`Invalid headRef "${headRef}".`);
      }
      if (!summary) {
        throw new BadRequestError('Review "summary" is required.');
      }

      const rawHeadSha = typeof body.headSha === 'string' ? body.headSha.trim() : '';
      const headSha = /^[0-9a-f]{7,40}$/i.test(rawHeadSha) ? rawHeadSha : undefined;

      const diagrams = Array.isArray(body.diagrams) ? (body.diagrams as DiagramSpec[]) : [];
      const hunkOverrides = Array.isArray(body.hunkOverrides)
        ? sanitizeIncomingOverrides(body.hunkOverrides)
        : [];
      const decisions = Array.isArray(body.decisions) ? (body.decisions as DecisionEntry[]) : [];
      const callouts = Array.isArray(body.callouts) ? (body.callouts as ReviewCallout[]) : undefined;

      const now = new Date().toISOString();
      const review: WhiteboardReview = {
        id: `rev_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        projectDir,
        mode: 'diff',
        baseRef,
        headRef,
        ...(headSha ? { headSha } : {}),
        createdAt: now,
        updatedAt: now,
        summary,
        diagrams,
        hunkOverrides,
        decisions,
        ...(callouts && callouts.length > 0 ? { callouts } : {}),
      };

      writeReview(review);
      watchProjectStore(projectDir);
      emitRefreshBestEffort(projectDir);
      sendJson(res, 201, { review });
      return;
    }

    const overridesMatch = pathname.match(/^\/reviews\/([^/]+)\/overrides$/);
    if (method === 'POST' && overridesMatch) {
      const reviewId = decodeURIComponent(overridesMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`);
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`);
      }
      const body = parseJsonBody(await readBody(req));
      const incoming = sanitizeIncomingOverrides(body.overrides);
      if (incoming.length === 0) {
        throw new BadRequestError('No valid hunk overrides provided.');
      }
      review.hunkOverrides = upsertOverrides(review.hunkOverrides ?? [], incoming);
      review.updatedAt = new Date().toISOString();
      writeReview(review);
      emitRefreshBestEffort(projectDir);
      sendJson(res, 200, { review });
      return;
    }

    const reviewMatch = pathname.match(/^\/reviews\/([^/]+)$/);
    if (method === 'GET' && reviewMatch) {
      const reviewId = decodeURIComponent(reviewMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`);
      }
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`);
      }
      sendJson(res, 200, review);
      return;
    }

    const diffMatch = pathname.match(/^\/reviews\/([^/]+)\/diff$/);
    if (method === 'GET' && diffMatch) {
      const reviewId = decodeURIComponent(diffMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`);
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`);
      }
      if (review.mode === 'explain' || !review.baseRef.trim()) {
        sendJson(res, 200, { files: [], mode: 'explain' });
        return;
      }
      const fileFilter = url.searchParams.get('file') ?? undefined;
      const [files, freshness] = await Promise.all([
        computeEnrichedDiff(projectDir, review.baseRef, review.headRef, review.hunkOverrides, fileFilter),
        getReviewFreshness(projectDir, review.headRef, review.headSha).catch(() => undefined),
      ]);
      sendJson(res, 200, { files, ...(freshness ? { freshness } : {}) });
      return;
    }

    if (method === 'GET' && pathname === '/file') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const relPath = url.searchParams.get('path') ?? '';
      const start = parseOptionalInt(url.searchParams.get('start'));
      const end = parseOptionalInt(url.searchParams.get('end'));
      const snippet = readFileSnippet(projectDir, relPath, start, end);
      sendJson(res, 200, snippet);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    if (
      error instanceof BadRequestError ||
      error instanceof PathTraversalError ||
      error instanceof NotFoundError
    ) {
      sendJson(res, error.status, { error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    sendJson(res, 500, { error: message });
  }
});

server.listen(port, '127.0.0.1', () => {
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  console.log(`openchamber-whiteboard service listening on 127.0.0.1:${actualPort}`);
});

function shutdown(): void {
  for (const entry of storeWatchers.values()) {
    closeWatcherEntry(entry);
  }
  storeWatchers.clear();
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
