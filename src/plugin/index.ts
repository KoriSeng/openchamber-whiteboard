import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import type {
  CalloutSeverity,
  CodeAnchor,
  DecisionEntry,
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  DiagramType,
  DiffLens,
  ReviewCallout,
  ReviewMode,
  SemanticHunkOverride,
  WhiteboardReview,
} from '../shared/schema.ts';
import { isValidReviewId, listReviews, readReview, writeReview } from '../shared/storage.ts';

interface ToolExecutionContext {
  directory?: string;
  worktree?: string;
}

interface ToolDefinition {
  name: string;
  description: string;
  options?: { codemode?: boolean };
  input: Record<string, unknown>;
  execute: (args: Record<string, unknown>, context?: ToolExecutionContext) => Promise<{ content: string }>;
}

interface PluginSetupContext {
  directory?: string;
  location?: { directory?: string };
  tool: {
    transform: (fn: (tools: { add: (tool: ToolDefinition) => void }) => void) => Promise<void>;
  };
}

const CODE_ANCHOR_SCHEMA = {
  type: 'object',
  properties: {
    filePath: { type: 'string', description: 'Project-relative file path' },
    startLine: { type: 'integer', minimum: 1, description: '1-based start line' },
    endLine: { type: 'integer', minimum: 1, description: 'Optional 1-based end line' },
    symbol: { type: 'string', description: 'Optional enclosing function or class name' },
  },
  required: ['filePath', 'startLine'],
  additionalProperties: false,
};

const NODE_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    label: { type: 'string' },
    kind: {
      type: 'string',
      enum: ['service', 'component', 'database', 'actor', 'function', 'entity'],
    },
    summary: { type: 'string', description: 'Concise explanation shown on hover or select' },
    anchor: CODE_ANCHOR_SCHEMA,
    changeStatus: {
      type: 'string',
      enum: ['added', 'modified', 'deleted', 'unchanged'],
    },
  },
  required: ['id', 'label', 'kind', 'summary'],
  additionalProperties: false,
};

const EDGE_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    source: { type: 'string' },
    target: { type: 'string' },
    label: { type: 'string' },
    order: { type: 'integer', minimum: 1 },
    anchor: CODE_ANCHOR_SCHEMA,
  },
  required: ['id', 'source', 'target'],
  additionalProperties: false,
};

function resolveProjectDir(
  inputDir: unknown,
  execCtx: ToolExecutionContext | undefined,
  setupCtx: PluginSetupContext,
): string {
  const candidate =
    (typeof inputDir === 'string' && inputDir.trim()) ||
    execCtx?.directory ||
    execCtx?.worktree ||
    setupCtx.directory ||
    setupCtx.location?.directory ||
    process.cwd();
  return path.resolve(candidate);
}

function generateId(prefix: string): string {
  const stamp = Date.now().toString(36);
  const rand = crypto.randomBytes(4).toString('hex');
  return `${prefix}_${stamp}_${rand}`;
}

function jsonResult(payload: unknown): { content: string } {
  return { content: JSON.stringify(payload) };
}

function normalizeRelPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

const GIT_REF_PATTERN = /^[a-zA-Z0-9._/\-~^]+$/;

function tryResolveGitSha(projectDir: string, ref: string): string | undefined {
  if (!ref || ref.length > 200 || ref.startsWith('-') || ref.includes('..') || !GIT_REF_PATTERN.test(ref)) {
    return undefined;
  }
  try {
    const out = execFileSync('git', ['rev-parse', '--verify', `${ref}^{commit}`], {
      cwd: projectDir,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    });
    const sha = out.toString('utf8').trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

const HUNK_OVERRIDE_SCHEMA = {
  type: 'object',
  properties: {
    filePath: { type: 'string', description: 'Project-relative file path' },
    symbol: { type: 'string', description: 'Enclosing function, method, or class name' },
    pseudocode: { type: 'string', description: 'Concise readable gist of the function changes' },
    importance: { type: 'string', enum: ['high', 'medium', 'low'] },
    collapsedByDefault: { type: 'boolean' },
  },
  required: ['filePath', 'symbol', 'pseudocode', 'importance'],
  additionalProperties: false,
};

function validateDiagramGraph(nodes: DiagramNode[], edges: DiagramEdge[]): string | null {
  const nodeIds = new Set<string>();
  for (const node of nodes) {
    if (!node || typeof node.id !== 'string' || !node.id.trim()) {
      return 'Every node must have a non-empty string id.';
    }
    if (nodeIds.has(node.id)) {
      return `Duplicate node id "${node.id}".`;
    }
    nodeIds.add(node.id);
  }
  for (const edge of edges) {
    if (!edge || typeof edge.id !== 'string' || !edge.id.trim()) {
      return 'Every edge must have a non-empty string id.';
    }
    if (!nodeIds.has(edge.source)) {
      return `Edge "${edge.id}" references missing source node "${edge.source}".`;
    }
    if (!nodeIds.has(edge.target)) {
      return `Edge "${edge.id}" references missing target node "${edge.target}".`;
    }
  }
  return null;
}

const whiteboardPlugin = {
  id: 'openchamber-whiteboard',
  async setup(ctx: PluginSetupContext): Promise<void> {
    await ctx.tool.transform((tools) => {
      tools.add({
        name: 'whiteboard_create_review',
        description:
          'Create a new Whiteboard visual review (branch diff or codebase data-flow explanation) in the current project.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            mode: {
              type: 'string',
              enum: ['diff', 'explain'],
              description:
                'Use "explain" for codebase/data-flow exploration without a git diff, or "diff" for branch review.',
            },
            baseRef: { type: 'string', description: 'Base git ref (e.g. main). Required for diff mode.' },
            headRef: { type: 'string', description: 'Head git ref (defaults to HEAD)' },
            summary: { type: 'string', description: 'High-level summary of the changes or data flow' },
            parentReviewId: {
              type: 'string',
              description: 'Optional parent review ID when creating a stacked child review',
            },
            stackOrder: {
              type: 'integer',
              minimum: 0,
              description: 'Optional position inside a parent review stack',
            },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['summary'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const baseRef = typeof args.baseRef === 'string' ? args.baseRef.trim() : '';
          const headRef =
            typeof args.headRef === 'string' && args.headRef.trim() ? args.headRef.trim() : 'HEAD';
          const summary = typeof args.summary === 'string' ? args.summary.trim() : '';
          const parentReviewId =
            typeof args.parentReviewId === 'string' && args.parentReviewId.trim()
              ? args.parentReviewId.trim()
              : undefined;
          const stackOrder =
            typeof args.stackOrder === 'number' && Number.isInteger(args.stackOrder) && args.stackOrder >= 0
              ? args.stackOrder
              : undefined;
          const rawMode = args.mode;
          const mode: ReviewMode =
            rawMode === 'explain' || rawMode === 'diff'
              ? rawMode
              : baseRef
                ? 'diff'
                : 'explain';

          if (!summary) {
            return jsonResult({ error: 'summary is a required non-empty string.' });
          }
          if (parentReviewId && !isValidReviewId(parentReviewId)) {
            return jsonResult({ error: `Invalid parentReviewId "${parentReviewId}".` });
          }
          if (mode === 'diff' && !baseRef) {
            return jsonResult({
              error:
                'baseRef is required when mode is "diff". Pass mode: "explain" for a data-flow explanation without a git diff.',
            });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const now = new Date().toISOString();
          const reviewId = generateId('rev');
          const headSha = mode === 'diff' ? tryResolveGitSha(projectDir, headRef) : undefined;

          const review: WhiteboardReview = {
            id: reviewId,
            projectDir,
            mode,
            baseRef,
            headRef,
            ...(headSha ? { headSha } : {}),
            ...(parentReviewId ? { parentReviewId } : {}),
            ...(stackOrder !== undefined ? { stackOrder } : {}),
            createdAt: now,
            updatedAt: now,
            summary,
            diagrams: [],
            hunkOverrides: [],
            decisions: [],
          };

          writeReview(review);
          return jsonResult({
            reviewId,
            mode,
            projectDir,
            baseRef,
            headRef,
            ...(headSha ? { headSha } : {}),
            ...(parentReviewId ? { parentReviewId } : {}),
            ...(stackOrder !== undefined ? { stackOrder } : {}),
          });
        },
      });

      tools.add({
        name: 'whiteboard_add_diagram',
        description:
          'Add an architecture, sequence, or ER diagram with code-anchored nodes and edges to an existing Whiteboard review.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            reviewId: { type: 'string', description: 'Review ID returned by whiteboard_create_review' },
            title: { type: 'string', description: 'Short diagram title' },
            type: { type: 'string', enum: ['architecture', 'sequence', 'er'] },
            nodes: { type: 'array', items: NODE_SCHEMA },
            edges: { type: 'array', items: EDGE_SCHEMA },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['reviewId', 'title', 'type', 'nodes', 'edges'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === 'string' ? args.reviewId.trim() : '';
          const title = typeof args.title === 'string' ? args.title.trim() : '';
          const type = args.type as DiagramType;
          const nodes = Array.isArray(args.nodes) ? (args.nodes as DiagramNode[]) : [];
          const edges = Array.isArray(args.edges) ? (args.edges as DiagramEdge[]) : [];

          if (!reviewId || !title) {
            return jsonResult({ error: 'reviewId and title are required.' });
          }
          if (!['architecture', 'sequence', 'er'].includes(type)) {
            return jsonResult({ error: `Invalid diagram type "${String(type)}".` });
          }

          const validationError = validateDiagramGraph(nodes, edges);
          if (validationError) {
            return jsonResult({ error: validationError });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }

          const diagramId = generateId('diag');
          const diagram: DiagramSpec = {
            id: diagramId,
            title,
            type,
            nodes,
            edges,
          };

          review.diagrams.push(diagram);
          review.updatedAt = new Date().toISOString();
          writeReview(review);

          return jsonResult({
            reviewId,
            diagramId,
            title,
            type,
            nodeCount: nodes.length,
            edgeCount: edges.length,
          });
        },
      });

      tools.add({
        name: 'whiteboard_annotate_diff',
        description:
          'Attach or update readable pseudocode summaries for modified symbols in an existing Whiteboard review.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            reviewId: { type: 'string', description: 'Review ID returned by whiteboard_create_review' },
            overrides: { type: 'array', items: HUNK_OVERRIDE_SCHEMA },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['reviewId', 'overrides'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === 'string' ? args.reviewId.trim() : '';
          const overrides = Array.isArray(args.overrides)
            ? (args.overrides as SemanticHunkOverride[])
            : [];

          if (!reviewId) {
            return jsonResult({ error: 'reviewId is required.' });
          }
          if (overrides.length === 0) {
            return jsonResult({ error: 'overrides must contain at least one entry.' });
          }

          const normalizedOverrides: SemanticHunkOverride[] = [];
          for (const entry of overrides) {
            const filePath = typeof entry?.filePath === 'string' ? normalizeRelPath(entry.filePath) : '';
            const symbol = typeof entry?.symbol === 'string' ? entry.symbol.trim() : '';
            const pseudocode = typeof entry?.pseudocode === 'string' ? entry.pseudocode.trim() : '';
            const importance = entry?.importance;

            if (!filePath || !symbol || !pseudocode) {
              return jsonResult({
                error: 'Every override requires non-empty filePath, symbol, and pseudocode.',
              });
            }
            if (!['high', 'medium', 'low'].includes(importance)) {
              return jsonResult({ error: `Invalid importance "${String(importance)}".` });
            }

            normalizedOverrides.push({
              filePath,
              symbol,
              pseudocode,
              importance,
              ...(typeof entry.collapsedByDefault === 'boolean'
                ? { collapsedByDefault: entry.collapsedByDefault }
                : {}),
            });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }

          let updated = 0;
          for (const next of normalizedOverrides) {
            const idx = review.hunkOverrides.findIndex(
              (existing) =>
                normalizeRelPath(existing.filePath) === next.filePath &&
                existing.symbol === next.symbol,
            );
            if (idx >= 0) {
              review.hunkOverrides[idx] = next;
            } else {
              review.hunkOverrides.push(next);
            }
            updated += 1;
          }

          review.updatedAt = new Date().toISOString();
          writeReview(review);

          return jsonResult({
            reviewId,
            updated,
            totalOverrides: review.hunkOverrides.length,
          });
        },
      });

      tools.add({
        name: 'whiteboard_add_decision',
        description:
          'Log an architectural or implementation decision (agent-autonomous or user-directed) with code anchors.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            reviewId: { type: 'string', description: 'Review ID returned by whiteboard_create_review' },
            title: { type: 'string', description: 'Short decision title' },
            rationale: { type: 'string', description: 'Why this choice was made' },
            alternativesConsidered: {
              type: 'array',
              items: { type: 'string' },
              description: 'Optional rejected alternatives',
            },
            autonomy: {
              type: 'string',
              enum: ['agent-autonomous', 'user-directed'],
            },
            anchors: { type: 'array', items: CODE_ANCHOR_SCHEMA },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['reviewId', 'title', 'rationale', 'autonomy', 'anchors'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === 'string' ? args.reviewId.trim() : '';
          const title = typeof args.title === 'string' ? args.title.trim() : '';
          const rationale = typeof args.rationale === 'string' ? args.rationale.trim() : '';
          const autonomy = args.autonomy as DecisionEntry['autonomy'];
          const rawAnchors = Array.isArray(args.anchors) ? (args.anchors as CodeAnchor[]) : [];
          const alternatives = Array.isArray(args.alternativesConsidered)
            ? args.alternativesConsidered
                .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                .map((item) => item.trim())
            : undefined;

          if (!reviewId || !title || !rationale) {
            return jsonResult({ error: 'reviewId, title, and rationale are required.' });
          }
          if (!['agent-autonomous', 'user-directed'].includes(autonomy)) {
            return jsonResult({ error: `Invalid autonomy "${String(autonomy)}".` });
          }

          const anchors: CodeAnchor[] = [];
          for (const anchor of rawAnchors) {
            const filePath = typeof anchor?.filePath === 'string' ? normalizeRelPath(anchor.filePath) : '';
            const startLine = Number(anchor?.startLine);
            if (!filePath || !Number.isInteger(startLine) || startLine < 1) {
              return jsonResult({
                error: 'Every anchor requires filePath and a positive integer startLine.',
              });
            }
            anchors.push({
              filePath,
              startLine,
              ...(Number.isInteger(anchor.endLine) && (anchor.endLine as number) >= startLine
                ? { endLine: anchor.endLine }
                : {}),
              ...(typeof anchor.symbol === 'string' && anchor.symbol.trim()
                ? { symbol: anchor.symbol.trim() }
                : {}),
            });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }

          const decisionId = generateId('dec');
          const entry: DecisionEntry = {
            id: decisionId,
            title,
            rationale,
            ...(alternatives && alternatives.length > 0 ? { alternativesConsidered: alternatives } : {}),
            autonomy,
            anchors,
          };

          review.decisions.push(entry);
          review.updatedAt = new Date().toISOString();
          writeReview(review);

          return jsonResult({
            reviewId,
            decisionId,
            totalDecisions: review.decisions.length,
          });
        },
      });

      tools.add({
        name: 'whiteboard_set_lenses',
        description:
          'Group changed files into logical review chapters (Diff Lenses) so reviewers can walk large diffs topic by topic.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            reviewId: { type: 'string', description: 'Review ID returned by whiteboard_create_review' },
            lenses: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  filePaths: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'filePaths'],
                additionalProperties: false,
              },
            },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['reviewId', 'lenses'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === 'string' ? args.reviewId.trim() : '';
          const rawLenses = Array.isArray(args.lenses) ? args.lenses : [];
          if (!reviewId) {
            return jsonResult({ error: 'reviewId is required.' });
          }

          const lenses: DiffLens[] = [];
          for (let i = 0; i < rawLenses.length; i++) {
            const raw = rawLenses[i] as Record<string, unknown>;
            const title = typeof raw?.title === 'string' ? raw.title.trim() : '';
            const description = typeof raw?.description === 'string' ? raw.description.trim() : undefined;
            const rawPaths = Array.isArray(raw?.filePaths) ? raw.filePaths : [];
            const filePaths = rawPaths
              .filter((p): p is string => typeof p === 'string')
              .map((p) => normalizeRelPath(p))
              .filter(Boolean);

            if (!title || filePaths.length === 0) {
              return jsonResult({ error: 'Every lens requires a non-empty title and at least one filePath.' });
            }

            const id =
              typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim() : `lens_${i + 1}`;
            lenses.push({
              id,
              title,
              ...(description ? { description } : {}),
              filePaths,
            });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }

          review.lenses = lenses;
          review.updatedAt = new Date().toISOString();
          writeReview(review);

          return jsonResult({
            reviewId,
            lensCount: lenses.length,
          });
        },
      });

      tools.add({
        name: 'whiteboard_add_callout',
        description:
          'Add a severity-coded risk, breaking-change, security, or invariant callout anchored to code.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            reviewId: { type: 'string', description: 'Review ID returned by whiteboard_create_review' },
            severity: { type: 'string', enum: ['info', 'warning', 'breaking', 'security'] },
            title: { type: 'string', description: 'Short callout headline' },
            body: { type: 'string', description: 'Explanation of the risk, invariant, or breaking behavior' },
            anchor: CODE_ANCHOR_SCHEMA,
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['reviewId', 'severity', 'title', 'body'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === 'string' ? args.reviewId.trim() : '';
          const severity = args.severity as CalloutSeverity;
          const title = typeof args.title === 'string' ? args.title.trim() : '';
          const body = typeof args.body === 'string' ? args.body.trim() : '';

          if (!reviewId || !title || !body) {
            return jsonResult({ error: 'reviewId, title, and body are required.' });
          }
          if (!['info', 'warning', 'breaking', 'security'].includes(severity)) {
            return jsonResult({ error: `Invalid callout severity "${String(severity)}".` });
          }

          let anchor: CodeAnchor | undefined;
          if (args.anchor && typeof args.anchor === 'object') {
            const rawAnchor = args.anchor as Record<string, unknown>;
            const filePath =
              typeof rawAnchor.filePath === 'string' ? normalizeRelPath(rawAnchor.filePath) : '';
            const startLine = Number(rawAnchor.startLine);
            if (!filePath || !Number.isInteger(startLine) || startLine < 1) {
              return jsonResult({
                error: 'When provided, anchor requires filePath and a positive integer startLine.',
              });
            }
            anchor = {
              filePath,
              startLine,
              ...(Number.isInteger(rawAnchor.endLine) && (rawAnchor.endLine as number) >= startLine
                ? { endLine: rawAnchor.endLine as number }
                : {}),
              ...(typeof rawAnchor.symbol === 'string' && rawAnchor.symbol.trim()
                ? { symbol: rawAnchor.symbol.trim() }
                : {}),
            };
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }

          const calloutId = generateId('cal');
          const entry: ReviewCallout = {
            id: calloutId,
            severity,
            title,
            body,
            ...(anchor ? { anchor } : {}),
          };

          if (!Array.isArray(review.callouts)) {
            review.callouts = [];
          }
          review.callouts.push(entry);
          review.updatedAt = new Date().toISOString();
          writeReview(review);

          return jsonResult({
            reviewId,
            calloutId,
            totalCallouts: review.callouts.length,
          });
        },
      });

      tools.add({
        name: 'whiteboard_list_reviews',
        description: 'List Whiteboard reviews saved for the current project directory.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const reviews = listReviews(projectDir);
          return jsonResult({ projectDir, reviews });
        },
      });
    });
  },
};

export default whiteboardPlugin;
