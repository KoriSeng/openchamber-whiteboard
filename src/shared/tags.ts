// Shared review tag helpers: validation, normalization, auto/default synthesis, and edit planning.
// Pure functions with zero Node imports so the sandboxed page, service, and plugin can all share them.
// Whitelisted kinds are conventions only; any kind matching TAG_KIND_RE is accepted. `project:` is
// produced by auto-tagging and this module carries no knowledge of external task systems.

export const TAG_KINDS = ['task', 'pr', 'repo', 'session', 'project', 'date', 'user'] as const;
export type TagKind = (typeof TAG_KINDS)[number];

export const MAX_TAGS_PER_REVIEW = 32;
export const MAX_CONFIG_DEFAULT_TAGS = 16;
export const MAX_TAG_VALUE_LEN = 120;
export const MAX_TAG_LENGTH = 140;
export const MAX_AUTO_TAGS = 3;
export const TAG_KIND_RE = /^[a-z][a-z0-9-]{0,15}$/;
export const TAG_VALUE_RE = /^[^\x00-\x1f\x7f:\\]{1,120}$/;
export const DATE_VALUE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DEFAULT_TAGS_FILE = '.openchamber/whiteboard.json';

export interface TagEdits {
  add?: readonly string[];
  remove?: readonly string[];
}

export type ParseExplicitTagsResult =
  | { ok: true; tags: string[] }
  | { ok: false; reason: 'invalid' | 'limit' };

export type ApplyTagEditsResult =
  | { ok: true; tags: string[] }
  | { ok: false; reason: 'limit' };

/** Replaces characters that would break `<kind>:<value>` grammar and trims to the value length cap. */
export function sanitizeTagValue(raw: string): string {
  return raw
    .replace(/[\x00-\x1f\x7f\\:\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_TAG_VALUE_LEN);
}

/** Validates and canonicalizes one tag; kind is lowercased, invalid inputs return null. */
export function normalizeTag(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const idx = trimmed.indexOf(':');
  if (idx <= 0) return null;
  const kind = trimmed.slice(0, idx).trim().toLowerCase();
  const value = trimmed.slice(idx + 1).trim();
  if (!TAG_KIND_RE.test(kind)) return null;
  if (!TAG_VALUE_RE.test(value)) return null;
  if (kind === 'date' && !DATE_VALUE_RE.test(value)) return null;
  const normalized = `${kind}:${value}`;
  return normalized.length <= MAX_TAG_LENGTH ? normalized : null;
}

/** Splits a valid tag into kind and value; invalid tags return null. */
export function parseTag(tag: string): { kind: string; value: string } | null {
  const normalized = normalizeTag(tag);
  if (!normalized) return null;
  const idx = normalized.indexOf(':');
  return { kind: normalized.slice(0, idx), value: normalized.slice(idx + 1) };
}

/** Returns the kind segment of a tag string ('' when missing). */
export function tagKind(tag: string): string {
  if (typeof tag !== 'string') return '';
  const idx = tag.indexOf(':');
  return idx > 0 ? tag.slice(0, idx) : '';
}

/** Returns the value segment of a tag string ('' when missing). */
export function tagValue(tag: string): string {
  if (typeof tag !== 'string') return '';
  const idx = tag.indexOf(':');
  return idx > 0 ? tag.slice(idx + 1) : '';
}

/** Returns the first tag of the requested kind, or null. */
export function firstTagOfKind(tags: readonly string[] | undefined, kind: string): string | null {
  if (!Array.isArray(tags)) return null;
  for (const tag of tags) {
    if (typeof tag === 'string' && tagKind(tag) === kind) return tag;
  }
  return null;
}

/** Normalizes, dedupes (first occurrence wins), and truncates a tag list. */
export function normalizeTags(raw: unknown, max: number = MAX_TAGS_PER_REVIEW): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= max) break;
    const normalized = normalizeTag(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

/** Strict parser for caller-supplied tag arrays: any invalid item fails the whole list. */
export function parseExplicitTags(input: unknown): ParseExplicitTagsResult {
  if (input === undefined || input === null) return { ok: true, tags: [] };
  if (!Array.isArray(input)) return { ok: false, reason: 'invalid' };
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item !== 'string') return { ok: false, reason: 'invalid' };
    const normalized = normalizeTag(item);
    if (!normalized) return { ok: false, reason: 'invalid' };
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  if (out.length > MAX_TAGS_PER_REVIEW) return { ok: false, reason: 'limit' };
  return { ok: true, tags: out };
}

/** Builds automatic tags: `project:<basename>`, `date:<local YYYY-MM-DD>`, optional `session:<id>`. */
export function buildAutoTags(
  projectDir: string,
  options?: { sessionId?: string | null; now?: Date },
): string[] {
  const tags: string[] = [];
  const parts = projectDir.replace(/\\/g, '/').split('/').filter(Boolean);
  const base = parts.length > 0 ? parts[parts.length - 1]! : projectDir;
  const projectValue = sanitizeTagValue(base);
  if (projectValue) {
    const projectTag = normalizeTag(`project:${projectValue}`);
    if (projectTag) tags.push(projectTag);
  }

  const now = options?.now ?? new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateTag = normalizeTag(`date:${year}-${month}-${day}`);
  if (dateTag) tags.push(dateTag);

  const sessionRaw = typeof options?.sessionId === 'string' ? options.sessionId.trim() : '';
  if (sessionRaw) {
    const sessionTag = normalizeTag(`session:${sessionRaw}`);
    if (sessionTag) tags.push(sessionTag);
  }
  return tags;
}

function dedupePreserveOrder(tags: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tag of tags) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

/**
 * Merges explicit tags, config defaultTags, and auto tags (order: explicit -> defaults -> auto).
 * Auto tags are reserved first (up to MAX_AUTO_TAGS) so they are never pushed out by a full list.
 */
export function mergeReviewTags(
  explicit: readonly string[] | undefined,
  configDefaults: readonly string[] | undefined,
  auto: readonly string[] | undefined,
): string[] {
  const autoKept = normalizeTags(auto, MAX_AUTO_TAGS);
  const autoSet = new Set(autoKept);
  const prefix = dedupePreserveOrder([
    ...normalizeTags(explicit, MAX_TAGS_PER_REVIEW),
    ...normalizeTags(configDefaults, MAX_CONFIG_DEFAULT_TAGS),
  ]).filter((tag) => !autoSet.has(tag));
  const maxPrefix = Math.max(0, MAX_TAGS_PER_REVIEW - autoKept.length);
  return [...prefix.slice(0, maxPrefix), ...autoKept];
}

/** Applies add/remove edits (removes first, then adds deduped); over-limit edits fail without partial writes. */
export function applyTagEdits(
  current: readonly string[] | undefined,
  edits: TagEdits,
): ApplyTagEditsResult {
  const removeSet = new Set(normalizeTags(edits.remove, Number.MAX_SAFE_INTEGER));
  const next = normalizeTags(current, Number.MAX_SAFE_INTEGER).filter((tag) => !removeSet.has(tag));
  const seen = new Set(next);
  for (const tag of normalizeTags(edits.add, Number.MAX_SAFE_INTEGER)) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    next.push(tag);
  }
  if (next.length > MAX_TAGS_PER_REVIEW) return { ok: false, reason: 'limit' };
  return { ok: true, tags: next };
}
