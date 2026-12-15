import type {
  ClassifiedFileDiff,
  HunkCategory,
  SemanticHunkOverride,
} from '../shared/schema.ts';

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

/** Classifies a repository-relative path into a semantic hunk category. */
export function classifyFilePath(filePath: string): {
  category: HunkCategory;
  collapsedByDefault: boolean;
} {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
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

  return {
    category,
    collapsedByDefault: category !== 'logic',
  };
}

/** Merges semantic overrides onto parsed diffs and sorts logic files first. */
export function buildClassifiedDiffs(
  parsedFiles: ParsedGitFileDiff[],
  overrides: SemanticHunkOverride[] = [],
): ClassifiedFileDiff[] {
  const overridesByFile = new Map<string, SemanticHunkOverride[]>();
  for (const override of overrides) {
    const key = override.filePath.replace(/\\/g, '/').replace(/^\.\//, '');
    const list = overridesByFile.get(key) ?? [];
    list.push(override);
    overridesByFile.set(key, list);
  }

  const classified: ClassifiedFileDiff[] = parsedFiles.map((file) => {
    const normalizedPath = file.filePath.replace(/\\/g, '/').replace(/^\.\//, '');
    const { category, collapsedByDefault } = classifyFilePath(normalizedPath);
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
