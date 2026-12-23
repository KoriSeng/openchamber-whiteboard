import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { FileSnippetResponse, ReviewFreshness } from '../shared/schema.ts';
import type { ServiceErrorCode } from '../shared/serviceErrors.ts';
import type { ParsedGitFileDiff } from './classifier.ts';

const execFileAsync = promisify(execFile);

const GIT_REF_PATTERN = /^[a-zA-Z0-9._/\-~^]+$/;
const MAX_SNIPPET_LINES = 400;
const DEFAULT_SNIPPET_WINDOW = 40;

export class BadRequestError extends Error {
  readonly status = 400;
  readonly code: ServiceErrorCode;
  readonly params?: Record<string, string>;

  constructor(message: string, code: ServiceErrorCode, params?: Record<string, string>) {
    super(message);
    this.name = 'BadRequestError';
    this.code = code;
    if (params) this.params = params;
  }
}

export class PathTraversalError extends Error {
  readonly status = 403;
  readonly code: ServiceErrorCode;
  readonly params?: Record<string, string>;

  constructor(message: string, code: ServiceErrorCode, params?: Record<string, string>) {
    super(message);
    this.name = 'PathTraversalError';
    this.code = code;
    if (params) this.params = params;
  }
}

export class NotFoundError extends Error {
  readonly status = 404;
  readonly code: ServiceErrorCode;
  readonly params?: Record<string, string>;

  constructor(message: string, code: ServiceErrorCode, params?: Record<string, string>) {
    super(message);
    this.name = 'NotFoundError';
    this.code = code;
    if (params) this.params = params;
  }
}

/** Validates a git ref against flag injection and invalid sequences. */
export function isValidGitRef(ref: string): boolean {
  if (!ref || ref.length > 200) return false;
  if (ref.startsWith('-')) return false;
  if (ref.includes('..')) return false;
  if (ref.endsWith('/') || ref.endsWith('.lock')) return false;
  return GIT_REF_PATTERN.test(ref);
}

/** Resolves a project-relative path and rejects any traversal outside projectDir. */
export function resolveSafeProjectPath(projectDir: string, relPath: string): string {
  if (!relPath || relPath.includes('\0') || path.isAbsolute(relPath)) {
    throw new PathTraversalError('Invalid relative file path.', 'INVALID_FILE_PATH');
  }

  const root = path.resolve(projectDir);
  const resolved = path.resolve(root, relPath);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;

  if (!resolved.startsWith(rootPrefix)) {
    throw new PathTraversalError('Path escapes project directory.', 'PATH_ESCAPES_PROJECT');
  }

  try {
    const realRoot = fs.realpathSync(root);
    const realTarget = fs.realpathSync(resolved);
    const realPrefix = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
    if (!realTarget.startsWith(realPrefix)) {
      throw new PathTraversalError('Symlink target escapes project directory.', 'SYMLINK_ESCAPES_PROJECT');
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }

  return resolved;
}

/** Executes a read-only git command safely without shell interpolation. */
export async function execGit(projectDir: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd: path.resolve(projectDir),
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: '0',
    },
  });
  return stdout;
}

function mapGitStatus(code: string): ParsedGitFileDiff['status'] {
  if (code.startsWith('A')) return 'added';
  if (code.startsWith('D')) return 'deleted';
  if (code.startsWith('R')) return 'renamed';
  return 'modified';
}

function parseNameStatusZ(output: string): Map<string, ParsedGitFileDiff['status']> {
  const statuses = new Map<string, ParsedGitFileDiff['status']>();
  const tokens = output.split('\0');
  let i = 0;
  while (i < tokens.length) {
    const code = tokens[i++];
    if (!code) continue;
    if (code.startsWith('R') || code.startsWith('C')) {
      const _oldPath = tokens[i++];
      const newPath = tokens[i++];
      if (newPath) statuses.set(newPath, mapGitStatus(code));
    } else {
      const filePath = tokens[i++];
      if (filePath) statuses.set(filePath, mapGitStatus(code));
    }
  }
  return statuses;
}

function parseNumstatZ(output: string): Array<{ filePath: string; additions: number; deletions: number }> {
  const results: Array<{ filePath: string; additions: number; deletions: number }> = [];
  const tokens = output.split('\0');
  let i = 0;
  while (i < tokens.length) {
    const record = tokens[i++];
    if (!record) continue;
    const [addRaw, delRaw, pathRest] = record.split('\t');
    const additions = addRaw === '-' ? 0 : Number.parseInt(addRaw ?? '0', 10) || 0;
    const deletions = delRaw === '-' ? 0 : Number.parseInt(delRaw ?? '0', 10) || 0;

    if (pathRest === '') {
      // Rename entry: next two NUL-terminated tokens are oldPath, newPath
      const _oldPath = tokens[i++];
      const newPath = tokens[i++];
      if (newPath) {
        results.push({ filePath: newPath, additions, deletions });
      }
    } else if (pathRest !== undefined) {
      results.push({ filePath: pathRest, additions, deletions });
    }
  }
  return results;
}

function splitRawDiffByFile(rawOutput: string): Map<string, string> {
  const diffs = new Map<string, string>();
  if (!rawOutput.trim()) return diffs;

  const chunks = rawOutput.split(/^diff --git /m);
  for (const chunk of chunks) {
    if (!chunk.trim()) continue;
    const fullChunk = `diff --git ${chunk}`;
    const lines = fullChunk.split('\n');
    let targetPath: string | null = null;

    for (const line of lines.slice(0, 12)) {
      if (line.startsWith('+++ b/')) {
        targetPath = line.slice(6).trim();
        break;
      }
      if (line.startsWith('rename to ')) {
        targetPath = line.slice(10).trim();
      }
    }

    if (!targetPath) {
      // Deleted file fallback: read from --- a/<path> or header b/<path>
      for (const line of lines.slice(0, 12)) {
        if (line.startsWith('--- a/')) {
          targetPath = line.slice(6).trim();
          break;
        }
      }
    }

    if (!targetPath) {
      const headerMatch = lines[0]?.match(/^diff --git a\/.+ b\/(.+)$/);
      if (headerMatch?.[1]) {
        targetPath = headerMatch[1].trim();
      }
    }

    if (targetPath) {
      diffs.set(targetPath, fullChunk.trimEnd());
    }
  }

  return diffs;
}

/** Computes parsed file diffs for `<baseRef>...<headRef>` inside projectDir. */
export async function getReviewDiff(
  projectDir: string,
  baseRef: string,
  headRef: string,
  fileFilter?: string,
): Promise<ParsedGitFileDiff[]> {
  if (!isValidGitRef(baseRef)) {
    throw new BadRequestError(`Invalid baseRef "${baseRef}".`, 'INVALID_BASE_REF', { ref: baseRef });
  }
  if (!isValidGitRef(headRef)) {
    throw new BadRequestError(`Invalid headRef "${headRef}".`, 'INVALID_HEAD_REF', { ref: headRef });
  }

  let normalizedFilter: string | undefined;
  if (fileFilter && fileFilter.trim()) {
    resolveSafeProjectPath(projectDir, fileFilter.trim());
    normalizedFilter = fileFilter.trim().replace(/\\/g, '/');
  }

  const range = `${baseRef}...${headRef}`;
  const pathArgs = normalizedFilter ? ['--', normalizedFilter] : [];

  const [nameStatusOut, numstatOut, rawDiffOut] = await Promise.all([
    execGit(projectDir, ['diff', '--name-status', '-z', range, ...pathArgs]),
    execGit(projectDir, ['diff', '--numstat', '-z', range, ...pathArgs]),
    execGit(projectDir, ['diff', '--no-color', range, ...pathArgs]),
  ]);

  const statuses = parseNameStatusZ(nameStatusOut);
  const stats = parseNumstatZ(numstatOut);
  const rawDiffs = splitRawDiffByFile(rawDiffOut);

  const files: ParsedGitFileDiff[] = [];
  const seen = new Set<string>();

  for (const stat of stats) {
    seen.add(stat.filePath);
    files.push({
      filePath: stat.filePath,
      status: statuses.get(stat.filePath) ?? 'modified',
      additions: stat.additions,
      deletions: stat.deletions,
      rawDiff: rawDiffs.get(stat.filePath) ?? '',
    });
  }

  for (const [filePath, status] of statuses) {
    if (seen.has(filePath)) continue;
    files.push({
      filePath,
      status,
      additions: 0,
      deletions: 0,
      rawDiff: rawDiffs.get(filePath) ?? '',
    });
  }

  return files;
}

async function tryResolveCommitSha(projectDir: string, ref: string): Promise<string | undefined> {
  if (!isValidGitRef(ref)) return undefined;
  try {
    const sha = (await execGit(projectDir, ['rev-parse', '--verify', `${ref}^{commit}`])).trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

/** Resolves baseRef, headRef, and headSha safely for quick branch diff previews. */
export async function resolveDefaultDiffRefs(
  projectDir: string,
  requestedBase?: string,
  requestedHead?: string,
): Promise<{ baseRef: string; headRef: string; headSha?: string }> {
  const trimmedHead = requestedHead?.trim();
  if (trimmedHead && !isValidGitRef(trimmedHead)) {
    throw new BadRequestError(`Invalid headRef "${trimmedHead}".`, 'INVALID_HEAD_REF', { ref: trimmedHead });
  }
  const headRef = trimmedHead || 'HEAD';

  const trimmedBase = requestedBase?.trim();
  if (trimmedBase && !isValidGitRef(trimmedBase)) {
    throw new BadRequestError(`Invalid baseRef "${trimmedBase}".`, 'INVALID_BASE_REF', { ref: trimmedBase });
  }

  const headSha = await tryResolveCommitSha(projectDir, headRef);
  if (trimmedBase) {
    return { baseRef: trimmedBase, headRef, ...(headSha ? { headSha } : {}) };
  }

  const candidates: string[] = [];
  try {
    const originSym = (
      await execGit(projectDir, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])
    ).trim();
    if (originSym && isValidGitRef(originSym)) {
      if (originSym.startsWith('origin/')) {
        candidates.push(originSym.slice('origin/'.length));
      }
      candidates.push(originSym);
    }
  } catch {
    // origin/HEAD may not be configured; fall through to standard branch names
  }
  candidates.push('main', 'master', 'develop');

  let baseRef: string | undefined;
  let baseSha: string | undefined;
  for (const candidate of candidates) {
    const resolved = await tryResolveCommitSha(projectDir, candidate);
    if (resolved) {
      baseRef = candidate;
      baseSha = resolved;
      break;
    }
  }

  if (!baseRef || (headSha && baseSha === headSha && headRef === 'HEAD')) {
    const parentSha = await tryResolveCommitSha(projectDir, 'HEAD~1');
    if (parentSha) {
      baseRef = 'HEAD~1';
    }
  }

  return {
    baseRef: baseRef ?? 'main',
    headRef,
    ...(headSha ? { headSha } : {}),
  };
}

export interface DiffStatEntry {
  filePath: string;
  additions: number;
  deletions: number;
}

/** Collects lightweight diff file counts and line stats without reading full patch bodies. */
export async function getDiffStatSummary(
  projectDir: string,
  requestedBase?: string,
  requestedHead?: string,
): Promise<{ baseRef: string; headRef: string; headSha?: string; entries: DiffStatEntry[] }> {
  const { baseRef, headRef, headSha } = await resolveDefaultDiffRefs(
    projectDir,
    requestedBase,
    requestedHead,
  );
  const baseSha = await tryResolveCommitSha(projectDir, baseRef);
  if (!headSha || !baseSha || baseSha === headSha) {
    return { baseRef, headRef, ...(headSha ? { headSha } : {}), entries: [] };
  }

  const range = `${baseRef}...${headRef}`;
  const [nameStatusOut, numstatOut] = await Promise.all([
    execGit(projectDir, ['diff', '--name-status', '-z', range]),
    execGit(projectDir, ['diff', '--numstat', '-z', range]),
  ]);

  const statuses = parseNameStatusZ(nameStatusOut);
  const stats = parseNumstatZ(numstatOut);
  const entries: DiffStatEntry[] = [];
  const seen = new Set<string>();

  for (const stat of stats) {
    seen.add(stat.filePath);
    entries.push(stat);
  }
  for (const filePath of statuses.keys()) {
    if (seen.has(filePath)) continue;
    entries.push({ filePath, additions: 0, deletions: 0 });
  }

  return { baseRef, headRef, headSha, entries };
}

/** Checks whether headRef has moved since recordedHeadSha and counts commits behind. */
export async function getReviewFreshness(
  projectDir: string,
  headRef: string,
  recordedHeadSha?: string,
): Promise<ReviewFreshness | undefined> {
  if (!recordedHeadSha || !/^[0-9a-f]{7,40}$/i.test(recordedHeadSha) || !isValidGitRef(headRef)) {
    return undefined;
  }

  let currentHeadSha: string;
  try {
    currentHeadSha = (await execGit(projectDir, ['rev-parse', '--verify', `${headRef}^{commit}`])).trim();
  } catch {
    return undefined;
  }

  if (!/^[0-9a-f]{7,40}$/i.test(currentHeadSha)) {
    return undefined;
  }

  if (currentHeadSha.toLowerCase() === recordedHeadSha.toLowerCase()) {
    return {
      recordedHeadSha,
      currentHeadSha,
      isStale: false,
      commitsBehind: 0,
    };
  }

  let commitsBehind = 1;
  try {
    const countRaw = (
      await execGit(projectDir, ['rev-list', '--count', `${recordedHeadSha}..${currentHeadSha}`])
    ).trim();
    const parsed = Number.parseInt(countRaw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      commitsBehind = parsed;
    }
  } catch {
    commitsBehind = 1;
  }

  return {
    recordedHeadSha,
    currentHeadSha,
    isStale: true,
    commitsBehind,
  };
}

/** Safely opens and reads a regular file inside projectDir using a single file descriptor (no TOCTOU). */
export function readSafeProjectFile(projectDir: string, relPath: string): string {
  const safePath = resolveSafeProjectPath(projectDir, relPath);
  let fd: number;
  try {
    fd = fs.openSync(safePath, 'r');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      throw new NotFoundError(`File not found: ${relPath}`, 'FILE_NOT_FOUND', { path: relPath });
    }
    if (code === 'EISDIR') {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, 'NOT_REGULAR_FILE', { path: relPath });
    }
    throw err;
  }

  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, 'NOT_REGULAR_FILE', { path: relPath });
    }
    return fs.readFileSync(fd, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

/** Reads a clamped line-numbered snippet from a file inside projectDir. */
export function readFileSnippet(
  projectDir: string,
  relPath: string,
  requestedStart?: number,
  requestedEnd?: number,
): FileSnippetResponse {
  const content = readSafeProjectFile(projectDir, relPath);
  const allLines = content.split(/\r?\n/);
  const totalLines = allLines.length;

  const startLine = Math.max(1, Math.min(totalLines, Number.isFinite(requestedStart) ? Math.floor(requestedStart!) : 1));
  const rawEnd =
    requestedEnd !== undefined && Number.isFinite(requestedEnd)
      ? Math.floor(requestedEnd)
      : startLine + DEFAULT_SNIPPET_WINDOW - 1;
  const clampedEnd = Math.min(totalLines, Math.max(startLine, Math.min(rawEnd, startLine + MAX_SNIPPET_LINES - 1)));

  const lines = [];
  for (let ln = startLine; ln <= clampedEnd; ln++) {
    lines.push({
      lineNumber: ln,
      text: allLines[ln - 1] ?? '',
    });
  }

  return {
    filePath: relPath.replace(/\\/g, '/'),
    startLine,
    endLine: clampedEnd,
    totalLines,
    lines,
  };
}
