import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServiceHost, readSessionEventRequest } from '@openchamber/sdk';
import {
  getProjectStoreDir,
  isValidReviewId,
  listProjects,
  listReviews,
  readReview,
} from '../shared/storage.ts';
import { mapDiffHunksToSymbols } from './ast.ts';
import { buildClassifiedDiffs, loadGitAttributeOverrides } from './classifier.ts';
import {
  BadRequestError,
  NotFoundError,
  PathTraversalError,
  getReviewDiff,
  getReviewFreshness,
  readFileSnippet,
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

    if (method === 'GET' && pathname === '/reviews') {
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const reviews = listReviews(projectDir);
      sendJson(res, 200, { reviews });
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
      const [parsedFiles, freshness] = await Promise.all([
        getReviewDiff(projectDir, review.baseRef, review.headRef, fileFilter),
        getReviewFreshness(projectDir, review.headRef, review.headSha).catch(() => undefined),
      ]);
      const gitAttributes = loadGitAttributeOverrides(projectDir);
      const files = buildClassifiedDiffs(parsedFiles, review.hunkOverrides, gitAttributes);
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
