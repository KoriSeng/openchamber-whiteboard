import { matchesLensPath, normalizeRelPath } from '../shared/coverage.ts';
import type {
  ClassifiedFileDiff,
  HunkCategory,
  SemanticHunkOverride,
  WorkspaceChangeStatus,
} from '../shared/schema.ts';
import { getDiffStatSummary, readSafeProjectFile } from './git.ts';

export interface GitAttributeRule {
  pattern: string;
  generated?: boolean;
  vendored?: boolean;
}

export interface ParsedGitFileDiff {
  filePath: string;
  status: 'added' | 'modified' | 'deleted' | 'renamed';
  additions: number;
  deletions: number;
  rawDiff: string;
}

const GENERATED_BASENAMES = new Set([
  'package-lock.json',
  'bun.lockb',
  'bun.lock',
  'yarn.lock',
  'pnpm-lock.yaml',
  'composer.lock',
  'cargo.lock',
  'poetry.lock',
]);

/** Parses linguist-generated and linguist-vendored rules from .gitattributes text. */
export function parseGitAttributesContent(content: string): GitAttributeRule[] {
  const rules: GitAttributeRule[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    const pattern = parts[0];
    if (!pattern || parts.length < 2) continue;

    let generated: boolean | undefined;
    let vendored: boolean | undefined;
    for (const token of parts.slice(1)) {
      if (token === 'linguist-generated' || token === 'linguist-generated=true') {
        generated = true;
      } else if (token === '-linguist-generated' || token === 'linguist-generated=false') {
        generated = false;
      } else if (token === 'linguist-vendored' || token === 'linguist-vendored=true') {
        vendored = true;
      } else if (token === '-linguist-vendored' || token === 'linguist-vendored=false') {
        vendored = false;
      }
    }

    if (generated !== undefined || vendored !== undefined) {
      rules.push({ pattern, generated, vendored });
    }
  }
  return rules;
}

/** Loads .gitattributes rules from projectDir safely using single-FD read, ignoring missing files. */
export function loadGitAttributeOverrides(projectDir: string): GitAttributeRule[] {
  try {
    const content = readSafeProjectFile(projectDir, '.gitattributes');
    return parseGitAttributesContent(content);
  } catch {
    return [];
  }
}

function matchesGitAttributePattern(normPath: string, pattern: string): boolean {
  const cleanPattern = pattern.replace(/^\//, '');
  if (!cleanPattern) return false;
  if (cleanPattern.includes('/')) {
    return matchesLensPath(normPath, cleanPattern);
  }
  const baseName = normPath.slice(normPath.lastIndexOf('/') + 1);
  return matchesLensPath(baseName, cleanPattern) || matchesLensPath(normPath, `**/${cleanPattern}`);
}

/** Classifies a repository-relative path into a semantic hunk category, respecting .gitattributes overrides. */
export function classifyFilePath(
  filePath: string,
  gitAttributes: GitAttributeRule[] = [],
): {
  category: HunkCategory;
  collapsedByDefault: boolean;
} {
  const normalized = normalizeRelPath(filePath);
  const lower = normalized.toLowerCase();
  const baseName = lower.slice(lower.lastIndexOf('/') + 1);

  let category: HunkCategory = 'logic';

  if (
    GENERATED_BASENAMES.has(baseName) ||
    baseName.endsWith('.min.js') ||
    baseName.endsWith('.min.css') ||
    baseName.endsWith('.map') ||
    baseName.includes('.generated.') ||
    /(^|\/)(dist|build|coverage|\.next|out)\//.test(lower)
  ) {
    category = 'generated';
  } else if (
    /\.(test|spec)\.[^./]+$/.test(baseName) ||
    /(^|\/)(__tests__|tests?)\//.test(lower)
  ) {
    category = 'test';
  } else if (
    baseName.endsWith('.md') ||
    baseName.endsWith('.mdx') ||
    /(^|\/)docs?\//.test(lower) ||
    /(^|\/)license(\.[^/]+)?$/.test(lower)
  ) {
    category = 'docs';
  } else if (
    /\.(json|ya?ml|toml|ini)$/.test(baseName) ||
    /^\.(eslintrc|prettierrc|editorconfig)/.test(baseName) ||
    /\.config\.[^./]+$/.test(baseName)
  ) {
    category = 'config';
  }

  for (const rule of gitAttributes) {
    if (!matchesGitAttributePattern(normalized, rule.pattern)) continue;
    if (rule.generated === true || rule.vendored === true) {
      category = 'generated';
    } else if (
      (rule.generated === false || rule.vendored === false) &&
      category === 'generated'
    ) {
      category = 'logic';
    }
  }

  return {
    category,
    collapsedByDefault: category !== 'logic',
  };
}

/** Merges semantic overrides and optional .gitattributes rules onto parsed diffs, sorting logic files first. */
export function buildClassifiedDiffs(
  parsedFiles: ParsedGitFileDiff[],
  overrides: SemanticHunkOverride[] = [],
  gitAttributes: GitAttributeRule[] = [],
): ClassifiedFileDiff[] {
  const overridesByFile = new Map<string, SemanticHunkOverride[]>();
  for (const override of overrides) {
    const key = normalizeRelPath(override.filePath);
    const list = overridesByFile.get(key) ?? [];
    list.push(override);
    overridesByFile.set(key, list);
  }

  const classified: ClassifiedFileDiff[] = parsedFiles.map((file) => {
    const normalizedPath = normalizeRelPath(file.filePath);
    const { category, collapsedByDefault } = classifyFilePath(normalizedPath, gitAttributes);
    return {
      filePath: normalizedPath,
      status: file.status,
      category,
      collapsedByDefault,
      additions: file.additions,
      deletions: file.deletions,
      rawDiff: file.rawDiff,
      overrides: overridesByFile.get(normalizedPath) ?? [],
    };
  });

  classified.sort((a, b) => {
    const aLogic = a.category === 'logic' ? 0 : 1;
    const bLogic = b.category === 'logic' ? 0 : 1;
    if (aLogic !== bLogic) return aLogic - bLogic;
    return a.filePath.localeCompare(b.filePath);
  });

  return classified;
}

/** Summarizes current workspace branch changes for post-turn nudge and auto-draft evaluation. */
export async function getWorkspaceChangeStatus(
  projectDir: string,
  existingHeadShas: ReadonlySet<string>,
): Promise<WorkspaceChangeStatus> {
  const { baseRef, headRef, headSha, entries } = await getDiffStatSummary(projectDir);
  const gitAttributes = loadGitAttributeOverrides(projectDir);

  let logicFiles = 0;
  let totalAdditions = 0;
  let totalDeletions = 0;

  for (const entry of entries) {
    const normalizedPath = normalizeRelPath(entry.filePath);
    const { category } = classifyFilePath(normalizedPath, gitAttributes);
    if (category === 'logic') {
      logicFiles += 1;
    }
    totalAdditions += entry.additions;
    totalDeletions += entry.deletions;
  }

  return {
    baseRef,
    headRef,
    ...(headSha ? { headSha } : {}),
    totalFiles: entries.length,
    logicFiles,
    totalAdditions,
    totalDeletions,
    hasFreshReview: Boolean(headSha && existingHeadShas.has(headSha.toLowerCase())),
  };
}
