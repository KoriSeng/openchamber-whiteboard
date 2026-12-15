import type { ClassifiedFileDiff, WhiteboardReview, WhiteboardReviewSummary } from './schema.ts';

/** Normalizes a project-relative path to forward slashes without leading "./". */
export function normalizeRelPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

/** Collects all normalized file paths anchored anywhere in a review's diagrams, decisions, or hunk overrides. */
export function collectAnchoredFilePaths(review: WhiteboardReview): Set<string> {
  const anchored = new Set<string>();
  const addPath = (raw?: string) => {
    if (!raw) return;
    const norm = normalizeRelPath(raw);
    if (norm) anchored.add(norm);
  };

  for (const diagram of review.diagrams ?? []) {
    for (const node of diagram.nodes ?? []) {
      addPath(node.anchor?.filePath);
    }
    for (const edge of diagram.edges ?? []) {
      addPath(edge.anchor?.filePath);
    }
  }

  for (const decision of review.decisions ?? []) {
    for (const anchor of decision.anchors ?? []) {
      addPath(anchor.filePath);
    }
  }

  for (const override of review.hunkOverrides ?? []) {
    addPath(override.filePath);
  }

  for (const callout of review.callouts ?? []) {
    addPath(callout.anchor?.filePath);
  }

  return anchored;
}

/** Returns modified/added/deleted logic files not referenced by any anchor in the review. */
export function findUnexplainedLogicFiles(
  review: WhiteboardReview,
  files: ClassifiedFileDiff[],
): string[] {
  const hasClaims =
    (review.diagrams?.length ?? 0) > 0 || (review.decisions?.length ?? 0) > 0;
  if (!hasClaims) return [];

  const anchored = collectAnchoredFilePaths(review);
  return files
    .filter((file) => file.category === 'logic' && !anchored.has(normalizeRelPath(file.filePath)))
    .map((file) => normalizeRelPath(file.filePath));
}

/** Matches a single path segment against a pattern segment with single-star wildcards in linear time. */
function matchSegmentWildcard(segment: string, pattern: string): boolean {
  if (pattern === '*') return true;
  if (!pattern.includes('*')) return segment === pattern;

  const parts = pattern.split('*');
  let cursor = 0;

  if (parts[0] && !segment.startsWith(parts[0])) return false;
  cursor = parts[0]?.length ?? 0;

  for (let i = 1; i < parts.length - 1; i++) {
    const part = parts[i] ?? '';
    if (!part) continue;
    const idx = segment.indexOf(part, cursor);
    if (idx === -1) return false;
    cursor = idx + part.length;
  }

  const tail = parts[parts.length - 1] ?? '';
  if (tail) {
    return segment.length - tail.length >= cursor && segment.endsWith(tail);
  }
  return true;
}

/** Matches a file path against an exact path, directory prefix, or glob pattern without backtracking regexes. */
export function matchesLensPath(filePath: string, pattern: string): boolean {
  const normFile = normalizeRelPath(filePath);
  const normPattern = normalizeRelPath(pattern);
  if (!normFile || !normPattern) return false;

  if (normPattern.endsWith('/')) {
    return normFile.startsWith(normPattern);
  }

  if (!normPattern.includes('*')) {
    return normFile === normPattern || normFile.startsWith(`${normPattern}/`);
  }

  const fileSegs = normFile.split('/');
  const patSegs = normPattern.split('/');

  // Iterative DP over path segments supports ** and * in O(F * P) worst-case time
  const dp = new Array<boolean>(fileSegs.length + 1).fill(false);
  dp[0] = true;

  for (const pat of patSegs) {
    const next = new Array<boolean>(fileSegs.length + 1).fill(false);
    if (pat === '**') {
      let seen = false;
      for (let i = 0; i <= fileSegs.length; i++) {
        seen = seen || Boolean(dp[i]);
        next[i] = seen;
      }
    } else {
      for (let i = 1; i <= fileSegs.length; i++) {
        if (dp[i - 1] && matchSegmentWildcard(fileSegs[i - 1] ?? '', pat)) {
          next[i] = true;
        }
      }
    }
    for (let i = 0; i <= fileSegs.length; i++) {
      dp[i] = next[i] ?? false;
    }
  }

  return Boolean(dp[fileSegs.length]);
}

export interface VerificationProgress {
  totalLogic: number;
  verifiedLogic: number;
  totalAll: number;
  verifiedAll: number;
  foldedNonLogic: number;
}

/** Computes review verification coverage across logic and folded files. */
export function computeVerificationProgress(
  files: ClassifiedFileDiff[],
  verifiedPaths: ReadonlySet<string>,
): VerificationProgress {
  let totalLogic = 0;
  let verifiedLogic = 0;
  let verifiedAll = 0;
  let foldedNonLogic = 0;

  for (const file of files) {
    const norm = normalizeRelPath(file.filePath);
    const isVerified = verifiedPaths.has(norm);
    if (isVerified) verifiedAll += 1;
    if (file.category === 'logic') {
      totalLogic += 1;
      if (isVerified) verifiedLogic += 1;
    } else if (file.collapsedByDefault) {
      foldedNonLogic += 1;
    }
  }

  return {
    totalLogic,
    verifiedLogic,
    totalAll: files.length,
    verifiedAll,
    foldedNonLogic,
  };
}

export interface StackedReviewItem {
  summary: WhiteboardReviewSummary;
  depth: number;
}

/** Groups child stacked reviews under their parent ordered by stackOrder/createdAt while guarding cycles. */
export function orderStackedReviews(summaries: WhiteboardReviewSummary[]): StackedReviewItem[] {
  const byId = new Map<string, WhiteboardReviewSummary>();
  for (const s of summaries) {
    byId.set(s.id, s);
  }

  const childrenByParent = new Map<string, WhiteboardReviewSummary[]>();
  const roots: WhiteboardReviewSummary[] = [];

  for (const s of summaries) {
    if (s.parentReviewId && s.parentReviewId !== s.id && byId.has(s.parentReviewId)) {
      const list = childrenByParent.get(s.parentReviewId) ?? [];
      list.push(s);
      childrenByParent.set(s.parentReviewId, list);
    } else {
      roots.push(s);
    }
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => {
      const ao = a.stackOrder ?? Number.POSITIVE_INFINITY;
      const bo = b.stackOrder ?? Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
    });
  }

  const ordered: StackedReviewItem[] = [];
  const visited = new Set<string>();

  const visit = (item: WhiteboardReviewSummary, depth: number) => {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    ordered.push({ summary: item, depth });
    const children = childrenByParent.get(item.id) ?? [];
    for (const child of children) {
      visit(child, Math.min(depth + 1, 4));
    }
  };

  for (const root of roots) {
    visit(root, 0);
  }

  // Fallback for any disconnected mutual cycle (none should exist after roots check, but safe)
  for (const s of summaries) {
    if (!visited.has(s.id)) {
      visit(s, 0);
    }
  }

  return ordered;
}
