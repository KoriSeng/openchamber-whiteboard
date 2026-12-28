import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readSafeProjectFile, resolveSafeProjectPath } from '../service/git.ts';
import { orderStackedReviews, type StackedReviewItem } from './coverage.ts';
import type {
  WhiteboardProjectSummary,
  WhiteboardReview,
  WhiteboardReviewSummary,
} from './schema.ts';
import {
  applyTagEdits,
  buildAutoTags,
  DEFAULT_TAGS_FILE,
  MAX_CONFIG_DEFAULT_TAGS,
  mergeReviewTags,
  normalizeTags,
  type TagEdits,
} from './tags.ts';
export { orderStackedReviews, type StackedReviewItem };

const DEFAULT_TAGS_MAX_BYTES = 64 * 1024;

const REVIEW_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

/** Returns the root directory for persisted Whiteboard reviews. */
export function getStoreRoot(): string {
  const override = process.env.OPENCHAMBER_WHITEBOARD_DIR?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(os.homedir(), '.config', 'openchamber', 'whiteboard');
}

/** Computes a deterministic 16-char project hash from a resolved workspace directory. */
export function projectHash(projectDir: string): string {
  return crypto
    .createHash('sha256')
    .update(path.resolve(projectDir))
    .digest('hex')
    .slice(0, 16);
}

/** Returns the directory where reviews for a given project are stored. */
export function getProjectStoreDir(projectDir: string): string {
  return path.join(getStoreRoot(), projectHash(projectDir));
}

/** Validates review IDs to prevent path traversal or invalid filenames. */
export function isValidReviewId(id: string): boolean {
  return REVIEW_ID_PATTERN.test(id);
}

/** Resolves the JSON file path for a review ID after validation. */
export function getReviewFilePath(projectDir: string, reviewId: string): string {
  if (!isValidReviewId(reviewId)) {
    throw new Error(`Invalid reviewId "${reviewId}". Expected 1-80 chars of [a-zA-Z0-9_-].`);
  }
  return path.join(getProjectStoreDir(projectDir), `${reviewId}.json`);
}

/** Resolves the export artifact path inside the project's Whiteboard store after validation. */
export function getExportFilePath(projectDir: string, reviewId: string, ext: 'html' | 'md'): string {
  if (!isValidReviewId(reviewId)) {
    throw new Error(`Invalid reviewId "${reviewId}". Expected 1-80 chars of [a-zA-Z0-9_-].`);
  }
  return path.join(getProjectStoreDir(projectDir), 'exports', `${reviewId}.${ext}`);
}

/** Atomically writes a WhiteboardReview JSON file using a temporary file + rename. */
export function writeReview(review: WhiteboardReview): void {
  const targetPath = getReviewFilePath(review.projectDir, review.id);
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(review, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, targetPath);
}

/** Atomically writes an exported artifact (.html or .md) to the project's exports directory. */
export function writeExportArtifact(
  projectDir: string,
  reviewId: string,
  ext: 'html' | 'md',
  content: string,
): string {
  const targetPath = getExportFilePath(projectDir, reviewId, ext);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, targetPath);
  return targetPath;
}

/** Reads a WhiteboardReview from disk, returning null if it does not exist. */
export function readReview(projectDir: string, reviewId: string): WhiteboardReview | null {
  const targetPath = getReviewFilePath(projectDir, reviewId);
  try {
    const raw = fs.readFileSync(targetPath, 'utf8');
    return JSON.parse(raw) as WhiteboardReview;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

/** Converts a full review into its compact summary metadata. */
export function toReviewSummary(review: WhiteboardReview): WhiteboardReviewSummary {
  const tags = Array.isArray(review.tags) ? normalizeTags(review.tags) : [];
  return {
    id: review.id,
    projectDir: review.projectDir,
    mode: review.mode ?? (review.baseRef ? 'diff' : 'explain'),
    baseRef: review.baseRef,
    headRef: review.headRef,
    summary: review.summary,
    diagramCount: Array.isArray(review.diagrams) ? review.diagrams.length : 0,
    decisionCount: Array.isArray(review.decisions) ? review.decisions.length : 0,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    ...(review.parentReviewId ? { parentReviewId: review.parentReviewId } : {}),
    ...(typeof review.stackOrder === 'number' ? { stackOrder: review.stackOrder } : {}),
    ...(tags.length > 0 ? { tags } : {}),
  };
}

/** Lists all review summaries for a project sorted newest-first by updatedAt. */
export function listReviews(
  projectDir: string,
  options?: { tag?: string },
): WhiteboardReviewSummary[] {
  const dir = getProjectStoreDir(projectDir);
  let entries: string[];
  try {
    entries = fs.readdirSync(dir);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const tagFilter = options?.tag;
  const summaries: WhiteboardReviewSummary[] = [];
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    const reviewId = name.slice(0, -5);
    if (!isValidReviewId(reviewId)) continue;
    const fullPath = path.join(dir, name);
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(raw) as WhiteboardReview;
      if (parsed && typeof parsed.id === 'string') {
        const summary = toReviewSummary(parsed);
        if (tagFilter && !summary.tags?.includes(tagFilter)) continue;
        summaries.push(summary);
      }
    } catch {
      // Skip malformed review files rather than breaking the entire listing
    }
  }

  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}

/**
 * Scans every project store directory and lists review summaries newest-updated first, optionally filtered by tag.
 * Serves `GET /all-reviews` for the full-page cross-project tag view only; the sidebar panel uses `listReviews`.
 */
export function listAllReviews(options?: { tag?: string }): WhiteboardReviewSummary[] {
  const storeRoot = getStoreRoot();
  let subdirs: fs.Dirent[];
  try {
    subdirs = fs.readdirSync(storeRoot, { withFileTypes: true });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return [];
    throw error;
  }

  const tagFilter = options?.tag;
  const summaries: WhiteboardReviewSummary[] = [];
  for (const dirent of subdirs) {
    if (!dirent.isDirectory()) continue;
    const projectStoreDir = path.join(storeRoot, dirent.name);
    let files: string[];
    try {
      files = fs.readdirSync(projectStoreDir);
    } catch {
      continue;
    }
    for (const fileName of files) {
      if (!fileName.endsWith('.json')) continue;
      const reviewId = fileName.slice(0, -5);
      if (!isValidReviewId(reviewId)) continue;
      try {
        const raw = fs.readFileSync(path.join(projectStoreDir, fileName), 'utf8');
        const parsed = JSON.parse(raw) as WhiteboardReview;
        if (!parsed || typeof parsed.id !== 'string' || typeof parsed.projectDir !== 'string') {
          continue;
        }
        const summary = toReviewSummary(parsed);
        if (tagFilter && !summary.tags?.includes(tagFilter)) continue;
        summaries.push(summary);
      } catch {
        // Skip malformed review files rather than breaking the entire listing
      }
    }
  }

  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}

/** Scans the Whiteboard store root and lists all projects with saved reviews sorted newest-updated first. */
export function listProjects(): WhiteboardProjectSummary[] {
  const storeRoot = getStoreRoot();
  let subdirs: fs.Dirent[];
  try {
    subdirs = fs.readdirSync(storeRoot, { withFileTypes: true });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return [];
    throw error;
  }

  const byProject = new Map<string, { reviewCount: number; latestUpdatedAt: string }>();

  for (const dirent of subdirs) {
    if (!dirent.isDirectory()) continue;
    const projectStoreDir = path.join(storeRoot, dirent.name);
    let files: string[];
    try {
      files = fs.readdirSync(projectStoreDir);
    } catch {
      continue;
    }

    for (const fileName of files) {
      if (!fileName.endsWith('.json')) continue;
      const reviewId = fileName.slice(0, -5);
      if (!isValidReviewId(reviewId)) continue;
      try {
        const raw = fs.readFileSync(path.join(projectStoreDir, fileName), 'utf8');
        const parsed = JSON.parse(raw) as WhiteboardReview;
        if (!parsed || typeof parsed.id !== 'string' || typeof parsed.projectDir !== 'string') {
          continue;
        }
        const projectDir = path.resolve(parsed.projectDir);
        const updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : parsed.createdAt ?? '';
        const existing = byProject.get(projectDir);
        if (!existing) {
          byProject.set(projectDir, { reviewCount: 1, latestUpdatedAt: updatedAt });
        } else {
          existing.reviewCount += 1;
          if (Date.parse(updatedAt) > Date.parse(existing.latestUpdatedAt)) {
            existing.latestUpdatedAt = updatedAt;
          }
        }
      } catch {
        // Ignore malformed files
      }
    }
  }

  const baseCounts = new Map<string, number>();
  for (const projectDir of byProject.keys()) {
    const base = path.basename(projectDir) || projectDir;
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }

  const projects: WhiteboardProjectSummary[] = [];
  for (const [projectDir, info] of byProject.entries()) {
    const base = path.basename(projectDir) || projectDir;
    const parent = path.basename(path.dirname(projectDir));
    const disambiguated =
      (baseCounts.get(base) ?? 0) > 1 && parent ? `${parent}/${base}` : base;
    projects.push({
      projectDir,
      name: disambiguated,
      reviewCount: info.reviewCount,
      latestUpdatedAt: info.latestUpdatedAt,
    });
  }

  projects.sort((a, b) => Date.parse(b.latestUpdatedAt) - Date.parse(a.latestUpdatedAt));
  return projects;
}

/** Reads optional default tags from `<projectDir>/.openchamber/whiteboard.json`; any failure degrades to []. */
export function readDefaultTags(projectDir: string): string[] {
  try {
    const safePath = resolveSafeProjectPath(projectDir, DEFAULT_TAGS_FILE);
    const stat = fs.statSync(safePath);
    if (!stat.isFile() || stat.size > DEFAULT_TAGS_MAX_BYTES) return [];
    const raw = readSafeProjectFile(projectDir, DEFAULT_TAGS_FILE);
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    const rawDefaults = (parsed as Record<string, unknown>).defaultTags;
    if (!Array.isArray(rawDefaults)) return [];
    return normalizeTags(rawDefaults, MAX_CONFIG_DEFAULT_TAGS);
  } catch {
    return [];
  }
}

/** Synthesizes the final tag list for a new review: explicit + config defaultTags + auto tags. */
export function resolveNewReviewTags(
  projectDir: string,
  explicitTags: readonly string[] | undefined,
  options?: { sessionId?: string | null; now?: Date },
): string[] {
  return mergeReviewTags(explicitTags, readDefaultTags(projectDir), buildAutoTags(projectDir, options));
}

/**
 * Applies add/remove tag edits to a saved review. Returns null when missing, or `{ ok: false }`
 * without writing when the edit would exceed the per-review limit.
 */
export function updateReviewTags(
  projectDir: string,
  reviewId: string,
  edits: TagEdits,
): { ok: true; review: WhiteboardReview } | { ok: false; reason: 'limit' } | null {
  const review = readReview(projectDir, reviewId);
  if (!review) return null;
  const result = applyTagEdits(normalizeTags(review.tags ?? []), edits);
  if (!result.ok) return { ok: false, reason: result.reason };
  if (result.tags.length === 0) {
    delete review.tags;
  } else {
    review.tags = result.tags;
  }
  review.updatedAt = new Date().toISOString();
  writeReview(review);
  return { ok: true, review };
}
