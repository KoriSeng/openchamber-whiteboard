import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServiceHost, readSessionEventRequest } from '@openchamber/sdk';
import { normalizeRelPath } from '../shared/coverage.ts';
import { normalizeLocale } from '../shared/i18n.ts';
import { exportReviewToMarkdown } from '../shared/exporter.ts';
import { exportReviewToHtml, type ExportedDiagramLayout } from '../shared/exportHtml.ts';
import { LIVE_LOOP_DECISION_INSTRUCTION } from '../shared/nudge.ts';
import type { ServiceErrorBody } from '../shared/serviceErrors.ts';
import type {
  CalloutSeverity,
  ChangeStatus,
  ClassifiedFileDiff,
  CodeAnchor,
  DecisionEntry,
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  DiagramType,
  NodeKind,
  ReviewCallout,
  SemanticHunkOverride,
  WhiteboardReview,
} from '../shared/schema.ts';
import {
  getProjectStoreDir,
  isValidReviewId,
  listAllReviews,
  listProjects,
  listReviews,
  readDefaultTags,
  readReview,
  resolveNewReviewTags,
  updateReviewTags,
  writeExportArtifact,
  writeReview,
} from '../shared/storage.ts';
import { normalizeTag, parseExplicitTags } from '../shared/tags.ts';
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
        reject(new BadRequestError('Request body too large.', 'BODY_TOO_LARGE'));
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
    throw new BadRequestError('Missing required "dir" query parameter.', 'DIR_REQUIRED');
  }
  return path.resolve(raw);
}

function requireExistingDir(projectDir: string): void {
  if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
    throw new NotFoundError(`Project directory not found: ${projectDir}`, 'PROJECT_DIR_NOT_FOUND', { projectDir });
  }
}

function parseOptionalInt(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestError(`Invalid integer parameter "${value}".`, 'INVALID_INTEGER_PARAM', { value });
  }
  return parsed;
}

function parseOptionalTagQuery(url: URL): string | undefined {
  const raw = url.searchParams.get('tag');
  if (raw === null || raw.trim() === '') return undefined;
  const normalized = normalizeTag(raw);
  if (!normalized) {
    throw new BadRequestError(`Invalid tag "${raw}".`, 'INVALID_TAGS');
  }
  return normalized;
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
    throw new BadRequestError('Request body must be valid JSON.', 'BODY_INVALID_JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadRequestError('Request body must be a JSON object.', 'BODY_NOT_OBJECT');
  }
  return parsed as Record<string, unknown>;
}

const VALID_DIAGRAM_TYPES = new Set<DiagramType>(['architecture', 'sequence', 'er']);
const VALID_NODE_KINDS = new Set<NodeKind>([
  'service',
  'component',
  'database',
  'actor',
  'function',
  'entity',
]);
const VALID_CHANGE_STATUS = new Set<ChangeStatus>(['added', 'modified', 'deleted', 'unchanged']);
const VALID_CALLOUT_SEVERITIES = new Set<CalloutSeverity>([
  'info',
  'warning',
  'breaking',
  'security',
]);

function boundedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function isSafeRelFilePath(raw: string): boolean {
  if (!raw || raw.includes('\0') || path.isAbsolute(raw)) return false;
  if (raw.startsWith('/') || raw.startsWith('\\')) return false;
  const segments = raw.split(/[\\/]/);
  return !segments.includes('..');
}

function sanitizeIncomingAnchor(raw: unknown): CodeAnchor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawPath = boundedString(obj.filePath, 512);
  if (!rawPath || !isSafeRelFilePath(rawPath)) return undefined;
  const filePath = normalizeRelPath(rawPath);
  if (!filePath || !isSafeRelFilePath(filePath)) return undefined;

  if (typeof obj.startLine !== 'number' || !Number.isFinite(obj.startLine)) return undefined;
  const startLine = Math.floor(obj.startLine);
  if (startLine < 1) return undefined;

  let endLine: number | undefined;
  if (typeof obj.endLine === 'number' && Number.isFinite(obj.endLine)) {
    const candidate = Math.floor(obj.endLine);
    if (candidate >= startLine) endLine = candidate;
  }

  const symbol = boundedString(obj.symbol, 160) || undefined;
  return {
    filePath,
    startLine,
    ...(endLine ? { endLine } : {}),
    ...(symbol ? { symbol } : {}),
  };
}

function sanitizeIncomingDiagrams(raw: unknown): DiagramSpec[] {
  if (!Array.isArray(raw)) return [];
  const result: DiagramSpec[] = [];
  for (let dIdx = 0; dIdx < raw.length && result.length < 24; dIdx++) {
    const item = raw[dIdx];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const dObj = item as Record<string, unknown>;
    const title = boundedString(dObj.title, 160);
    if (!title) continue;
    const rawType = typeof dObj.type === 'string' ? dObj.type.trim().toLowerCase() : 'architecture';
    const type: DiagramType = VALID_DIAGRAM_TYPES.has(rawType as DiagramType)
      ? (rawType as DiagramType)
      : 'architecture';
    const id = boundedString(dObj.id, 80) || `diagram-${dIdx + 1}`;

    const nodes: DiagramNode[] = [];
    const nodeIds = new Set<string>();
    if (Array.isArray(dObj.nodes)) {
      for (const rawNode of dObj.nodes) {
        if (nodes.length >= 200) break;
        if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
        const nObj = rawNode as Record<string, unknown>;
        const nodeId = boundedString(nObj.id, 80);
        const label = boundedString(nObj.label, 160);
        if (!nodeId || !label || nodeIds.has(nodeId)) continue;
        const rawKind = typeof nObj.kind === 'string' ? nObj.kind.trim().toLowerCase() : 'component';
        const kind: NodeKind = VALID_NODE_KINDS.has(rawKind as NodeKind)
          ? (rawKind as NodeKind)
          : 'component';
        const summary = boundedString(nObj.summary, 600) || label;
        const rawStatus =
          typeof nObj.changeStatus === 'string' ? nObj.changeStatus.trim().toLowerCase() : '';
        const changeStatus = VALID_CHANGE_STATUS.has(rawStatus as ChangeStatus)
          ? (rawStatus as ChangeStatus)
          : undefined;
        const anchor = sanitizeIncomingAnchor(nObj.anchor);
        nodeIds.add(nodeId);
        nodes.push({
          id: nodeId,
          label,
          kind,
          summary,
          ...(anchor ? { anchor } : {}),
          ...(changeStatus ? { changeStatus } : {}),
        });
      }
    }
    if (nodes.length === 0) continue;

    const edges: DiagramEdge[] = [];
    const edgeIds = new Set<string>();
    if (Array.isArray(dObj.edges)) {
      for (let eIdx = 0; eIdx < dObj.edges.length && edges.length < 400; eIdx++) {
        const rawEdge = dObj.edges[eIdx];
        if (!rawEdge || typeof rawEdge !== 'object' || Array.isArray(rawEdge)) continue;
        const eObj = rawEdge as Record<string, unknown>;
        const source = boundedString(eObj.source, 80);
        const target = boundedString(eObj.target, 80);
        if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target)) continue;
        let edgeId = boundedString(eObj.id, 80) || `edge-${eIdx + 1}`;
        if (edgeIds.has(edgeId)) edgeId = `${edgeId}-${eIdx + 1}`;
        edgeIds.add(edgeId);
        const label = boundedString(eObj.label, 120) || undefined;
        const order =
          typeof eObj.order === 'number' && Number.isFinite(eObj.order) && eObj.order >= 1
            ? Math.floor(eObj.order)
            : undefined;
        const anchor = sanitizeIncomingAnchor(eObj.anchor);
        edges.push({
          id: edgeId,
          source,
          target,
          ...(label ? { label } : {}),
          ...(order ? { order } : {}),
          ...(anchor ? { anchor } : {}),
        });
      }
    }

    result.push({ id, title, type, nodes, edges });
  }
  return result;
}

function sanitizeIncomingDecisions(raw: unknown): DecisionEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: DecisionEntry[] = [];
  for (let i = 0; i < raw.length && result.length < 100; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const title = boundedString(obj.title, 200);
    const rationale = boundedString(obj.rationale, 2000);
    if (!title || !rationale) continue;
    const id = boundedString(obj.id, 80) || `dec-${i + 1}`;
    const autonomy: DecisionEntry['autonomy'] =
      obj.autonomy === 'user-directed' ? 'user-directed' : 'agent-autonomous';
    const alternativesConsidered = Array.isArray(obj.alternativesConsidered)
      ? obj.alternativesConsidered
          .map((alt) => boundedString(alt, 400))
          .filter(Boolean)
          .slice(0, 12)
      : undefined;
    const anchors: CodeAnchor[] = [];
    if (Array.isArray(obj.anchors)) {
      for (const a of obj.anchors) {
        if (anchors.length >= 20) break;
        const clean = sanitizeIncomingAnchor(a);
        if (clean) anchors.push(clean);
      }
    }
    result.push({
      id,
      title,
      rationale,
      ...(alternativesConsidered && alternativesConsidered.length > 0
        ? { alternativesConsidered }
        : {}),
      autonomy,
      anchors,
    });
  }
  return result;
}

function sanitizeIncomingCallouts(raw: unknown): ReviewCallout[] {
  if (!Array.isArray(raw)) return [];
  const result: ReviewCallout[] = [];
  for (let i = 0; i < raw.length && result.length < 100; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const title = boundedString(obj.title, 160);
    const body = boundedString(obj.body, 1200);
    if (!title || !body) continue;
    const rawSev = typeof obj.severity === 'string' ? obj.severity.trim().toLowerCase() : 'info';
    const severity: CalloutSeverity = VALID_CALLOUT_SEVERITIES.has(rawSev as CalloutSeverity)
      ? (rawSev as CalloutSeverity)
      : 'info';
    const id = boundedString(obj.id, 80) || `callout-${i + 1}`;
    const anchor = sanitizeIncomingAnchor(obj.anchor);
    result.push({
      id,
      severity,
      title,
      body,
      ...(anchor ? { anchor } : {}),
    });
  }
  return result;
}

function sanitizeIncomingOverrides(raw: unknown): SemanticHunkOverride[] {
  if (!Array.isArray(raw)) {
    throw new BadRequestError('"overrides" must be an array.', 'OVERRIDES_NOT_ARRAY');
  }
  const result: SemanticHunkOverride[] = [];
  for (const item of raw) {
    if (result.length >= 200) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const rawPath = boundedString(obj.filePath, 512);
    if (!rawPath || !isSafeRelFilePath(rawPath)) continue;
    const filePath = normalizeRelPath(rawPath);
    const symbol = boundedString(obj.symbol, 160);
    const pseudocode = boundedString(obj.pseudocode, 2000);
    const imp =
      obj.importance === 'high' || obj.importance === 'medium' || obj.importance === 'low'
        ? obj.importance
        : 'medium';
    if (!filePath || !isSafeRelFilePath(filePath) || !symbol || !pseudocode) continue;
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

function clampCoord(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(Math.max(-100000, Math.min(100000, value)) * 100) / 100;
}

/** Sanitizes client-provided ELK coordinates strictly against trusted on-disk diagram IDs. */
function sanitizeExportLayouts(
  raw: unknown,
  review: WhiteboardReview,
): Record<string, ExportedDiagramLayout> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rawByDiag = raw as Record<string, unknown>;
  const result: Record<string, ExportedDiagramLayout> = {};

  for (const diag of review.diagrams) {
    if (diag.type === 'sequence') continue;
    const candidate = rawByDiag[diag.id];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue;
    const diagObj = candidate as Record<string, unknown>;
    const totalW = clampCoord(diagObj.width);
    const totalH = clampCoord(diagObj.height);
    if (totalW === null || totalW <= 0 || totalH === null || totalH <= 0) continue;

    const rawNodeById = new Map<string, Record<string, unknown>>();
    if (Array.isArray(diagObj.nodes)) {
      for (const item of diagObj.nodes) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const rec = item as Record<string, unknown>;
        if (typeof rec.id === 'string') rawNodeById.set(rec.id, rec);
      }
    }

    const nodes: ExportedDiagramLayout['nodes'] = [];
    for (const trustedNode of diag.nodes) {
      const rec = rawNodeById.get(trustedNode.id);
      if (!rec) continue;
      const x = clampCoord(rec.x);
      const y = clampCoord(rec.y);
      const width = clampCoord(rec.width);
      const height = clampCoord(rec.height);
      if (x === null || y === null || width === null || width <= 0 || height === null || height <= 0) {
        continue;
      }
      nodes.push({ id: trustedNode.id, x, y, width, height });
    }
    if (nodes.length === 0) continue;

    const rawEdgeById = new Map<string, Record<string, unknown>>();
    if (Array.isArray(diagObj.edges)) {
      for (const item of diagObj.edges) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const rec = item as Record<string, unknown>;
        if (typeof rec.id === 'string') rawEdgeById.set(rec.id, rec);
      }
    }

    const edges: ExportedDiagramLayout['edges'] = [];
    for (const trustedEdge of diag.edges) {
      const rec = rawEdgeById.get(trustedEdge.id);
      if (!rec) continue;
      const points: Array<{ x: number; y: number }> = [];
      if (Array.isArray(rec.points)) {
        for (const pt of rec.points.slice(0, 64)) {
          if (!pt || typeof pt !== 'object' || Array.isArray(pt)) continue;
          const ptObj = pt as Record<string, unknown>;
          const px = clampCoord(ptObj.x);
          const py = clampCoord(ptObj.y);
          if (px !== null && py !== null) points.push({ x: px, y: py });
        }
      }
      let labelBox: { x: number; y: number; width: number; height: number } | undefined;
      if (rec.labelBox && typeof rec.labelBox === 'object' && !Array.isArray(rec.labelBox)) {
        const lb = rec.labelBox as Record<string, unknown>;
        const lx = clampCoord(lb.x);
        const ly = clampCoord(lb.y);
        const lw = clampCoord(lb.width);
        const lh = clampCoord(lb.height);
        if (lx !== null && ly !== null && lw !== null && lw > 0 && lh !== null && lh > 0) {
          labelBox = { x: lx, y: ly, width: lw, height: lh };
        }
      }
      edges.push({ id: trustedEdge.id, points, ...(labelBox ? { labelBox } : {}) });
    }

    result[diag.id] = { nodes, edges, width: totalW, height: totalH };
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

const server = http.createServer(async (req, res) => {
  try {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: 'Unauthorized', code: 'UNAUTHORIZED' });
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
        sendJson(res, 400, { ok: false, error: 'Invalid session event payload.', code: 'INVALID_SESSION_EVENT' });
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

    if (method === 'GET' && pathname === '/default-tags') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      sendJson(res, 200, { defaultTags: readDefaultTags(projectDir) });
      return;
    }

    // Cross-project listing for the full-page (Pages → Whiteboard Review) tag view only.
    // The sidebar panel is scoped to the active project and uses GET /reviews?dir= instead.
    if (method === 'GET' && pathname === '/all-reviews') {
      const tag = parseOptionalTagQuery(url);
      sendJson(res, 200, { reviews: listAllReviews(tag ? { tag } : undefined) });
      return;
    }

    if (method === 'POST' && pathname === '/instructions') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body = parseJsonBody(await readBody(req));
      const decisionTracking = body.decisionTracking;
      if (decisionTracking !== 'on-demand' && decisionTracking !== 'live-loop') {
        throw new BadRequestError(
          'decisionTracking must be "on-demand" or "live-loop".',
          'INVALID_DECISION_TRACKING',
        );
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
        console.error('openchamber-whiteboard: failed to update workspace instructions:', err);
        sendJson(res, 200, {
          applied: false,
          decisionTracking,
          warning: 'host rejected workspace instructions update',
          warningCode: 'HOST_REJECTED_INSTRUCTIONS',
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
      const tag = parseOptionalTagQuery(url);
      const reviews = listReviews(projectDir, tag ? { tag } : undefined);
      sendJson(res, 200, { reviews });
      return;
    }

    if (method === 'POST' && pathname === '/reviews') {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body = parseJsonBody(await readBody(req));

      const baseRef = typeof body.baseRef === 'string' ? body.baseRef.trim() : '';
      const headRef = typeof body.headRef === 'string' && body.headRef.trim() ? body.headRef.trim() : 'HEAD';
      const summary = boundedString(body.summary, 4000);

      if (!isValidGitRef(baseRef)) {
        throw new BadRequestError(`Invalid baseRef "${baseRef}".`, 'INVALID_BASE_REF', { ref: baseRef });
      }
      if (!isValidGitRef(headRef)) {
        throw new BadRequestError(`Invalid headRef "${headRef}".`, 'INVALID_HEAD_REF', { ref: headRef });
      }
      if (!summary) {
        throw new BadRequestError('Review "summary" is required.', 'SUMMARY_REQUIRED');
      }

      const rawHeadSha = typeof body.headSha === 'string' ? body.headSha.trim() : '';
      const headSha = /^[0-9a-f]{7,40}$/i.test(rawHeadSha) ? rawHeadSha : undefined;

      const diagrams = sanitizeIncomingDiagrams(body.diagrams);
      const hunkOverrides = Array.isArray(body.hunkOverrides)
        ? sanitizeIncomingOverrides(body.hunkOverrides)
        : [];
      const decisions = sanitizeIncomingDecisions(body.decisions);
      const callouts = sanitizeIncomingCallouts(body.callouts);

      const parsedTags = parseExplicitTags(body.tags);
      if (!parsedTags.ok) {
        throw new BadRequestError('Invalid "tags" field.', 'INVALID_TAGS');
      }
      const sessionId = boundedString(body.sessionId, 160) || undefined;
      const tags = resolveNewReviewTags(projectDir, parsedTags.tags, sessionId ? { sessionId } : {});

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
        ...(tags.length > 0 ? { tags } : {}),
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
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, 'INVALID_REVIEW_ID', { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      const body = parseJsonBody(await readBody(req));
      const incoming = sanitizeIncomingOverrides(body.overrides);
      if (incoming.length === 0) {
        throw new BadRequestError('No valid hunk overrides provided.', 'NO_VALID_OVERRIDES');
      }
      review.hunkOverrides = upsertOverrides(review.hunkOverrides ?? [], incoming);
      review.updatedAt = new Date().toISOString();
      writeReview(review);
      emitRefreshBestEffort(projectDir);
      sendJson(res, 200, { review });
      return;
    }

    const tagsMatch = pathname.match(/^\/reviews\/([^/]+)\/tags$/);
    if (method === 'POST' && tagsMatch) {
      const reviewId = decodeURIComponent(tagsMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, 'INVALID_REVIEW_ID', { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const existing = readReview(projectDir, reviewId);
      if (!existing) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      // Old or hand-edited JSON may live under a different hash; never write across project dirs.
      if (
        typeof existing.projectDir !== 'string' ||
        path.resolve(existing.projectDir) !== path.resolve(projectDir)
      ) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      const body = parseJsonBody(await readBody(req));
      const parseEditList = (raw: unknown, field: 'add' | 'remove'): string[] => {
        if (raw === undefined) return [];
        if (!Array.isArray(raw)) {
          throw new BadRequestError(`"${field}" must be an array of tags.`, 'INVALID_TAGS');
        }
        const parsed = parseExplicitTags(raw);
        if (!parsed.ok) {
          throw new BadRequestError(`Invalid tag in "${field}".`, 'INVALID_TAGS');
        }
        return parsed.tags;
      };
      const add = parseEditList(body.add, 'add');
      const remove = parseEditList(body.remove, 'remove');
      if (add.length === 0 && remove.length === 0) {
        throw new BadRequestError('"add" or "remove" must contain at least one tag.', 'INVALID_TAGS');
      }
      const updated = updateReviewTags(projectDir, reviewId, {
        ...(add.length > 0 ? { add } : {}),
        ...(remove.length > 0 ? { remove } : {}),
      });
      if (updated === null) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      if (!updated.ok) {
        throw new BadRequestError('Too many tags on review.', 'INVALID_TAGS');
      }
      emitRefreshBestEffort(projectDir);
      sendJson(res, 200, { review: updated.review });
      return;
    }

    const reviewMatch = pathname.match(/^\/reviews\/([^/]+)$/);
    if (method === 'GET' && reviewMatch) {
      const reviewId = decodeURIComponent(reviewMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, 'INVALID_REVIEW_ID', { reviewId });
      }
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      sendJson(res, 200, review);
      return;
    }

    const diffMatch = pathname.match(/^\/reviews\/([^/]+)\/diff$/);
    if (method === 'GET' && diffMatch) {
      const reviewId = decodeURIComponent(diffMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, 'INVALID_REVIEW_ID', { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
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

    const exportMatch = pathname.match(/^\/reviews\/([^/]+)\/export$/);
    if ((method === 'GET' || method === 'POST') && exportMatch) {
      const reviewId = decodeURIComponent(exportMatch[1] ?? '');
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, 'INVALID_REVIEW_ID', { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);

      let body: Record<string, unknown> = {};
      if (method === 'POST') {
        const rawBody = await readBody(req);
        body = rawBody.trim() ? parseJsonBody(rawBody) : {};
      }

      const rawFormat =
        method === 'POST'
          ? (body.format ?? url.searchParams.get('format') ?? 'html')
          : (url.searchParams.get('format') ?? 'html');
      if (rawFormat !== 'html' && rawFormat !== 'markdown') {
        throw new BadRequestError(
          'format must be "html" or "markdown".',
          'INVALID_EXPORT_FORMAT',
        );
      }
      const format: 'html' | 'markdown' = rawFormat;
      const ext: 'html' | 'md' = format === 'html' ? 'html' : 'md';
      const locale = normalizeLocale(
        method === 'POST' ? body.locale : url.searchParams.get('locale'),
      );

      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, 'REVIEW_NOT_FOUND', { reviewId });
      }
      const isExplain = review.mode === 'explain' || !review.baseRef.trim();
      const files = isExplain
        ? undefined
        : await computeEnrichedDiff(projectDir, review.baseRef, review.headRef, review.hunkOverrides);
      const layouts = format === 'html' && method === 'POST'
        ? sanitizeExportLayouts(body.layouts, review)
        : undefined;
      const content =
        format === 'html'
          ? exportReviewToHtml(review, files, {
              ...(layouts ? { layouts } : {}),
              projectName: path.basename(projectDir),
              locale,
            })
          : exportReviewToMarkdown(review, files, locale);

      if (method === 'POST') {
        const outputPath = writeExportArtifact(projectDir, review.id, ext, content);
        sendJson(res, 200, {
          reviewId: review.id,
          format,
          filename: `${review.id}.${ext}`,
          outputPath,
          bytes: Buffer.byteLength(content, 'utf8'),
        });
        return;
      }

      sendJson(res, 200, {
        reviewId: review.id,
        format,
        filename: `${review.id}.${ext}`,
        contentType: format === 'html' ? 'text/html; charset=utf-8' : 'text/markdown; charset=utf-8',
        content,
      });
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

    sendJson(res, 404, { error: 'Not found', code: 'NOT_FOUND' });
  } catch (error) {
    if (
      error instanceof BadRequestError ||
      error instanceof PathTraversalError ||
      error instanceof NotFoundError
    ) {
      sendJson(res, error.status, {
        error: error.message,
        code: error.code,
        ...(error.params ? { params: error.params } : {}),
      } satisfies ServiceErrorBody);
      return;
    }
    console.error('openchamber-whiteboard: unhandled service error:', error);
    sendJson(res, 500, { error: 'Internal server error', code: 'INTERNAL_ERROR' } satisfies ServiceErrorBody);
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
