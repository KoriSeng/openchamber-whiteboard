// Pure grouping/filtering rules for the By Tags view (panel & full page); shared by the page UI and unit tests.
// Group names are not generated here: the UI renders `tagValue(tag)` and localizes the unassigned label.
import type { WhiteboardReviewSummary } from '../shared/schema.ts';
import { firstTagOfKind, tagKind } from '../shared/tags.ts';

export const KIND_DISPLAY_ORDER = ['task', 'pr', 'repo', 'session', 'project', 'date', 'user'];

export interface TagGroup {
  tag: string | null;
  kind: string;
  reviews: WhiteboardReviewSummary[];
  projectCount: number;
}

export interface TagFilterOptions {
  tagFilter?: string | null;
  onlyCurrentTag?: string | null;
  currentTag?: string | null;
  query?: string | null;
}

/** Normalizes a directory path for grouping/project counting only (never for API dir parameters). */
export function normalizeDirPath(dir: string | null | undefined): string | null {
  if (!dir) return null;
  return dir.replace(/\\/g, '/').replace(/\/+$/, '') || '/';
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function tagsOf(item: WhiteboardReviewSummary): string[] {
  if (!Array.isArray(item.tags)) return [];
  return item.tags.filter((tag): tag is string => typeof tag === 'string');
}

function countProjects(reviews: readonly WhiteboardReviewSummary[]): number {
  const projects = new Set<string>();
  for (const review of reviews) {
    const normalized = normalizeDirPath(review.projectDir);
    if (normalized) projects.add(normalized);
  }
  return projects.size;
}

/** Lists kinds actually present in the data: display order first, then other kinds lexicographically. */
export function listKindOptions(items: readonly WhiteboardReviewSummary[]): string[] {
  const present = new Set<string>();
  for (const item of items) {
    for (const tag of tagsOf(item)) {
      const kind = tagKind(tag);
      if (kind && kind !== 'auto') present.add(kind);
    }
  }
  const ordered: string[] = [];
  for (const kind of KIND_DISPLAY_ORDER) {
    if (present.has(kind)) {
      ordered.push(kind);
      present.delete(kind);
    }
  }
  const rest = [...present].sort(compareText);
  return [...ordered, ...rest];
}

/**
 * Auto kind: prefer `task` whenever present, otherwise the kind tagged on the most reviews;
 * ties break lexicographically by kind (`date` beats `project`). Returns null when no tags exist.
 */
export function resolveAutoKind(items: readonly WhiteboardReviewSummary[]): string | null {
  const counts = new Map<string, number>();
  for (const item of items) {
    const kinds = new Set<string>();
    for (const tag of tagsOf(item)) {
      const kind = tagKind(tag);
      if (kind && kind !== 'auto') kinds.add(kind);
    }
    for (const kind of kinds) {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  if ((counts.get('task') ?? 0) > 0) return 'task';
  let best: string | null = null;
  let bestCount = 0;
  for (const [kind, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== null && compareText(kind, best) < 0)) {
      best = kind;
      bestCount = count;
    }
  }
  return best;
}

/** Returns the first default tag of the given kind (used for the "only current" filter). */
export function findCurrentTag(
  defaultTags: readonly string[] | null | undefined,
  kind: string | null | undefined,
): string | null {
  if (!kind || !Array.isArray(defaultTags)) return null;
  return firstTagOfKind(defaultTags, kind);
}

/**
 * Groups reviews by the first tag of `kind`; reviews without one fall into a trailing unassigned
 * group (`tag: null`). The current-tag group is pinned first, then count desc, then tag asc.
 */
export function groupByKind(
  items: readonly WhiteboardReviewSummary[],
  kind: string,
  opts?: { currentTag?: string | null },
): TagGroup[] {
  const buckets = new Map<string, WhiteboardReviewSummary[]>();
  const unassigned: WhiteboardReviewSummary[] = [];
  for (const item of items) {
    const tag = firstTagOfKind(tagsOf(item), kind);
    if (!tag) {
      unassigned.push(item);
      continue;
    }
    const bucket = buckets.get(tag);
    if (bucket) bucket.push(item);
    else buckets.set(tag, [item]);
  }

  const currentTag = opts?.currentTag ?? null;
  const groups: TagGroup[] = [];
  for (const [tag, reviews] of buckets) {
    groups.push({ tag, kind, reviews, projectCount: countProjects(reviews) });
  }
  groups.sort((a, b) => {
    if (a.tag === currentTag && b.tag !== currentTag) return -1;
    if (b.tag === currentTag && a.tag !== currentTag) return 1;
    if (b.reviews.length !== a.reviews.length) return b.reviews.length - a.reviews.length;
    return compareText(a.tag ?? '', b.tag ?? '');
  });
  if (unassigned.length > 0) {
    groups.push({ tag: null, kind, reviews: unassigned, projectCount: countProjects(unassigned) });
  }
  return groups;
}

/** Keeps only reviews carrying the exact tag. */
export function filterSummariesByTag(
  items: readonly WhiteboardReviewSummary[],
  tag: string,
): WhiteboardReviewSummary[] {
  if (!tag) return [...items];
  return items.filter((item) => tagsOf(item).includes(tag));
}

/** Case-insensitive subtitle/title match against the review summary text. */
export function matchesTitle(
  item: WhiteboardReviewSummary,
  query: string | null | undefined,
): boolean {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!q) return true;
  return (item.summary ?? '').toLowerCase().includes(q);
}

/**
 * Combined tag-view filter. `onlyCurrentTag` only takes effect while it still equals `currentTag`,
 * so a stale selection after switching kind or directory never silently filters anything.
 */
export function matchesTagFilters(
  item: WhiteboardReviewSummary,
  opts: TagFilterOptions,
): boolean {
  const tags = tagsOf(item);
  const tagFilter = opts.tagFilter ?? null;
  if (tagFilter && !tags.includes(tagFilter)) return false;
  const onlyCurrentTag = opts.onlyCurrentTag ?? null;
  const currentTag = opts.currentTag ?? null;
  if (onlyCurrentTag !== null && onlyCurrentTag === currentTag && !tags.includes(onlyCurrentTag)) {
    return false;
  }
  if (!matchesTitle(item, opts.query ?? '')) return false;
  return true;
}

/**
 * Scopes the By Tags data source by surface: the sidebar panel lists only the active project's
 * summaries (`GET /reviews?dir=`), while the full page keeps the cross-project all-reviews list.
 */
export function selectTagViewSummaries(
  surface: string,
  projectSummaries: readonly WhiteboardReviewSummary[],
  allSummaries: readonly WhiteboardReviewSummary[],
): readonly WhiteboardReviewSummary[] {
  return surface === 'panel' ? projectSummaries : allSummaries;
}
