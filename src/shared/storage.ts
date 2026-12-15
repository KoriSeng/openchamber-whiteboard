import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WhiteboardReview, WhiteboardReviewSummary } from './schema.ts';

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

/** Atomically writes a WhiteboardReview JSON file using a temporary file + rename. */
export function writeReview(review: WhiteboardReview): void {
  const targetPath = getReviewFilePath(review.projectDir, review.id);
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(review, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, targetPath);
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
  };
}

/** Lists all review summaries for a project sorted newest-first by updatedAt. */
export function listReviews(projectDir: string): WhiteboardReviewSummary[] {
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
        summaries.push(toReviewSummary(parsed));
      }
    } catch {
      // Skip malformed review files rather than breaking the entire listing
    }
  }

  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}
