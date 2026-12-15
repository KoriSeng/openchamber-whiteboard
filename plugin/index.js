// src/plugin/index.ts
import crypto2 from "node:crypto";
import path2 from "node:path";

// src/shared/storage.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var REVIEW_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
function getStoreRoot() {
  const override = process.env.OPENCHAMBER_WHITEBOARD_DIR?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(os.homedir(), ".config", "openchamber", "whiteboard");
}
function projectHash(projectDir) {
  return crypto.createHash("sha256").update(path.resolve(projectDir)).digest("hex").slice(0, 16);
}
function getProjectStoreDir(projectDir) {
  return path.join(getStoreRoot(), projectHash(projectDir));
}
function isValidReviewId(id) {
  return REVIEW_ID_PATTERN.test(id);
}
function getReviewFilePath(projectDir, reviewId) {
  if (!isValidReviewId(reviewId)) {
    throw new Error(`Invalid reviewId "${reviewId}". Expected 1-80 chars of [a-zA-Z0-9_-].`);
  }
  return path.join(getProjectStoreDir(projectDir), `${reviewId}.json`);
}
function writeReview(review) {
  const targetPath = getReviewFilePath(review.projectDir, review.id);
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(review, null, 2)}
`, "utf8");
  fs.renameSync(tempPath, targetPath);
}
function readReview(projectDir, reviewId) {
  const targetPath = getReviewFilePath(projectDir, reviewId);
  try {
    const raw = fs.readFileSync(targetPath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
function toReviewSummary(review) {
  return {
    id: review.id,
    projectDir: review.projectDir,
    baseRef: review.baseRef,
    headRef: review.headRef,
    summary: review.summary,
    diagramCount: Array.isArray(review.diagrams) ? review.diagrams.length : 0,
    decisionCount: Array.isArray(review.decisions) ? review.decisions.length : 0,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt
  };
}
function listReviews(projectDir) {
  const dir = getProjectStoreDir(projectDir);
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT") {
      return [];
    }
    throw error;
  }
  const summaries = [];
  for (const name of entries) {
    if (!name.endsWith(".json")) continue;
    const reviewId = name.slice(0, -5);
    if (!isValidReviewId(reviewId)) continue;
    const fullPath = path.join(dir, name);
    try {
      const raw = fs.readFileSync(fullPath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.id === "string") {
        summaries.push(toReviewSummary(parsed));
      }
    } catch {
    }
  }
  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}

// src/plugin/index.ts
var CODE_ANCHOR_SCHEMA = {
  type: "object",
  properties: {
    filePath: { type: "string", description: "Project-relative file path" },
    startLine: { type: "integer", minimum: 1, description: "1-based start line" },
    endLine: { type: "integer", minimum: 1, description: "Optional 1-based end line" },
    symbol: { type: "string", description: "Optional enclosing function or class name" }
  },
  required: ["filePath", "startLine"],
  additionalProperties: false
};
var NODE_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    label: { type: "string" },
    kind: {
      type: "string",
      enum: ["service", "component", "database", "actor", "function", "entity"]
    },
    summary: { type: "string", description: "Concise explanation shown on hover or select" },
    anchor: CODE_ANCHOR_SCHEMA,
    changeStatus: {
      type: "string",
      enum: ["added", "modified", "deleted", "unchanged"]
    }
  },
  required: ["id", "label", "kind", "summary"],
  additionalProperties: false
};
var EDGE_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    source: { type: "string" },
    target: { type: "string" },
    label: { type: "string" },
    order: { type: "integer", minimum: 1 },
    anchor: CODE_ANCHOR_SCHEMA
  },
  required: ["id", "source", "target"],
  additionalProperties: false
};
function resolveProjectDir(inputDir, execCtx, setupCtx) {
  const candidate = typeof inputDir === "string" && inputDir.trim() || execCtx?.directory || execCtx?.worktree || setupCtx.directory || setupCtx.location?.directory || process.cwd();
  return path2.resolve(candidate);
}
function generateId(prefix) {
  const stamp = Date.now().toString(36);
  const rand = crypto2.randomBytes(4).toString("hex");
  return `${prefix}_${stamp}_${rand}`;
}
function jsonResult(payload) {
  return { content: JSON.stringify(payload) };
}
function validateDiagramGraph(nodes, edges) {
  const nodeIds = /* @__PURE__ */ new Set();
  for (const node of nodes) {
    if (!node || typeof node.id !== "string" || !node.id.trim()) {
      return "Every node must have a non-empty string id.";
    }
    if (nodeIds.has(node.id)) {
      return `Duplicate node id "${node.id}".`;
    }
    nodeIds.add(node.id);
  }
  for (const edge of edges) {
    if (!edge || typeof edge.id !== "string" || !edge.id.trim()) {
      return "Every edge must have a non-empty string id.";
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
var whiteboardPlugin = {
  id: "openchamber-whiteboard",
  async setup(ctx) {
    await ctx.tool.transform((tools) => {
      tools.add({
        name: "whiteboard_create_review",
        description: "Create a new Whiteboard visual review for a Git branch or diff range in the current project.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            baseRef: { type: "string", description: "Base git ref (e.g. main)" },
            headRef: { type: "string", description: "Head git ref (defaults to HEAD)" },
            summary: { type: "string", description: "High-level summary of the changes under review" },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["baseRef", "summary"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const baseRef = typeof args.baseRef === "string" ? args.baseRef.trim() : "";
          const headRef = typeof args.headRef === "string" && args.headRef.trim() ? args.headRef.trim() : "HEAD";
          const summary = typeof args.summary === "string" ? args.summary.trim() : "";
          if (!baseRef || !summary) {
            return jsonResult({ error: "baseRef and summary are required non-empty strings." });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const reviewId = generateId("rev");
          const review = {
            id: reviewId,
            projectDir,
            baseRef,
            headRef,
            createdAt: now,
            updatedAt: now,
            summary,
            diagrams: [],
            hunkOverrides: [],
            decisions: []
          };
          writeReview(review);
          return jsonResult({ reviewId, projectDir, baseRef, headRef });
        }
      });
      tools.add({
        name: "whiteboard_add_diagram",
        description: "Add an architecture, sequence, or ER diagram with code-anchored nodes and edges to an existing Whiteboard review.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Review ID returned by whiteboard_create_review" },
            title: { type: "string", description: "Short diagram title" },
            type: { type: "string", enum: ["architecture", "sequence", "er"] },
            nodes: { type: "array", items: NODE_SCHEMA },
            edges: { type: "array", items: EDGE_SCHEMA },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId", "title", "type", "nodes", "edges"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          const title = typeof args.title === "string" ? args.title.trim() : "";
          const type = args.type;
          const nodes = Array.isArray(args.nodes) ? args.nodes : [];
          const edges = Array.isArray(args.edges) ? args.edges : [];
          if (!reviewId || !title) {
            return jsonResult({ error: "reviewId and title are required." });
          }
          if (!["architecture", "sequence", "er"].includes(type)) {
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
          const diagramId = generateId("diag");
          const diagram = {
            id: diagramId,
            title,
            type,
            nodes,
            edges
          };
          review.diagrams.push(diagram);
          review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeReview(review);
          return jsonResult({
            reviewId,
            diagramId,
            title,
            type,
            nodeCount: nodes.length,
            edgeCount: edges.length
          });
        }
      });
      tools.add({
        name: "whiteboard_list_reviews",
        description: "List Whiteboard reviews saved for the current project directory.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const reviews = listReviews(projectDir);
          return jsonResult({ projectDir, reviews });
        }
      });
    });
  }
};
var index_default = whiteboardPlugin;
export {
  index_default as default
};
