import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Language, Parser, type Node as SyntaxNode } from 'web-tree-sitter';
import type { DiffHunkSymbol } from '../shared/schema.ts';
import { resolveSafeProjectPath } from './git.ts';

export interface DiffHunkRange {
  startLine: number;
  endLine: number;
  headerContext?: string;
}

type GrammarName = 'typescript' | 'tsx' | 'javascript' | 'python' | 'go';

interface SymbolSpan {
  symbol: string;
  kind: string;
  startLine: number;
  endLine: number;
}

const EXT_TO_GRAMMAR: Record<string, GrammarName> = {
  '.ts': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.tsx': 'tsx',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.py': 'python',
  '.go': 'go',
};

const GRAMMAR_FILENAMES: Record<GrammarName, string> = {
  typescript: 'tree-sitter-typescript.wasm',
  tsx: 'tree-sitter-tsx.wasm',
  javascript: 'tree-sitter-javascript.wasm',
  python: 'tree-sitter-python.wasm',
  go: 'tree-sitter-go.wasm',
};

const HUNK_HEADER_RE = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@(.*)$/;

let parserInitPromise: Promise<void> | null = null;
const languageCache = new Map<GrammarName, Promise<Language>>();

function findCoreWasmPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const bundled = path.join(here, 'wasm', 'tree-sitter.wasm');
  if (fs.existsSync(bundled)) return bundled;

  const repoRoot = path.resolve(here, '../..');
  const nodeMod = path.join(repoRoot, 'node_modules/web-tree-sitter/tree-sitter.wasm');
  if (fs.existsSync(nodeMod)) return nodeMod;

  throw new Error('Could not locate tree-sitter.wasm');
}

function findGrammarWasmPath(grammar: GrammarName): string {
  const filename = GRAMMAR_FILENAMES[grammar];
  const here = path.dirname(fileURLToPath(import.meta.url));
  const bundled = path.join(here, 'wasm', filename);
  if (fs.existsSync(bundled)) return bundled;

  const repoRoot = path.resolve(here, '../..');
  const nodeMod = path.join(repoRoot, 'node_modules/@vscode/tree-sitter-wasm/wasm', filename);
  if (fs.existsSync(nodeMod)) return nodeMod;

  throw new Error(`Could not locate grammar WASM "${filename}"`);
}

async function ensureTreeSitterReady(): Promise<void> {
  if (!parserInitPromise) {
    parserInitPromise = Parser.init({
      locateFile: () => findCoreWasmPath(),
    }).catch((err) => {
      parserInitPromise = null;
      throw err;
    });
  }
  await parserInitPromise;
}

async function loadGrammar(grammar: GrammarName): Promise<Language> {
  await ensureTreeSitterReady();
  let pending = languageCache.get(grammar);
  if (!pending) {
    pending = Language.load(findGrammarWasmPath(grammar)).catch((err) => {
      languageCache.delete(grammar);
      throw err;
    });
    languageCache.set(grammar, pending);
  }
  return await pending;
}

/** Extracts 1-based new-file hunk line ranges and optional @@ context from a unified diff. */
export function parseDiffHunkRanges(rawDiff: string): DiffHunkRange[] {
  const ranges: DiffHunkRange[] = [];
  if (!rawDiff) return ranges;

  for (const line of rawDiff.split('\n')) {
    const match = line.match(HUNK_HEADER_RE);
    if (!match) continue;
    const startLine = Number.parseInt(match[1] ?? '1', 10);
    const countRaw = match[2];
    const count = countRaw !== undefined ? Number.parseInt(countRaw, 10) : 1;
    const endLine = startLine + Math.max(1, count) - 1;
    const headerContext = match[3]?.trim() || undefined;
    ranges.push({ startLine, endLine, headerContext });
  }

  return ranges;
}

function extractSymbolForNode(
  node: SyntaxNode,
  enclosingClass: string | null,
): { symbol: string; kind: string; nextClass: string | null } | null {
  const type = node.type;

  if (type === 'class_declaration' || type === 'class_definition') {
    const name = node.childForFieldName('name')?.text;
    if (!name) return null;
    return { symbol: name, kind: 'class', nextClass: name };
  }

  if (type === 'interface_declaration') {
    const name = node.childForFieldName('name')?.text;
    return name ? { symbol: name, kind: 'interface', nextClass: enclosingClass } : null;
  }

  if (type === 'type_alias_declaration' || type === 'type_spec') {
    const name = node.childForFieldName('name')?.text;
    return name ? { symbol: name, kind: 'type', nextClass: enclosingClass } : null;
  }

  if (type === 'function_declaration' || type === 'function_definition') {
    const name = node.childForFieldName('name')?.text;
    if (!name) return null;
    const qualified = enclosingClass ? `${enclosingClass}.${name}` : name;
    return {
      symbol: qualified,
      kind: enclosingClass ? 'method' : 'function',
      nextClass: enclosingClass,
    };
  }

  if (type === 'method_definition' || type === 'method_declaration') {
    const name = node.childForFieldName('name')?.text;
    if (!name) return null;
    const receiverType =
      node.childForFieldName('receiver')?.text?.replace(/^\(\s*\w+\s+\*?([^\s)]+)\s*\)$/, '$1') || null;
    const prefix = enclosingClass || receiverType;
    return {
      symbol: prefix ? `${prefix}.${name}` : name,
      kind: 'method',
      nextClass: enclosingClass,
    };
  }

  if (type === 'variable_declarator') {
    const nameNode = node.childForFieldName('name');
    const valueNode = node.childForFieldName('value');
    if (
      nameNode &&
      valueNode &&
      (valueNode.type === 'arrow_function' || valueNode.type === 'function_expression')
    ) {
      return {
        symbol: nameNode.text,
        kind: 'function',
        nextClass: enclosingClass,
      };
    }
  }

  return null;
}

function collectAstSymbols(root: SyntaxNode): SymbolSpan[] {
  const spans: SymbolSpan[] = [];

  function walk(node: SyntaxNode, enclosingClass: string | null): void {
    const extracted = extractSymbolForNode(node, enclosingClass);
    const childClass = extracted?.nextClass ?? enclosingClass;

    if (extracted) {
      spans.push({
        symbol: extracted.symbol,
        kind: extracted.kind,
        startLine: node.startPosition.row + 1,
        endLine: Math.max(node.startPosition.row + 1, node.endPosition.row + 1),
      });
    }

    for (const child of node.namedChildren) {
      if (child) walk(child, childClass);
    }
  }

  walk(root, null);
  return spans;
}

function pickInnermostSymbols(spans: SymbolSpan[], hunk: DiffHunkRange): SymbolSpan[] {
  const overlapping = spans.filter(
    (s) => s.startLine <= hunk.endLine && s.endLine >= hunk.startLine,
  );
  if (overlapping.length <= 1) return overlapping;

  return overlapping.filter(
    (candidate) =>
      !overlapping.some(
        (other) =>
          other !== candidate &&
          other.startLine >= candidate.startLine &&
          other.endLine <= candidate.endLine &&
          (other.startLine > candidate.startLine || other.endLine < candidate.endLine),
      ),
  );
}

const HEURISTIC_DECL_RE =
  /^\s*(?:export\s+)?(?:pub(?:\([^)]*\))?\s+|public\s+|private\s+|protected\s+)?(?:async\s+)?(?:function|def|fn|func|class|struct|interface|type)\s+([A-Za-z_][A-Za-z0-9_]*)/;

function heuristicSymbolsForHunks(
  sourceText: string | null,
  hunks: DiffHunkRange[],
): DiffHunkSymbol[] {
  const results: DiffHunkSymbol[] = [];
  const lines = sourceText ? sourceText.split(/\r?\n/) : [];

  for (const hunk of hunks) {
    let symbol: string | null = null;
    let kind = 'symbol';

    if (hunk.headerContext) {
      const match = hunk.headerContext.match(HEURISTIC_DECL_RE);
      if (match?.[1]) {
        symbol = match[1];
      } else {
        const compact = hunk.headerContext.replace(/\s+/g, ' ').slice(0, 48);
        if (compact) symbol = compact;
      }
    }

    if (!symbol && lines.length > 0) {
      const searchStart = Math.max(0, hunk.startLine - 1);
      for (let i = searchStart; i >= Math.max(0, searchStart - 25); i--) {
        const match = lines[i]?.match(HEURISTIC_DECL_RE);
        if (match?.[1]) {
          symbol = match[1];
          break;
        }
      }
    }

    if (symbol) {
      results.push({
        symbol,
        kind,
        startLine: hunk.startLine,
        endLine: hunk.endLine,
        hunkStartLine: hunk.startLine,
        hunkEndLine: hunk.endLine,
        source: 'heuristic',
      });
    }
  }

  return deduplicateSymbols(results);
}

function deduplicateSymbols(symbols: DiffHunkSymbol[]): DiffHunkSymbol[] {
  const seen = new Set<string>();
  const deduped: DiffHunkSymbol[] = [];
  for (const sym of symbols) {
    const key = `${sym.symbol}:${sym.startLine}:${sym.endLine}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(sym);
  }
  return deduped;
}

/** Maps diff hunk line ranges in a file to enclosing AST symbols using web-tree-sitter (with heuristic fallback). */
export async function mapDiffHunksToSymbols(
  projectDir: string,
  relPath: string,
  rawDiff: string,
): Promise<DiffHunkSymbol[]> {
  const hunks = parseDiffHunkRanges(rawDiff);
  if (hunks.length === 0) return [];

  let sourceText: string | null = null;
  try {
    const safePath = resolveSafeProjectPath(projectDir, relPath);
    if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
      sourceText = fs.readFileSync(safePath, 'utf8');
    }
  } catch {
    sourceText = null;
  }

  const ext = path.extname(relPath).toLowerCase();
  const grammar = EXT_TO_GRAMMAR[ext];
  if (!grammar || sourceText === null) {
    return heuristicSymbolsForHunks(sourceText, hunks);
  }

  let parser: Parser | null = null;
  let tree: ReturnType<Parser['parse']> = null;
  try {
    const language = await loadGrammar(grammar);
    parser = new Parser();
    parser.setLanguage(language);
    tree = parser.parse(sourceText);
    if (!tree) {
      return heuristicSymbolsForHunks(sourceText, hunks);
    }

    const spans = collectAstSymbols(tree.rootNode);
    const mapped: DiffHunkSymbol[] = [];
    for (const hunk of hunks) {
      const matched = pickInnermostSymbols(spans, hunk);
      for (const span of matched) {
        mapped.push({
          symbol: span.symbol,
          kind: span.kind,
          startLine: span.startLine,
          endLine: span.endLine,
          hunkStartLine: hunk.startLine,
          hunkEndLine: hunk.endLine,
          source: 'tree-sitter',
        });
      }
    }

    return mapped.length > 0
      ? deduplicateSymbols(mapped)
      : heuristicSymbolsForHunks(sourceText, hunks);
  } catch {
    return heuristicSymbolsForHunks(sourceText, hunks);
  } finally {
    tree?.delete();
    parser?.delete();
  }
}
