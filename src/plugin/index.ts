import crypto from 'node:crypto';
import path from 'node:path';
import type {
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  DiagramType,
  WhiteboardReview,
} from '../shared/schema.ts';
import { listReviews, readReview, writeReview } from '../shared/storage.ts';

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
          'Create a new Whiteboard visual review for a Git branch or diff range in the current project.',
        options: { codemode: false },
        input: {
          type: 'object',
          properties: {
            baseRef: { type: 'string', description: 'Base git ref (e.g. main)' },
            headRef: { type: 'string', description: 'Head git ref (defaults to HEAD)' },
            summary: { type: 'string', description: 'High-level summary of the changes under review' },
            projectDir: { type: 'string', description: 'Optional absolute project directory override' },
          },
          required: ['baseRef', 'summary'],
          additionalProperties: false,
        },
        async execute(args, execCtx) {
          const baseRef = typeof args.baseRef === 'string' ? args.baseRef.trim() : '';
          const headRef =
            typeof args.headRef === 'string' && args.headRef.trim() ? args.headRef.trim() : 'HEAD';
          const summary = typeof args.summary === 'string' ? args.summary.trim() : '';

          if (!baseRef || !summary) {
            return jsonResult({ error: 'baseRef and summary are required non-empty strings.' });
          }

          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const now = new Date().toISOString();
          const reviewId = generateId('rev');

          const review: WhiteboardReview = {
            id: reviewId,
            projectDir,
            baseRef,
            headRef,
            createdAt: now,
            updatedAt: now,
            summary,
            diagrams: [],
            hunkOverrides: [],
            decisions: [],
          };

          writeReview(review);
          return jsonResult({ reviewId, projectDir, baseRef, headRef });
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
