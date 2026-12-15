import { HostRequestError } from '@openchamber/sdk';
import { normalizeRelPath } from './coverage.ts';
import type {
  CalloutSeverity,
  ChangeStatus,
  ClassifiedFileDiff,
  CodeAnchor,
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  DiagramType,
  HunkCategory,
  NodeKind,
  ReviewCallout,
  SemanticHunkOverride,
} from './schema.ts';

export const SMALL_MODEL_PROMPT_BUDGET = 54_000;
export const SMALL_MODEL_HUNK_PROMPT_BUDGET = 18_000;
export const SMALL_MODEL_MAX_TOKENS_REVIEW = 3_200;
export const SMALL_MODEL_MAX_TOKENS_HUNK = 900;

export const SMALL_MODEL_REVIEW_SYSTEM =
  'You are generating a concise, grounded code-review draft for OpenChamber Whiteboard. Output ONLY a single valid JSON object (no markdown prose outside JSON). Only cite file paths that appear verbatim in the provided diff, keep summaries factual, and anchor every node or callout to an observed filePath and positive startLine.';

export const SMALL_MODEL_HUNK_SYSTEM =
  'You summarize modified functions/modules into clear, concise pseudocode for code review. Output ONLY a single valid JSON object matching { "overrides": [{ "symbol": string, "importance": "high" | "medium" | "low", "pseudocode": string }] }. Do not invent files or behavior absent from the diff.';

const CATEGORY_PRIORITY: Record<HunkCategory, number> = {
  logic: 0,
  test: 1,
  config: 2,
  docs: 3,
  generated: 4,
};

const VALID_NODE_KINDS = new Set<NodeKind>([
  'service',
  'component',
  'database',
  'actor',
  'function',
  'entity',
]);

const VALID_CHANGE_STATUS = new Set<ChangeStatus>([
  'added',
  'modified',
  'deleted',
  'unchanged',
]);

const VALID_DIAGRAM_TYPES = new Set<DiagramType>(['architecture', 'sequence', 'er']);
const VALID_IMPORTANCE = new Set<SemanticHunkOverride['importance']>(['high', 'medium', 'low']);
const VALID_CALLOUT_SEVERITY = new Set<CalloutSeverity>([
  'info',
  'warning',
  'breaking',
  'security',
]);

export interface SmallModelPromptBuildResult {
  prompt: string;
  truncated: boolean;
  includedFiles: number;
  totalFiles: number;
}

export interface ParsedSmallModelReview {
  summary: string;
  diagrams: DiagramSpec[];
  hunkOverrides: SemanticHunkOverride[];
  callouts: ReviewCallout[];
}

function asNonEmptyString(value: unknown, maxLength?: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

function asPositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const n = Math.floor(value);
  return n >= 1 ? n : undefined;
}

function sanitizeAnchor(
  raw: unknown,
  validPathMap: Map<string, string>,
): CodeAnchor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawPath = asNonEmptyString(obj.filePath);
  if (!rawPath) return undefined;

  const canonicalPath = validPathMap.get(normalizeRelPath(rawPath));
  if (!canonicalPath) return undefined;

  const startLine = asPositiveInt(obj.startLine) ?? 1;
  const endCandidate = asPositiveInt(obj.endLine);
  const endLine = endCandidate && endCandidate >= startLine ? endCandidate : undefined;
  const symbol = asNonEmptyString(obj.symbol, 160);

  return {
    filePath: canonicalPath,
    startLine,
    ...(endLine ? { endLine } : {}),
    ...(symbol ? { symbol } : {}),
  };
}

/** Builds a prioritized, budget-bounded prompt for Small Model branch review drafting. */
export function buildSmallModelReviewPrompt(
  baseRef: string,
  headRef: string,
  files: ClassifiedFileDiff[],
): SmallModelPromptBuildResult {
  const header = [
    `Create a Whiteboard review JSON for git diff ${baseRef}...${headRef}.`,
    'Return one JSON object with shape:',
    '{',
    '  "summary": "1-3 sentence overview of the changes",',
    '  "diagrams": [',
    '    {',
    '      "id": "architecture-1",',
    '      "title": "Short title",',
    '      "type": "architecture" | "sequence" | "er",',
    '      "nodes": [{ "id": "n1", "label": "Name", "kind": "service|component|database|actor|function|entity", "summary": "Why it changed", "changeStatus": "added|modified|deleted|unchanged", "anchor": { "filePath": "...", "startLine": 1, "symbol": "..." } }],',
    '      "edges": [{ "id": "e1", "source": "n1", "target": "n2", "label": "calls", "order": 1 }]',
    '    }',
    '  ],',
    '  "hunkOverrides": [{ "filePath": "...", "symbol": "fnName", "importance": "high|medium|low", "pseudocode": "Step-by-step gist" }],',
    '  "callouts": [{ "id": "c1", "severity": "info|warning|breaking|security", "title": "...", "body": "...", "anchor": { "filePath": "...", "startLine": 1 } }]',
    '}',
    '',
    'Changed files:',
  ].join('\n');

  const prioritized = [...files].sort((a, b) => {
    const prioDiff = CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
    if (prioDiff !== 0) return prioDiff;
    return b.additions + b.deletions - (a.additions + a.deletions);
  });

  const sections: string[] = [header];
  let currentLength = header.length;
  let includedFiles = 0;
  let truncated = false;

  for (const file of prioritized) {
    const symbolLines =
      file.hunkSymbols && file.hunkSymbols.length > 0
        ? `Symbols: ${file.hunkSymbols
            .slice(0, 12)
            .map((s) => `${s.kind} ${s.symbol} (L${s.startLine}-${s.endLine})`)
            .join(', ')}\n`
        : '';

    const metaHeader = `--- ${file.filePath} [${file.category}, ${file.status}, +${file.additions}/-${file.deletions}] ---\n${symbolLines}`;

    let section: string;
    if (file.category === 'generated') {
      section = `${metaHeader}(generated asset omitted)\n`;
    } else {
      const remaining = SMALL_MODEL_PROMPT_BUDGET - currentLength - metaHeader.length - 64;
      if (remaining <= 160) {
        truncated = true;
        break;
      }
      const raw = file.rawDiff.trim();
      const body =
        raw.length <= remaining
          ? raw
          : `${raw.slice(0, Math.max(0, remaining - 24))}\n...[diff truncated]`;
      if (raw.length > remaining) truncated = true;
      section = `${metaHeader}${body}\n`;
    }

    if (currentLength + section.length + 1 > SMALL_MODEL_PROMPT_BUDGET) {
      truncated = true;
      break;
    }

    sections.push(section);
    currentLength += section.length + 1;
    includedFiles += 1;
  }

  if (truncated && includedFiles < prioritized.length) {
    sections.push(
      `(${prioritized.length - includedFiles} additional file(s) omitted to fit Small Model prompt budget.)`,
    );
  }

  return {
    prompt: sections.join('\n'),
    truncated,
    includedFiles,
    totalFiles: files.length,
  };
}

/** Strips optional markdown fences and extracts the outermost balanced JSON object linearly. */
export function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Small Model returned an empty response.');
  }

  // Fast path: direct parse
  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to fence stripping and balanced brace scan
  }

  let candidate = trimmed;
  if (candidate.startsWith('```')) {
    const firstNewline = candidate.indexOf('\n');
    const lastFence = candidate.lastIndexOf('```');
    if (firstNewline !== -1 && lastFence > firstNewline) {
      candidate = candidate.slice(firstNewline + 1, lastFence).trim();
    }
  }

  try {
    const fenced = JSON.parse(candidate);
    if (fenced && typeof fenced === 'object' && !Array.isArray(fenced)) {
      return fenced as Record<string, unknown>;
    }
  } catch {
    // Fall through to linear balanced-brace scan
  }

  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < candidate.length; i++) {
    const ch = candidate[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }
    if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        const slice = candidate.slice(start, i + 1);
        try {
          const parsed = JSON.parse(slice);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
          }
        } catch {
          start = -1;
        }
      }
    }
  }

  throw new Error('Small Model output did not contain a valid JSON object.');
}

function sanitizeOverrideEntry(
  raw: unknown,
  validPathMap: Map<string, string>,
  forcedFilePath?: string,
): SemanticHunkOverride | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  let canonicalPath: string | undefined;
  if (forcedFilePath) {
    canonicalPath = normalizeRelPath(forcedFilePath);
  } else {
    const rawPath = asNonEmptyString(obj.filePath);
    if (!rawPath) return null;
    canonicalPath = validPathMap.get(normalizeRelPath(rawPath));
  }
  if (!canonicalPath) return null;

  const symbol = asNonEmptyString(obj.symbol, 160);
  const pseudocode = asNonEmptyString(obj.pseudocode, 2_000);
  if (!symbol || !pseudocode) return null;

  const rawImp = typeof obj.importance === 'string' ? obj.importance.trim().toLowerCase() : 'medium';
  const importance: SemanticHunkOverride['importance'] = VALID_IMPORTANCE.has(
    rawImp as SemanticHunkOverride['importance'],
  )
    ? (rawImp as SemanticHunkOverride['importance'])
    : 'medium';

  return {
    filePath: canonicalPath,
    symbol,
    pseudocode,
    importance,
    ...(typeof obj.collapsedByDefault === 'boolean'
      ? { collapsedByDefault: obj.collapsedByDefault }
      : {}),
  };
}

/** Validates and sanitizes a Small Model review JSON payload against known diff file paths. */
export function parseSmallModelReviewResponse(
  rawText: string,
  validFilePaths: string[],
): ParsedSmallModelReview {
  const payload = extractJsonObject(rawText);
  const validPathMap = new Map<string, string>();
  for (const fp of validFilePaths) {
    const norm = normalizeRelPath(fp);
    if (norm) validPathMap.set(norm, norm);
  }

  const summary = asNonEmptyString(payload.summary, 2_000) ?? '';

  const diagrams: DiagramSpec[] = [];
  if (Array.isArray(payload.diagrams)) {
    for (let dIdx = 0; dIdx < payload.diagrams.length; dIdx++) {
      const rawDiag = payload.diagrams[dIdx];
      if (!rawDiag || typeof rawDiag !== 'object' || Array.isArray(rawDiag)) continue;
      const dObj = rawDiag as Record<string, unknown>;
      const title = asNonEmptyString(dObj.title, 160);
      if (!title) continue;
      const rawType = typeof dObj.type === 'string' ? dObj.type.trim().toLowerCase() : 'architecture';
      const type: DiagramType = VALID_DIAGRAM_TYPES.has(rawType as DiagramType)
        ? (rawType as DiagramType)
        : 'architecture';
      const id = asNonEmptyString(dObj.id, 80) ?? `diagram-${dIdx + 1}`;

      const nodes: DiagramNode[] = [];
      const nodeIds = new Set<string>();
      if (Array.isArray(dObj.nodes)) {
        for (const rawNode of dObj.nodes) {
          if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
          const nObj = rawNode as Record<string, unknown>;
          const nodeId = asNonEmptyString(nObj.id, 80);
          const label = asNonEmptyString(nObj.label, 160);
          if (!nodeId || !label || nodeIds.has(nodeId)) continue;
          const rawKind = typeof nObj.kind === 'string' ? nObj.kind.trim().toLowerCase() : 'component';
          const kind: NodeKind = VALID_NODE_KINDS.has(rawKind as NodeKind)
            ? (rawKind as NodeKind)
            : 'component';
          const nodeSummary = asNonEmptyString(nObj.summary, 600) ?? label;
          const rawStatus =
            typeof nObj.changeStatus === 'string' ? nObj.changeStatus.trim().toLowerCase() : '';
          const changeStatus = VALID_CHANGE_STATUS.has(rawStatus as ChangeStatus)
            ? (rawStatus as ChangeStatus)
            : undefined;
          const anchor = sanitizeAnchor(nObj.anchor, validPathMap);

          nodeIds.add(nodeId);
          nodes.push({
            id: nodeId,
            label,
            kind,
            summary: nodeSummary,
            ...(anchor ? { anchor } : {}),
            ...(changeStatus ? { changeStatus } : {}),
          });
        }
      }

      if (nodes.length === 0) continue;

      const edges: DiagramEdge[] = [];
      const edgeIds = new Set<string>();
      if (Array.isArray(dObj.edges)) {
        for (let eIdx = 0; eIdx < dObj.edges.length; eIdx++) {
          const rawEdge = dObj.edges[eIdx];
          if (!rawEdge || typeof rawEdge !== 'object' || Array.isArray(rawEdge)) continue;
          const eObj = rawEdge as Record<string, unknown>;
          const source = asNonEmptyString(eObj.source, 80);
          const target = asNonEmptyString(eObj.target, 80);
          if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target)) continue;
          let edgeId = asNonEmptyString(eObj.id, 80) ?? `edge-${eIdx + 1}`;
          if (edgeIds.has(edgeId)) edgeId = `${edgeId}-${eIdx + 1}`;
          edgeIds.add(edgeId);
          const label = asNonEmptyString(eObj.label, 120);
          const order = asPositiveInt(eObj.order);
          const anchor = sanitizeAnchor(eObj.anchor, validPathMap);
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

      diagrams.push({ id, title, type, nodes, edges });
    }
  }

  const hunkOverrides: SemanticHunkOverride[] = [];
  if (Array.isArray(payload.hunkOverrides)) {
    for (const rawOverride of payload.hunkOverrides) {
      const cleaned = sanitizeOverrideEntry(rawOverride, validPathMap);
      if (cleaned) hunkOverrides.push(cleaned);
    }
  }

  const callouts: ReviewCallout[] = [];
  if (Array.isArray(payload.callouts)) {
    for (let cIdx = 0; cIdx < payload.callouts.length; cIdx++) {
      const rawCallout = payload.callouts[cIdx];
      if (!rawCallout || typeof rawCallout !== 'object' || Array.isArray(rawCallout)) continue;
      const cObj = rawCallout as Record<string, unknown>;
      const title = asNonEmptyString(cObj.title, 160);
      const body = asNonEmptyString(cObj.body, 800);
      if (!title || !body) continue;
      const rawSev = typeof cObj.severity === 'string' ? cObj.severity.trim().toLowerCase() : 'info';
      const severity: CalloutSeverity = VALID_CALLOUT_SEVERITY.has(rawSev as CalloutSeverity)
        ? (rawSev as CalloutSeverity)
        : 'info';
      const id = asNonEmptyString(cObj.id, 80) ?? `callout-${cIdx + 1}`;
      const anchor = sanitizeAnchor(cObj.anchor, validPathMap);
      callouts.push({
        id,
        severity,
        title,
        body,
        ...(anchor ? { anchor } : {}),
      });
    }
  }

  if (!summary && diagrams.length === 0 && hunkOverrides.length === 0) {
    throw new Error('Small Model response had no usable summary, diagram, or hunk override.');
  }

  return {
    summary: summary || 'Quick Draft generated via Small Model.',
    diagrams,
    hunkOverrides,
    callouts,
  };
}

/** Builds a concise Small Model prompt to summarize hunks in a single modified file. */
export function buildSmallModelHunkPrompt(file: ClassifiedFileDiff): string {
  const symbols =
    file.hunkSymbols && file.hunkSymbols.length > 0
      ? `Detected symbols:\n${file.hunkSymbols
          .slice(0, 15)
          .map((s) => `- ${s.kind} ${s.symbol} (lines ${s.startLine}-${s.endLine})`)
          .join('\n')}\n\n`
      : '';

  const header = [
    `Summarize the key behavioral changes in "${file.filePath}" (${file.status}, +${file.additions}/-${file.deletions}).`,
    'Return ONLY JSON matching: { "overrides": [{ "symbol": "...", "importance": "high" | "medium" | "low", "pseudocode": "3-6 short lines describing the changed behavior" }] }.',
    '',
    symbols,
    'Git diff:',
  ].join('\n');

  const budget = SMALL_MODEL_HUNK_PROMPT_BUDGET - header.length - 32;
  const raw = file.rawDiff.trim();
  const body =
    raw.length <= budget ? raw : `${raw.slice(0, Math.max(0, budget - 24))}\n...[diff truncated]`;

  return `${header}\n${body}`;
}

/** Parses Small Model hunk pseudocode response for a single target filePath. */
export function parseSmallModelHunkResponse(
  rawText: string,
  filePath: string,
): SemanticHunkOverride[] {
  const payload = extractJsonObject(rawText);
  const validPathMap = new Map<string, string>();
  const normTarget = normalizeRelPath(filePath);
  if (normTarget) validPathMap.set(normTarget, normTarget);

  const items = Array.isArray(payload.overrides) ? payload.overrides : [payload];
  const overrides: SemanticHunkOverride[] = [];
  const seenSymbols = new Set<string>();

  for (const item of items) {
    const cleaned = sanitizeOverrideEntry(item, validPathMap, normTarget);
    if (!cleaned || seenSymbols.has(cleaned.symbol)) continue;
    seenSymbols.add(cleaned.symbol);
    overrides.push(cleaned);
  }

  if (overrides.length === 0) {
    throw new Error('Small Model did not return any valid function/file summaries.');
  }

  return overrides;
}

/** Formats host.generate errors cleanly with fallback guidance toward the chat-based review flow. */
export function describeGenerateError(err: unknown): string {
  if (err instanceof HostRequestError) {
    switch (err.code) {
      case 'NO_MODEL':
        return 'No OpenChamber Small Model configured. Configure one in OpenChamber Settings or use "Review Branch" in chat.';
      case 'NOT_GRANTED':
        return 'Model access permission was declined. Enable the "model" permission for Whiteboard or use "Review Branch" in chat.';
      case 'MODEL_FAILED':
        return `Small Model request failed: ${err.message}`;
      case 'UNSUPPORTED':
        return 'This OpenChamber host version does not support Small Model generation. Use "Review Branch" in chat instead.';
      default:
        return `${err.code}: ${err.message}`;
    }
  }
  return err instanceof Error ? err.message : String(err);
}
