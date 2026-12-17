// src/plugin/index.ts
import { execFileSync } from "node:child_process";
import crypto2 from "node:crypto";
import fs3 from "node:fs";
import path3 from "node:path";

// src/shared/coverage.ts
function normalizeRelPath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "").trim();
}
function collectAnchoredFilePaths(review) {
  const anchored = /* @__PURE__ */ new Set();
  const addPath = (raw) => {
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
function findUnexplainedLogicFiles(review, files) {
  const hasClaims = (review.diagrams?.length ?? 0) > 0 || (review.decisions?.length ?? 0) > 0;
  if (!hasClaims) return [];
  const anchored = collectAnchoredFilePaths(review);
  return files.filter((file) => file.category === "logic" && !anchored.has(normalizeRelPath(file.filePath))).map((file) => normalizeRelPath(file.filePath));
}
function matchSegmentWildcard(segment, pattern) {
  if (pattern === "*") return true;
  if (!pattern.includes("*")) return segment === pattern;
  const parts = pattern.split("*");
  let cursor = 0;
  if (parts[0] && !segment.startsWith(parts[0])) return false;
  cursor = parts[0]?.length ?? 0;
  for (let i = 1; i < parts.length - 1; i++) {
    const part = parts[i] ?? "";
    if (!part) continue;
    const idx = segment.indexOf(part, cursor);
    if (idx === -1) return false;
    cursor = idx + part.length;
  }
  const tail = parts[parts.length - 1] ?? "";
  if (tail) {
    return segment.length - tail.length >= cursor && segment.endsWith(tail);
  }
  return true;
}
function matchesLensPath(filePath, pattern) {
  const normFile = normalizeRelPath(filePath);
  const normPattern = normalizeRelPath(pattern);
  if (!normFile || !normPattern) return false;
  if (normPattern.endsWith("/")) {
    return normFile.startsWith(normPattern);
  }
  if (!normPattern.includes("*")) {
    return normFile === normPattern || normFile.startsWith(`${normPattern}/`);
  }
  const fileSegs = normFile.split("/");
  const patSegs = normPattern.split("/");
  const dp = new Array(fileSegs.length + 1).fill(false);
  dp[0] = true;
  for (const pat of patSegs) {
    const next = new Array(fileSegs.length + 1).fill(false);
    if (pat === "**") {
      let seen = false;
      for (let i = 0; i <= fileSegs.length; i++) {
        seen = seen || Boolean(dp[i]);
        next[i] = seen;
      }
    } else {
      for (let i = 1; i <= fileSegs.length; i++) {
        if (dp[i - 1] && matchSegmentWildcard(fileSegs[i - 1] ?? "", pat)) {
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

// src/service/git.ts
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var GIT_REF_PATTERN = /^[a-zA-Z0-9._/\-~^]+$/;
var BadRequestError = class extends Error {
  status = 400;
};
var PathTraversalError = class extends Error {
  status = 403;
};
var NotFoundError = class extends Error {
  status = 404;
};
function isValidGitRef(ref) {
  if (!ref || ref.length > 200) return false;
  if (ref.startsWith("-")) return false;
  if (ref.includes("..")) return false;
  if (ref.endsWith("/") || ref.endsWith(".lock")) return false;
  return GIT_REF_PATTERN.test(ref);
}
function resolveSafeProjectPath(projectDir, relPath) {
  if (!relPath || relPath.includes("\0") || path.isAbsolute(relPath)) {
    throw new PathTraversalError("Invalid relative file path.");
  }
  const root = path.resolve(projectDir);
  const resolved = path.resolve(root, relPath);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!resolved.startsWith(rootPrefix)) {
    throw new PathTraversalError("Path escapes project directory.");
  }
  try {
    const realRoot = fs.realpathSync(root);
    const realTarget = fs.realpathSync(resolved);
    const realPrefix = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
    if (!realTarget.startsWith(realPrefix)) {
      throw new PathTraversalError("Symlink target escapes project directory.");
    }
  } catch (err) {
    if (err?.code !== "ENOENT") {
      throw err;
    }
  }
  return resolved;
}
async function execGit(projectDir, args) {
  const { stdout } = await execFileAsync("git", args, {
    cwd: path.resolve(projectDir),
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: "0"
    }
  });
  return stdout;
}
function mapGitStatus(code) {
  if (code.startsWith("A")) return "added";
  if (code.startsWith("D")) return "deleted";
  if (code.startsWith("R")) return "renamed";
  return "modified";
}
function parseNameStatusZ(output) {
  const statuses = /* @__PURE__ */ new Map();
  const tokens = output.split("\0");
  let i = 0;
  while (i < tokens.length) {
    const code = tokens[i++];
    if (!code) continue;
    if (code.startsWith("R") || code.startsWith("C")) {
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
function parseNumstatZ(output) {
  const results = [];
  const tokens = output.split("\0");
  let i = 0;
  while (i < tokens.length) {
    const record = tokens[i++];
    if (!record) continue;
    const [addRaw, delRaw, pathRest] = record.split("	");
    const additions = addRaw === "-" ? 0 : Number.parseInt(addRaw ?? "0", 10) || 0;
    const deletions = delRaw === "-" ? 0 : Number.parseInt(delRaw ?? "0", 10) || 0;
    if (pathRest === "") {
      const _oldPath = tokens[i++];
      const newPath = tokens[i++];
      if (newPath) {
        results.push({ filePath: newPath, additions, deletions });
      }
    } else if (pathRest !== void 0) {
      results.push({ filePath: pathRest, additions, deletions });
    }
  }
  return results;
}
function splitRawDiffByFile(rawOutput) {
  const diffs = /* @__PURE__ */ new Map();
  if (!rawOutput.trim()) return diffs;
  const chunks = rawOutput.split(/^diff --git /m);
  for (const chunk of chunks) {
    if (!chunk.trim()) continue;
    const fullChunk = `diff --git ${chunk}`;
    const lines = fullChunk.split("\n");
    let targetPath = null;
    for (const line of lines.slice(0, 12)) {
      if (line.startsWith("+++ b/")) {
        targetPath = line.slice(6).trim();
        break;
      }
      if (line.startsWith("rename to ")) {
        targetPath = line.slice(10).trim();
      }
    }
    if (!targetPath) {
      for (const line of lines.slice(0, 12)) {
        if (line.startsWith("--- a/")) {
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
async function getReviewDiff(projectDir, baseRef, headRef, fileFilter) {
  if (!isValidGitRef(baseRef)) {
    throw new BadRequestError(`Invalid baseRef "${baseRef}".`);
  }
  if (!isValidGitRef(headRef)) {
    throw new BadRequestError(`Invalid headRef "${headRef}".`);
  }
  let normalizedFilter;
  if (fileFilter && fileFilter.trim()) {
    resolveSafeProjectPath(projectDir, fileFilter.trim());
    normalizedFilter = fileFilter.trim().replace(/\\/g, "/");
  }
  const range = `${baseRef}...${headRef}`;
  const pathArgs = normalizedFilter ? ["--", normalizedFilter] : [];
  const [nameStatusOut, numstatOut, rawDiffOut] = await Promise.all([
    execGit(projectDir, ["diff", "--name-status", "-z", range, ...pathArgs]),
    execGit(projectDir, ["diff", "--numstat", "-z", range, ...pathArgs]),
    execGit(projectDir, ["diff", "--no-color", range, ...pathArgs])
  ]);
  const statuses = parseNameStatusZ(nameStatusOut);
  const stats = parseNumstatZ(numstatOut);
  const rawDiffs = splitRawDiffByFile(rawDiffOut);
  const files = [];
  const seen = /* @__PURE__ */ new Set();
  for (const stat of stats) {
    seen.add(stat.filePath);
    files.push({
      filePath: stat.filePath,
      status: statuses.get(stat.filePath) ?? "modified",
      additions: stat.additions,
      deletions: stat.deletions,
      rawDiff: rawDiffs.get(stat.filePath) ?? ""
    });
  }
  for (const [filePath, status] of statuses) {
    if (seen.has(filePath)) continue;
    files.push({
      filePath,
      status,
      additions: 0,
      deletions: 0,
      rawDiff: rawDiffs.get(filePath) ?? ""
    });
  }
  return files;
}
function readSafeProjectFile(projectDir, relPath) {
  const safePath = resolveSafeProjectPath(projectDir, relPath);
  let fd;
  try {
    fd = fs.openSync(safePath, "r");
  } catch (err) {
    const code = err?.code;
    if (code === "ENOENT") {
      throw new NotFoundError(`File not found: ${relPath}`);
    }
    if (code === "EISDIR") {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`);
    }
    throw err;
  }
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`);
    }
    return fs.readFileSync(fd, "utf8");
  } finally {
    fs.closeSync(fd);
  }
}

// src/service/classifier.ts
var GENERATED_BASENAMES = /* @__PURE__ */ new Set([
  "package-lock.json",
  "bun.lockb",
  "bun.lock",
  "yarn.lock",
  "pnpm-lock.yaml",
  "composer.lock",
  "cargo.lock",
  "poetry.lock"
]);
function parseGitAttributesContent(content) {
  const rules = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s+/);
    const pattern = parts[0];
    if (!pattern || parts.length < 2) continue;
    let generated;
    let vendored;
    for (const token of parts.slice(1)) {
      if (token === "linguist-generated" || token === "linguist-generated=true") {
        generated = true;
      } else if (token === "-linguist-generated" || token === "linguist-generated=false") {
        generated = false;
      } else if (token === "linguist-vendored" || token === "linguist-vendored=true") {
        vendored = true;
      } else if (token === "-linguist-vendored" || token === "linguist-vendored=false") {
        vendored = false;
      }
    }
    if (generated !== void 0 || vendored !== void 0) {
      rules.push({ pattern, generated, vendored });
    }
  }
  return rules;
}
function loadGitAttributeOverrides(projectDir) {
  try {
    const content = readSafeProjectFile(projectDir, ".gitattributes");
    return parseGitAttributesContent(content);
  } catch {
    return [];
  }
}
function matchesGitAttributePattern(normPath, pattern) {
  const cleanPattern = pattern.replace(/^\//, "");
  if (!cleanPattern) return false;
  if (cleanPattern.includes("/")) {
    return matchesLensPath(normPath, cleanPattern);
  }
  const baseName = normPath.slice(normPath.lastIndexOf("/") + 1);
  return matchesLensPath(baseName, cleanPattern) || matchesLensPath(normPath, `**/${cleanPattern}`);
}
function classifyFilePath(filePath, gitAttributes = []) {
  const normalized = normalizeRelPath(filePath);
  const lower = normalized.toLowerCase();
  const baseName = lower.slice(lower.lastIndexOf("/") + 1);
  let category = "logic";
  if (GENERATED_BASENAMES.has(baseName) || baseName.endsWith(".min.js") || baseName.endsWith(".min.css") || baseName.endsWith(".map") || baseName.includes(".generated.") || /(^|\/)(dist|build|coverage|\.next|out)\//.test(lower)) {
    category = "generated";
  } else if (/\.(test|spec)\.[^./]+$/.test(baseName) || /(^|\/)(__tests__|tests?)\//.test(lower)) {
    category = "test";
  } else if (baseName.endsWith(".md") || baseName.endsWith(".mdx") || /(^|\/)docs?\//.test(lower) || /(^|\/)license(\.[^/]+)?$/.test(lower)) {
    category = "docs";
  } else if (/\.(json|ya?ml|toml|ini)$/.test(baseName) || /^\.(eslintrc|prettierrc|editorconfig)/.test(baseName) || /\.config\.[^./]+$/.test(baseName)) {
    category = "config";
  }
  for (const rule of gitAttributes) {
    if (!matchesGitAttributePattern(normalized, rule.pattern)) continue;
    if (rule.generated === true || rule.vendored === true) {
      category = "generated";
    } else if ((rule.generated === false || rule.vendored === false) && category === "generated") {
      category = "logic";
    }
  }
  return {
    category,
    collapsedByDefault: category !== "logic"
  };
}
function buildClassifiedDiffs(parsedFiles, overrides = [], gitAttributes = []) {
  const overridesByFile = /* @__PURE__ */ new Map();
  for (const override of overrides) {
    const key = normalizeRelPath(override.filePath);
    const list = overridesByFile.get(key) ?? [];
    list.push(override);
    overridesByFile.set(key, list);
  }
  const classified = parsedFiles.map((file) => {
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
      overrides: overridesByFile.get(normalizedPath) ?? []
    };
  });
  classified.sort((a, b) => {
    const aLogic = a.category === "logic" ? 0 : 1;
    const bLogic = b.category === "logic" ? 0 : 1;
    if (aLogic !== bLogic) return aLogic - bLogic;
    return a.filePath.localeCompare(b.filePath);
  });
  return classified;
}

// src/shared/exporter.ts
function sanitizeMermaidId(raw, index, idMap) {
  const existing = idMap.get(raw);
  if (existing) return existing;
  const cleaned = raw.replace(/[^A-Za-z0-9_]/g, "_").replace(/^_+/, "");
  let candidate = cleaned ? `n_${cleaned}` : `n_${index}`;
  const used = new Set(idMap.values());
  if (used.has(candidate)) {
    candidate = `${candidate}_${index}`;
  }
  idMap.set(raw, candidate);
  return candidate;
}
function escapeMermaidText(text) {
  return text.replace(/"/g, "'").replace(/\r?\n/g, " ").replace(/[<>]/g, "").trim();
}
function escapeMermaidParticipant(text) {
  return escapeMermaidText(text).replace(/[;:]/g, " ");
}
function formatAnchor(anchor) {
  if (!anchor) return "";
  const range = anchor.endLine && anchor.endLine > anchor.startLine ? `${anchor.startLine}-${anchor.endLine}` : `${anchor.startLine}`;
  return `\`${anchor.filePath}:${range}\``;
}
function renderDiagramToMermaid(diagram) {
  const idMap = /* @__PURE__ */ new Map();
  diagram.nodes.forEach((node, idx) => {
    sanitizeMermaidId(node.id, idx, idMap);
  });
  if (diagram.type === "sequence") {
    const lines2 = ["```mermaid", "sequenceDiagram"];
    for (const node of diagram.nodes) {
      const mId = idMap.get(node.id) ?? "n_unknown";
      lines2.push(`  participant ${mId} as ${escapeMermaidParticipant(node.label)}`);
    }
    const ordered = diagram.edges.map((edge, idx) => ({ edge, idx })).sort((a, b) => (a.edge.order ?? Number.POSITIVE_INFINITY) - (b.edge.order ?? Number.POSITIVE_INFINITY) || a.idx - b.idx);
    for (const { edge } of ordered) {
      const src = idMap.get(edge.source);
      const dst = idMap.get(edge.target);
      if (!src || !dst) continue;
      const prefix = edge.order !== void 0 ? `${edge.order}. ` : "";
      const msg = escapeMermaidText(`${prefix}${edge.label ?? "step"}`).replace(/:/g, " -");
      lines2.push(`  ${src}->>${dst}: ${msg}`);
    }
    lines2.push("```");
    return lines2.join("\n");
  }
  const direction = diagram.type === "er" ? "TD" : "LR";
  const lines = ["```mermaid", `flowchart ${direction}`];
  for (const node of diagram.nodes) {
    const mId = idMap.get(node.id) ?? "n_unknown";
    const label = escapeMermaidText(node.label);
    lines.push(`  ${mId}["${label}"]`);
  }
  for (const edge of diagram.edges) {
    const src = idMap.get(edge.source);
    const dst = idMap.get(edge.target);
    if (!src || !dst) continue;
    const prefix = edge.order !== void 0 ? `${edge.order}. ` : "";
    const label = escapeMermaidText(`${prefix}${edge.label ?? ""}`);
    if (label) {
      lines.push(`  ${src} -->|"${label}"| ${dst}`);
    } else {
      lines.push(`  ${src} --> ${dst}`);
    }
  }
  lines.push("```");
  return lines.join("\n");
}
function exportReviewToMarkdown(review, files) {
  const isExplain = review.mode === "explain" || !review.baseRef?.trim();
  const scope = isExplain ? "Explain Flow" : `\`${review.baseRef}...${review.headRef}\``;
  const shaNote = review.headSha ? ` (\`${review.headSha.slice(0, 7)}\`)` : "";
  const out = [
    `# Whiteboard Review: ${review.summary}`,
    "",
    `- **Scope:** ${scope}${shaNote}`,
    `- **Review ID:** \`${review.id}\``,
    `- **Updated:** ${review.updatedAt}`
  ];
  if (review.parentReviewId) {
    out.push(`- **Parent Stack Review:** \`${review.parentReviewId}\``);
  }
  const callouts = review.callouts ?? [];
  if (callouts.length > 0) {
    out.push("", "## Callouts & Risks", "");
    for (const c of callouts) {
      const anchorStr = c.anchor ? ` (${formatAnchor(c.anchor)})` : "";
      out.push(`- **[${c.severity.toUpperCase()}] ${c.title}**${anchorStr}: ${c.body}`);
    }
  }
  if (review.diagrams.length > 0) {
    out.push("", "## Diagrams");
    for (const diag of review.diagrams) {
      out.push("", `### ${diag.title} (\`${diag.type}\`)`, "", renderDiagramToMermaid(diag));
    }
  }
  if (review.decisions.length > 0) {
    out.push("", "## Decisions", "");
    for (const dec of review.decisions) {
      const badge = dec.autonomy === "agent-autonomous" ? "agent-autonomous" : "user-directed";
      const anchorList = dec.anchors.length > 0 ? ` \u2014 ${dec.anchors.map((a) => formatAnchor(a)).join(", ")}` : "";
      out.push(`- **${dec.title}** (\`${badge}\`)${anchorList}`);
      out.push(`  - Rationale: ${dec.rationale}`);
      if (dec.alternativesConsidered && dec.alternativesConsidered.length > 0) {
        out.push(`  - Alternatives considered: ${dec.alternativesConsidered.join("; ")}`);
      }
    }
  }
  if (files && files.length > 0) {
    out.push("", "## Changed Files", "");
    const lenses = review.lenses ?? [];
    if (lenses.length > 0) {
      const assigned = /* @__PURE__ */ new Set();
      for (const lens of lenses) {
        const matched = files.filter(
          (f) => lens.filePaths.some((pat) => matchesLensPath(f.filePath, pat))
        );
        if (matched.length === 0) continue;
        out.push(`### ${lens.title}`, "");
        if (lens.description) out.push(lens.description, "");
        out.push("| File | Category | Diff |", "| :--- | :--- | :--- |");
        for (const f of matched) {
          assigned.add(f.filePath);
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
        out.push("");
      }
      const ungrouped = files.filter((f) => !assigned.has(f.filePath));
      if (ungrouped.length > 0) {
        out.push("### Other Changed Files", "", "| File | Category | Diff |", "| :--- | :--- | :--- |");
        for (const f of ungrouped) {
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
      }
    } else {
      out.push("| File | Category | Diff |", "| :--- | :--- | :--- |");
      for (const f of files) {
        out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
      }
    }
  }
  return `${out.join("\n").trim()}
`;
}

// src/shared/exportHtml.ts
function basenameOf(rawPath) {
  if (!rawPath) return "";
  const cleaned = rawPath.replace(/[\\/]+$/, "");
  if (!cleaned) return "";
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? "";
}
function escapeJsonForScript(json) {
  return json.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function estimateWrappedLines(text, charsPerLine) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let lines = 0;
  for (const para of trimmed.split(/\r?\n/)) {
    lines += Math.max(1, Math.ceil(para.length / Math.max(12, charsPerLine)));
  }
  return lines;
}
function estimateNodeHeight(node) {
  const labelLines = Math.min(2, Math.max(1, estimateWrappedLines(node.label, 22)));
  const summaryLines = Math.min(4, Math.max(1, estimateWrappedLines(node.summary || "", 30)));
  const footerHeight = node.anchor ? 24 : 8;
  return 34 + labelLines * 18 + summaryLines * 16 + footerHeight + 14;
}
function computeFallbackDiagramLayout(diagram) {
  const nodes = diagram.nodes ?? [];
  const edges = diagram.edges ?? [];
  if (nodes.length === 0) {
    return { nodes: [], edges: [], width: 480, height: 220 };
  }
  const isVertical = diagram.type === "er";
  const nodeWidth = 240;
  const layerById = /* @__PURE__ */ new Map();
  for (const n of nodes) {
    layerById.set(n.id, 0);
  }
  const maxLayer = Math.max(0, nodes.length - 1);
  for (let pass = 0; pass < nodes.length; pass++) {
    let changed = false;
    for (const e of edges) {
      if (e.source === e.target) continue;
      const sl = layerById.get(e.source);
      const tl = layerById.get(e.target);
      if (sl === void 0 || tl === void 0) continue;
      const next = Math.min(maxLayer, sl + 1);
      if (next > tl) {
        layerById.set(e.target, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const columns = /* @__PURE__ */ new Map();
  for (const n of nodes) {
    const layer = layerById.get(n.id) ?? 0;
    const list = columns.get(layer) ?? [];
    list.push(n);
    columns.set(layer, list);
  }
  const sortedLayers = [...columns.keys()].sort((a, b) => a - b);
  const pad = 28;
  const nodeBoxMap = /* @__PURE__ */ new Map();
  let maxRight = 480;
  let maxBottom = 220;
  if (!isVertical) {
    const gapX = 110;
    const gapY = 36;
    let cursorX = pad;
    for (const layerIdx of sortedLayers) {
      const col = columns.get(layerIdx) ?? [];
      let cursorY = pad;
      for (const node of col) {
        const height = estimateNodeHeight(node);
        const box = { id: node.id, x: cursorX, y: cursorY, width: nodeWidth, height };
        nodeBoxMap.set(node.id, box);
        cursorY += height + gapY;
        maxBottom = Math.max(maxBottom, box.y + box.height + pad);
        maxRight = Math.max(maxRight, box.x + box.width + pad);
      }
      cursorX += nodeWidth + gapX;
    }
  } else {
    const gapX = 48;
    const gapY = 90;
    let cursorY = pad;
    for (const layerIdx of sortedLayers) {
      const row = columns.get(layerIdx) ?? [];
      let cursorX = pad;
      let rowMaxH = 96;
      for (const node of row) {
        const height = estimateNodeHeight(node);
        const box = { id: node.id, x: cursorX, y: cursorY, width: nodeWidth, height };
        nodeBoxMap.set(node.id, box);
        cursorX += nodeWidth + gapX;
        rowMaxH = Math.max(rowMaxH, height);
        maxRight = Math.max(maxRight, box.x + box.width + pad);
        maxBottom = Math.max(maxBottom, box.y + box.height + pad);
      }
      cursorY += rowMaxH + gapY;
    }
  }
  const pairTotals = /* @__PURE__ */ new Map();
  const pairSeen = /* @__PURE__ */ new Map();
  const pairKey = (e) => e.source <= e.target ? `${e.source}::${e.target}` : `${e.target}::${e.source}`;
  for (const e of edges) {
    const k = pairKey(e);
    pairTotals.set(k, (pairTotals.get(k) ?? 0) + 1);
  }
  const edgePaths = [];
  for (const edge of edges) {
    const src = nodeBoxMap.get(edge.source);
    const dst = nodeBoxMap.get(edge.target);
    if (!src || !dst) continue;
    const k = pairKey(edge);
    const total = pairTotals.get(k) ?? 1;
    const idx = pairSeen.get(k) ?? 0;
    pairSeen.set(k, idx + 1);
    const slotOffset = (idx - (total - 1) / 2) * 30;
    let points;
    if (edge.source === edge.target) {
      const x1 = src.x + src.width - 28;
      const y1 = src.y;
      points = [
        { x: x1, y: y1 },
        { x: x1, y: y1 - 28 },
        { x: src.x + src.width + 32, y: y1 - 28 },
        { x: src.x + src.width + 32, y: src.y + 24 },
        { x: src.x + src.width, y: src.y + 24 }
      ];
      maxRight = Math.max(maxRight, src.x + src.width + 90);
    } else if (!isVertical) {
      const forward = src.x <= dst.x;
      const sx = forward ? src.x + src.width : src.x;
      const sy = src.y + src.height / 2 + slotOffset * 0.4;
      const tx = forward ? dst.x : dst.x + dst.width;
      const ty = dst.y + dst.height / 2 + slotOffset * 0.4;
      const midX = (sx + tx) / 2 + slotOffset * 0.35;
      points = [
        { x: sx, y: sy },
        { x: midX, y: sy },
        { x: midX, y: ty },
        { x: tx, y: ty }
      ];
    } else {
      const downward = src.y <= dst.y;
      const sx = src.x + src.width / 2 + slotOffset * 0.4;
      const sy = downward ? src.y + src.height : src.y;
      const tx = dst.x + dst.width / 2 + slotOffset * 0.4;
      const ty = downward ? dst.y : dst.y + dst.height;
      const midY = (sy + ty) / 2 + slotOffset * 0.35;
      points = [
        { x: sx, y: sy },
        { x: sx, y: midY },
        { x: tx, y: midY },
        { x: tx, y: ty }
      ];
    }
    const labelText = [edge.order !== void 0 ? `${edge.order}.` : "", edge.label ?? ""].filter(Boolean).join(" ").trim();
    let labelBox;
    if (labelText) {
      const midPt = points[Math.floor(points.length / 2)] ?? points[0];
      const prevPt = points[Math.max(0, Math.floor(points.length / 2) - 1)] ?? midPt;
      const cx = (midPt.x + prevPt.x) / 2;
      const cy = (midPt.y + prevPt.y) / 2 + (total > 1 ? slotOffset * 0.55 : 0);
      const lw = Math.min(200, Math.max(56, labelText.length * 6.8 + 18));
      const lh = 22;
      labelBox = { x: cx - lw / 2, y: cy - lh / 2, width: lw, height: lh };
    }
    edgePaths.push({ id: edge.id, points, ...labelBox ? { labelBox } : {} });
  }
  return {
    nodes: [...nodeBoxMap.values()],
    edges: edgePaths,
    width: Math.ceil(maxRight),
    height: Math.ceil(maxBottom)
  };
}
function collectAllAnchoredPaths(review) {
  const set = /* @__PURE__ */ new Set();
  const add = (a) => {
    if (!a?.filePath) return;
    const norm = normalizeRelPath(a.filePath);
    if (norm) set.add(norm);
  };
  for (const d of review.diagrams ?? []) {
    for (const n of d.nodes ?? []) add(n.anchor);
    for (const e of d.edges ?? []) add(e.anchor);
  }
  for (const dec of review.decisions ?? []) {
    for (const a of dec.anchors ?? []) add(a);
  }
  for (const c of review.callouts ?? []) add(c.anchor);
  for (const o of review.hunkOverrides ?? []) {
    const norm = normalizeRelPath(o.filePath);
    if (norm) set.add(norm);
  }
  return [...set];
}
function buildInlineStyles() {
  return `
:root {
  --bg: #0f1218;
  --elev: #171b24;
  --surface: #1f2532;
  --fg: #e7eaf0;
  --muted: #98a2b3;
  --border: #2c3342;
  --accent: #3b82f6;
  --accent-bg: rgba(59, 130, 246, 0.16);
  --success: #22c55e;
  --success-bg: rgba(34, 197, 94, 0.14);
  --warn: #f59e0b;
  --warn-bg: rgba(245, 158, 11, 0.15);
  --danger: #ef4444;
  --danger-bg: rgba(239, 68, 68, 0.15);
  --info: #38bdf8;
  --info-bg: rgba(56, 189, 248, 0.15);
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --bg: #f6f8fa;
    --elev: #ffffff;
    --surface: #eef2f6;
    --fg: #1b222c;
    --muted: #59636e;
    --border: #d0d7de;
    --accent: #2563eb;
    --accent-bg: rgba(37, 99, 235, 0.10);
    --success: #16a34a;
    --success-bg: rgba(22, 163, 74, 0.10);
    --warn: #d97706;
    --warn-bg: rgba(217, 119, 6, 0.12);
    --danger: #dc2626;
    --danger-bg: rgba(220, 38, 38, 0.10);
    --info: #0284c7;
    --info-bg: rgba(2, 132, 199, 0.10);
  }
}
:root[data-theme="light"] {
  --bg: #f6f8fa;
  --elev: #ffffff;
  --surface: #eef2f6;
  --fg: #1b222c;
  --muted: #59636e;
  --border: #d0d7de;
  --accent: #2563eb;
  --accent-bg: rgba(37, 99, 235, 0.10);
  --success: #16a34a;
  --success-bg: rgba(22, 163, 74, 0.10);
  --warn: #d97706;
  --warn-bg: rgba(217, 119, 6, 0.12);
  --danger: #dc2626;
  --danger-bg: rgba(220, 38, 38, 0.10);
  --info: #0284c7;
  --info-bg: rgba(2, 132, 199, 0.10);
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--fg); font: 13px/1.5 var(--sans); }
.wb-wrap { max-width: 1220px; margin: 0 auto; padding: 18px 20px 44px; display: flex; flex-direction: column; gap: 18px; }
.wb-header { background: var(--elev); border: 1px solid var(--border); border-radius: 10px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
.wb-header-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.wb-title { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.35; }
.wb-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
.wb-pill { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-size: 11px; font-family: var(--mono); color: var(--fg); }
.wb-pill.warn { border-color: var(--warn); background: var(--warn-bg); color: var(--warn); }
.wb-pill.accent { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.wb-pill.danger { border-color: var(--danger); background: var(--danger-bg); color: var(--danger); }
.wb-pill.success { border-color: var(--success); background: var(--success-bg); color: var(--success); }
.wb-pill.info { border-color: var(--info); background: var(--info-bg); color: var(--info); }
.wb-btn { border: 1px solid var(--border); background: var(--surface); color: var(--fg); border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; font-family: inherit; display: inline-flex; align-items: center; gap: 5px; }
.wb-btn:hover { border-color: var(--accent); }
.wb-btn.active { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); font-weight: 600; }
.wb-stats { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
.wb-section { background: var(--elev); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.wb-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.wb-sec-title { margin: 0; font-size: 14px; font-weight: 600; }
.wb-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.wb-canvas-box { position: relative; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); overflow: auto; max-height: 540px; padding: 10px; }
.wb-anchor-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--accent); background: var(--accent-bg); font-size: 12px; }
.wb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 10px; }
.wb-card { border: 1px solid var(--border); background: var(--surface); border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.wb-card.security { border-left: 3px solid var(--danger); }
.wb-card.breaking { border-left: 3px solid var(--warn); }
.wb-card.warning { border-left: 3px solid var(--warn); }
.wb-card.info { border-left: 3px solid var(--info); }
.wb-file { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--bg); scroll-margin-top: 16px; }
.wb-file.highlight { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
.wb-file-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: var(--surface); flex-wrap: wrap; }
.wb-file-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.wb-file-path { font-family: var(--mono); font-size: 12px; font-weight: 600; cursor: pointer; word-break: break-all; background: none; border: 0; color: var(--fg); padding: 0; text-align: left; }
.wb-file-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border); }
.wb-override { border: 1px solid var(--border); border-left: 3px solid var(--accent); background: var(--elev); border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.wb-pre { margin: 0; padding: 8px 10px; border-radius: 6px; background: var(--elev); border: 1px solid var(--border); font: 12px/1.45 var(--mono); overflow-x: auto; white-space: pre; }
.wb-diff-line { display: block; padding: 0 4px; }
.wb-diff-line.add { background: var(--success-bg); color: var(--success); }
.wb-diff-line.del { background: var(--danger-bg); color: var(--danger); }
.wb-diff-line.hunk { color: var(--info); font-weight: 600; }
.wb-search { padding: 5px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-size: 12px; min-width: 210px; }
.wb-svg { display: block; transform-origin: 0 0; }
.wb-clickable { cursor: pointer; }
.wb-clickable:hover rect.wb-node-rect { stroke: var(--accent); stroke-width: 2; }
.wb-muted { color: var(--muted); }
.wb-alts { margin: 2px 0 0 18px; padding: 0; color: var(--muted); font-size: 12px; }
`;
}
function buildViewerScript() {
  return `
(function () {
  var rawEl = document.getElementById('wb-data');
  if (!rawEl) return;
  var DATA = JSON.parse(rawEl.textContent || '{}');
  var review = DATA.review || {};
  var files = Array.isArray(DATA.files) ? DATA.files : [];
  var layouts = DATA.layouts || {};
  var unexplainedSet = new Set(Array.isArray(DATA.unexplainedPaths) ? DATA.unexplainedPaths : []);
  var diagrams = Array.isArray(review.diagrams) ? review.diagrams : [];
  var callouts = Array.isArray(review.callouts) ? review.callouts : [];
  var decisions = Array.isArray(review.decisions) ? review.decisions : [];
  var lenses = Array.isArray(review.lenses) ? review.lenses : [];

  var state = {
    diagramId: diagrams[0] ? diagrams[0].id : null,
    zoom: 1,
    selectedAnchor: null,
    decFilter: 'all',
    lensId: 'all',
    catFilter: 'all',
    search: '',
    verified: new Set(),
    expandedFiles: new Set(),
    rawDiffFiles: new Set(),
    highlightedFile: null
  };

  files.forEach(function (f) {
    if (!f.collapsedByDefault) state.expandedFiles.add(f.filePath);
  });

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs, text) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function normPath(p) {
    return String(p || '').replace(/\\\\/g, '/').replace(/^\\.\\//, '').trim();
  }

  function matchSegment(seg, pat) {
    if (pat === '*') return true;
    if (pat.indexOf('*') === -1) return seg === pat;
    var parts = pat.split('*');
    var cursor = 0;
    if (parts[0] && seg.indexOf(parts[0]) !== 0) return false;
    cursor = parts[0].length;
    for (var i = 1; i < parts.length - 1; i++) {
      if (!parts[i]) continue;
      var idx = seg.indexOf(parts[i], cursor);
      if (idx === -1) return false;
      cursor = idx + parts[i].length;
    }
    var tail = parts[parts.length - 1];
    if (tail) return seg.length - tail.length >= cursor && seg.slice(seg.length - tail.length) === tail;
    return true;
  }

  function matchLens(filePath, pattern) {
    var nf = normPath(filePath);
    var np = normPath(pattern);
    if (!nf || !np) return false;
    if (np.charAt(np.length - 1) === '/') return nf.indexOf(np) === 0;
    if (np.indexOf('*') === -1) return nf === np || nf.indexOf(np + '/') === 0;
    var fs = nf.split('/');
    var ps = np.split('/');
    var dp = new Array(fs.length + 1).fill(false);
    dp[0] = true;
    ps.forEach(function (p) {
      var next = new Array(fs.length + 1).fill(false);
      if (p === '**') {
        var seen = false;
        for (var i = 0; i <= fs.length; i++) { seen = seen || dp[i]; next[i] = seen; }
      } else {
        for (var i = 1; i <= fs.length; i++) {
          if (dp[i - 1] && matchSegment(fs[i - 1], p)) next[i] = true;
        }
      }
      dp = next;
    });
    return !!dp[fs.length];
  }

  function formatAnchor(a) {
    if (!a || !a.filePath) return '';
    var range = a.endLine && a.endLine > a.startLine ? a.startLine + '-' + a.endLine : String(a.startLine);
    return a.filePath + ':' + range + (a.symbol ? ' (' + a.symbol + ')' : '');
  }

  function jumpToFile(anchor) {
    if (!anchor || !anchor.filePath) return;
    var norm = normPath(anchor.filePath);
    state.selectedAnchor = anchor;
    state.highlightedFile = norm;
    state.catFilter = 'all';
    state.lensId = 'all';
    files.forEach(function (f) {
      if (normPath(f.filePath) === norm) {
        state.expandedFiles.add(f.filePath);
      }
    });
    renderAll();
    var target = document.querySelector('[data-wb-file="' + CSS.escape(norm) + '"]');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function kindColor(kind) {
    var m = {
      service: '#a78bfa',
      component: '#60a5fa',
      database: '#34d399',
      actor: '#f472b6',
      function: '#38bdf8',
      entity: '#fbbf24'
    };
    return m[kind] || '#60a5fa';
  }

  function statusStroke(st) {
    if (st === 'added') return '#22c55e';
    if (st === 'modified') return '#f59e0b';
    if (st === 'deleted') return '#ef4444';
    return '#4b5563';
  }

  function renderSequenceSvg(diag) {
    var parts = Array.isArray(diag.nodes) ? diag.nodes : [];
    var edges = Array.isArray(diag.edges) ? diag.edges.slice() : [];
    edges.sort(function (a, b) {
      var ao = a.order === undefined ? 1e9 : a.order;
      var bo = b.order === undefined ? 1e9 : b.order;
      return ao - bo;
    });
    var colW = 196;
    var gap = 22;
    var padX = 24;
    var headH = 54;
    var rowH = 50;
    var width = Math.max(520, padX * 2 + parts.length * colW + Math.max(0, parts.length - 1) * gap);
    var height = 40 + headH + Math.max(1, edges.length) * rowH + 36;
    var svg = svgEl('svg', {
      class: 'wb-svg',
      width: Math.round(width * state.zoom),
      height: Math.round(height * state.zoom),
      viewBox: '0 0 ' + width + ' ' + height
    });
    var defs = svgEl('defs');
    var marker = svgEl('marker', { id: 'wb-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' });
    marker.appendChild(svgEl('path', { d: 'M0,1 L7,4 L0,7 Z', fill: '#60a5fa' }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    var colIndex = {};
    parts.forEach(function (n, idx) {
      colIndex[n.id] = idx;
      var x = padX + idx * (colW + gap);
      var cx = x + colW / 2;
      svg.appendChild(svgEl('line', {
        x1: cx, y1: 18 + headH, x2: cx, y2: height - 18,
        stroke: 'currentColor', 'stroke-opacity': '0.22', 'stroke-dasharray': '4 4'
      }));
      var g = svgEl('g', { class: n.anchor ? 'wb-clickable' : '' });
      if (n.anchor) {
        g.addEventListener('click', function () { jumpToFile(n.anchor); });
      }
      g.appendChild(svgEl('rect', {
        class: 'wb-node-rect', x: x, y: 16, width: colW, height: headH, rx: 8,
        fill: '#1b202b', stroke: statusStroke(n.changeStatus), 'stroke-width': 1.6
      }));
      g.appendChild(svgEl('text', {
        x: x + 10, y: 33, fill: kindColor(n.kind), 'font-size': 10, 'font-weight': 700
      }, String(n.kind || '').toUpperCase()));
      g.appendChild(svgEl('text', {
        x: x + 10, y: 52, fill: '#f3f4f6', 'font-size': 12, 'font-weight': 600
      }, (n.label || '').slice(0, 24)));
      svg.appendChild(g);
    });

    edges.forEach(function (e, rIdx) {
      var sIdx = colIndex[e.source];
      var tIdx = colIndex[e.target];
      if (sIdx === undefined || tIdx === undefined) return;
      var y = 18 + headH + 28 + rIdx * rowH;
      var sx = padX + sIdx * (colW + gap) + colW / 2;
      var tx = padX + tIdx * (colW + gap) + colW / 2;
      var g = svgEl('g', { class: e.anchor ? 'wb-clickable' : '' });
      if (e.anchor) g.addEventListener('click', function () { jumpToFile(e.anchor); });
      if (sIdx === tIdx) {
        g.appendChild(svgEl('path', {
          d: 'M ' + sx + ' ' + y + ' L ' + (sx + 48) + ' ' + y + ' L ' + (sx + 48) + ' ' + (y + 20) + ' L ' + (sx + 4) + ' ' + (y + 20),
          fill: 'none', stroke: '#60a5fa', 'stroke-width': 1.6, 'marker-end': 'url(#wb-arrow)'
        }));
      } else {
        g.appendChild(svgEl('line', {
          x1: sx, y1: y, x2: tx, y2: y,
          stroke: '#60a5fa', 'stroke-width': 1.6, 'marker-end': 'url(#wb-arrow)'
        }));
      }
      var lbl = (e.order !== undefined ? e.order + '. ' : '') + (e.label || '');
      var midX = sIdx === tIdx ? sx + 54 : (sx + tx) / 2;
      var anchorAttr = sIdx === tIdx ? 'start' : 'middle';
      var t = svgEl('text', {
        x: midX, y: y - 7, fill: '#e5e7eb', 'font-size': 11, 'text-anchor': anchorAttr
      }, lbl.slice(0, 48));
      g.appendChild(t);
      svg.appendChild(g);
    });

    return svg;
  }

  function renderGraphSvg(diag) {
    var layout = layouts[diag.id] || { nodes: [], edges: [], width: 520, height: 240 };
    var boxById = {};
    (layout.nodes || []).forEach(function (b) { boxById[b.id] = b; });
    var nodeById = {};
    (diag.nodes || []).forEach(function (n) { nodeById[n.id] = n; });
    var edgeById = {};
    (diag.edges || []).forEach(function (e) { edgeById[e.id] = e; });

    var w = Math.max(480, layout.width || 640);
    var h = Math.max(220, layout.height || 320);
    var svg = svgEl('svg', {
      class: 'wb-svg',
      width: Math.round(w * state.zoom),
      height: Math.round(h * state.zoom),
      viewBox: '0 0 ' + w + ' ' + h
    });
    var defs = svgEl('defs');
    var marker = svgEl('marker', { id: 'wb-g-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' });
    marker.appendChild(svgEl('path', { d: 'M0,1 L7,4 L0,7 Z', fill: '#60a5fa' }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    (layout.edges || []).forEach(function (ep) {
      var edge = edgeById[ep.id];
      var pts = (ep.points || []).map(function (pt) { return pt.x + ',' + pt.y; }).join(' ');
      if (!pts) return;
      var g = svgEl('g', { class: edge && edge.anchor ? 'wb-clickable' : '' });
      if (edge && edge.anchor) g.addEventListener('click', function () { jumpToFile(edge.anchor); });
      g.appendChild(svgEl('polyline', {
        points: pts, fill: 'none', stroke: '#60a5fa', 'stroke-opacity': '0.85', 'stroke-width': 1.6, 'marker-end': 'url(#wb-g-arrow)'
      }));
      if (ep.labelBox && edge && (edge.label || edge.order !== undefined)) {
        var lbl = (edge.order !== undefined ? edge.order + '. ' : '') + (edge.label || '');
        g.appendChild(svgEl('rect', {
          x: ep.labelBox.x, y: ep.labelBox.y, width: ep.labelBox.width, height: ep.labelBox.height,
          rx: 5, fill: '#171b24', stroke: '#2c3342', 'stroke-width': 1
        }));
        g.appendChild(svgEl('text', {
          x: ep.labelBox.x + ep.labelBox.width / 2, y: ep.labelBox.y + ep.labelBox.height / 2 + 4,
          fill: '#e7eaf0', 'font-size': 10.5, 'text-anchor': 'middle'
        }, lbl.slice(0, 32)));
      }
      svg.appendChild(g);
    });

    (layout.nodes || []).forEach(function (box) {
      var node = nodeById[box.id];
      if (!node) return;
      var g = svgEl('g', { class: node.anchor ? 'wb-clickable' : '' });
      if (node.anchor) g.addEventListener('click', function () { jumpToFile(node.anchor); });
      g.appendChild(svgEl('rect', {
        class: 'wb-node-rect', x: box.x, y: box.y, width: box.width, height: box.height, rx: 8,
        fill: '#171b24', stroke: statusStroke(node.changeStatus), 'stroke-width': 1.6
      }));
      g.appendChild(svgEl('text', {
        x: box.x + 12, y: box.y + 20, fill: kindColor(node.kind), 'font-size': 10, 'font-weight': 700
      }, String(node.kind || '').toUpperCase() + (node.changeStatus ? ' \xB7 ' + node.changeStatus.toUpperCase() : '')));
      g.appendChild(svgEl('text', {
        x: box.x + 12, y: box.y + 39, fill: '#f3f4f6', 'font-size': 13, 'font-weight': 600
      }, (node.label || '').slice(0, 28)));
      var summary = (node.summary || '').slice(0, 86);
      var line1 = summary.slice(0, 36);
      var line2 = summary.slice(36, 72);
      g.appendChild(svgEl('text', { x: box.x + 12, y: box.y + 57, fill: '#98a2b3', 'font-size': 11 }, line1));
      if (line2) g.appendChild(svgEl('text', { x: box.x + 12, y: box.y + 72, fill: '#98a2b3', 'font-size': 11 }, line2));
      if (node.anchor) {
        g.appendChild(svgEl('text', {
          x: box.x + 12, y: box.y + box.height - 10, fill: '#60a5fa', 'font-size': 10
        }, formatAnchor(node.anchor).slice(0, 36)));
      }
      svg.appendChild(g);
    });

    return svg;
  }

  function renderAll() {
    var root = document.getElementById('wb-app');
    if (!root) return;
    while (root.firstChild) root.removeChild(root.firstChild);

    // Header
    var header = el('header', 'wb-header');
    var hTop = el('div', 'wb-header-top');
    var hLeft = el('div');
    hLeft.appendChild(el('h1', 'wb-title', review.summary || 'Whiteboard Review'));
    var meta = el('div', 'wb-meta');
    if (DATA.projectName) meta.appendChild(el('span', 'wb-pill', DATA.projectName));
    meta.appendChild(el('span', 'wb-pill accent', DATA.isExplain ? 'Explain Flow' : (review.baseRef + '...' + review.headRef)));
    if (review.headSha) meta.appendChild(el('span', 'wb-pill', review.headSha.slice(0, 7)));
    if (review.updatedAt) meta.appendChild(el('span', '', 'Updated ' + review.updatedAt.slice(0, 19).replace('T', ' ') + ' UTC'));
    hLeft.appendChild(meta);
    hTop.appendChild(hLeft);

    var themeBtn = el('button', 'wb-btn', 'Toggle Theme');
    themeBtn.type = 'button';
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var next = cur === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
    });
    hTop.appendChild(themeBtn);
    header.appendChild(hTop);

    var logicCount = 0;
    var addSum = 0;
    var delSum = 0;
    var verifiedLogic = 0;
    files.forEach(function (f) {
      addSum += f.additions || 0;
      delSum += f.deletions || 0;
      if (f.category === 'logic') {
        logicCount += 1;
        if (state.verified.has(normPath(f.filePath))) verifiedLogic += 1;
      }
    });

    var stats = el('div', 'wb-stats');
    stats.appendChild(el('span', '', files.length + ' files (' + logicCount + ' logic, +' + addSum + '/-' + delSum + ')'));
    stats.appendChild(el('span', '', callouts.length + ' callouts'));
    stats.appendChild(el('span', '', decisions.length + ' decisions'));
    if (logicCount > 0) {
      stats.appendChild(el('span', 'wb-pill success', 'Session reviewed ' + verifiedLogic + '/' + logicCount + ' logic'));
    }
    if (unexplainedSet.size > 0) {
      var unexpBtn = el('button', 'wb-btn wb-pill warn', 'Unexplained (' + unexplainedSet.size + ')');
      unexpBtn.type = 'button';
      unexpBtn.addEventListener('click', function () {
        state.catFilter = 'unexplained';
        renderAll();
        var diffSec = document.getElementById('wb-diff-sec');
        if (diffSec) diffSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      stats.appendChild(unexpBtn);
    }
    header.appendChild(stats);
    root.appendChild(header);

    // Diagrams
    if (diagrams.length > 0) {
      var sec = el('section', 'wb-section');
      var sHead = el('div', 'wb-sec-head');
      var tabs = el('div', 'wb-tabs');
      diagrams.forEach(function (d) {
        var b = el('button', 'wb-btn' + (state.diagramId === d.id ? ' active' : ''), d.title + ' (' + d.type + ')');
        b.type = 'button';
        b.addEventListener('click', function () {
          state.diagramId = d.id;
          state.zoom = 1;
          renderAll();
        });
        tabs.appendChild(b);
      });
      sHead.appendChild(tabs);

      var zControls = el('div', 'wb-tabs');
      [
        ['Zoom -', function () { state.zoom = Math.max(0.5, Number((state.zoom - 0.15).toFixed(2))); renderAll(); }],
        ['Fit (' + Math.round(state.zoom * 100) + '%)', function () { state.zoom = 1; renderAll(); }],
        ['Zoom +', function () { state.zoom = Math.min(2.0, Number((state.zoom + 0.15).toFixed(2))); renderAll(); }]
      ].forEach(function (pair) {
        var zb = el('button', 'wb-btn', pair[0]);
        zb.type = 'button';
        zb.addEventListener('click', pair[1]);
        zControls.appendChild(zb);
      });
      sHead.appendChild(zControls);
      sec.appendChild(sHead);

      var activeDiag = diagrams.find(function (d) { return d.id === state.diagramId; }) || diagrams[0];
      var canvasBox = el('div', 'wb-canvas-box');
      if (activeDiag.type === 'sequence') {
        canvasBox.appendChild(renderSequenceSvg(activeDiag));
      } else {
        canvasBox.appendChild(renderGraphSvg(activeDiag));
      }
      sec.appendChild(canvasBox);

      if (state.selectedAnchor) {
        var abar = el('div', 'wb-anchor-bar');
        abar.appendChild(el('span', '', 'Selected anchor: ' + formatAnchor(state.selectedAnchor)));
        var clr = el('button', 'wb-btn', 'Clear');
        clr.type = 'button';
        clr.addEventListener('click', function () { state.selectedAnchor = null; state.highlightedFile = null; renderAll(); });
        abar.appendChild(clr);
        sec.appendChild(abar);
      }
      root.appendChild(sec);
    }

    // Callouts
    if (callouts.length > 0) {
      var cSec = el('section', 'wb-section');
      cSec.appendChild(el('h2', 'wb-sec-title', 'Callouts & Risks (' + callouts.length + ')'));
      var cGrid = el('div', 'wb-grid');
      callouts.forEach(function (c) {
        var card = el('div', 'wb-card ' + (c.severity || 'info'));
        var top = el('div', 'wb-sec-head');
        top.appendChild(el('strong', '', c.title));
        var sevCls = c.severity === 'security' ? 'danger' : (c.severity === 'info' ? 'info' : 'warn');
        top.appendChild(el('span', 'wb-pill ' + sevCls, String(c.severity || 'info').toUpperCase()));
        card.appendChild(top);
        card.appendChild(el('div', 'wb-muted', c.body));
        if (c.anchor) {
          var ab = el('button', 'wb-btn', formatAnchor(c.anchor));
          ab.type = 'button';
          ab.addEventListener('click', function () { jumpToFile(c.anchor); });
          card.appendChild(ab);
        }
        cGrid.appendChild(card);
      });
      cSec.appendChild(cGrid);
      root.appendChild(cSec);
    }

    // Decisions
    if (decisions.length > 0) {
      var dSec = el('section', 'wb-section');
      var dHead = el('div', 'wb-sec-head');
      dHead.appendChild(el('h2', 'wb-sec-title', 'Decision Log (' + decisions.length + ')'));
      var dTabs = el('div', 'wb-tabs');
      [
        ['all', 'All (' + decisions.length + ')'],
        ['agent-autonomous', 'Agent-Autonomous'],
        ['user-directed', 'User-Directed']
      ].forEach(function (pair) {
        var b = el('button', 'wb-btn' + (state.decFilter === pair[0] ? ' active' : ''), pair[1]);
        b.type = 'button';
        b.addEventListener('click', function () { state.decFilter = pair[0]; renderAll(); });
        dTabs.appendChild(b);
      });
      dHead.appendChild(dTabs);
      dSec.appendChild(dHead);

      var dGrid = el('div', 'wb-grid');
      decisions.filter(function (dec) {
        return state.decFilter === 'all' || dec.autonomy === state.decFilter;
      }).forEach(function (dec) {
        var card = el('div', 'wb-card');
        var top = el('div', 'wb-sec-head');
        top.appendChild(el('strong', '', dec.title));
        var isAuto = dec.autonomy === 'agent-autonomous';
        top.appendChild(el('span', 'wb-pill ' + (isAuto ? 'warn' : 'accent'), dec.autonomy));
        card.appendChild(top);
        card.appendChild(el('div', '', dec.rationale));
        if (Array.isArray(dec.alternativesConsidered) && dec.alternativesConsidered.length > 0) {
          card.appendChild(el('div', 'wb-muted', 'Alternatives considered:'));
          var ul = el('ul', 'wb-alts');
          dec.alternativesConsidered.forEach(function (alt) { ul.appendChild(el('li', '', alt)); });
          card.appendChild(ul);
        }
        if (Array.isArray(dec.anchors) && dec.anchors.length > 0) {
          var row = el('div', 'wb-tabs');
          dec.anchors.forEach(function (a) {
            var chip = el('button', 'wb-btn', formatAnchor(a));
            chip.type = 'button';
            chip.addEventListener('click', function () { jumpToFile(a); });
            row.appendChild(chip);
          });
          card.appendChild(row);
        }
        dGrid.appendChild(card);
      });
      dSec.appendChild(dGrid);
      root.appendChild(dSec);
    }

    // Changed Files
    if (files.length > 0) {
      var fSec = el('section', 'wb-section');
      fSec.id = 'wb-diff-sec';
      var fHead = el('div', 'wb-sec-head');
      fHead.appendChild(el('h2', 'wb-sec-title', 'Changed Files (' + files.length + ')'));
      var search = el('input', 'wb-search');
      search.type = 'search';
      search.id = 'wb-search';
      search.placeholder = 'Filter file or symbol (/)';
      search.value = state.search;
      search.addEventListener('input', function (e) {
        state.search = e.target.value;
        renderFilesOnly();
      });
      fHead.appendChild(search);
      fSec.appendChild(fHead);

      if (lenses.length > 0) {
        var lRow = el('div', 'wb-tabs');
        lRow.appendChild(el('span', 'wb-muted', 'Lenses:'));
        var allL = el('button', 'wb-btn' + (state.lensId === 'all' ? ' active' : ''), 'All');
        allL.type = 'button';
        allL.addEventListener('click', function () { state.lensId = 'all'; renderAll(); });
        lRow.appendChild(allL);
        lenses.forEach(function (ln) {
          var lb = el('button', 'wb-btn' + (state.lensId === ln.id ? ' active' : ''), ln.title);
          lb.type = 'button';
          lb.addEventListener('click', function () { state.lensId = ln.id; renderAll(); });
          lRow.appendChild(lb);
        });
        fSec.appendChild(lRow);
      }

      var cRow = el('div', 'wb-tabs');
      [
        ['all', 'All (' + files.length + ')'],
        ['logic', 'Logic Only'],
        ['unexplained', 'Unexplained (' + unexplainedSet.size + ')'],
        ['test', 'Tests'],
        ['docs', 'Docs']
      ].forEach(function (pair) {
        var b = el('button', 'wb-btn' + (state.catFilter === pair[0] ? ' active' : ''), pair[1]);
        b.type = 'button';
        b.addEventListener('click', function () { state.catFilter = pair[0]; renderAll(); });
        cRow.appendChild(b);
      });
      fSec.appendChild(cRow);

      var listHolder = el('div');
      listHolder.id = 'wb-files-list';
      listHolder.style.display = 'flex';
      listHolder.style.flexDirection = 'column';
      listHolder.style.gap = '10px';
      fSec.appendChild(listHolder);
      root.appendChild(fSec);
      renderFilesOnly();
    }
  }

  function renderFilesOnly() {
    var holder = document.getElementById('wb-files-list');
    if (!holder) return;
    while (holder.firstChild) holder.removeChild(holder.firstChild);

    var q = state.search.trim().toLowerCase();
    var activeLens = lenses.find(function (l) { return l.id === state.lensId; });
    var filtered = files.filter(function (f) {
      if (activeLens && !activeLens.filePaths.some(function (pat) { return matchLens(f.filePath, pat); })) return false;
      if (state.catFilter === 'logic' && f.category !== 'logic') return false;
      if (state.catFilter === 'test' && f.category !== 'test') return false;
      if (state.catFilter === 'docs' && f.category !== 'docs') return false;
      if (state.catFilter === 'unexplained' && !unexplainedSet.has(normPath(f.filePath))) return false;
      if (q) {
        var inPath = f.filePath.toLowerCase().indexOf(q) !== -1;
        var inSym = Array.isArray(f.hunkSymbols) && f.hunkSymbols.some(function (s) {
          return String(s.symbol || '').toLowerCase().indexOf(q) !== -1;
        });
        if (!inPath && !inSym) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      holder.appendChild(el('div', 'wb-muted', 'No files match the current filter.'));
      return;
    }

    filtered.forEach(function (f) {
      var norm = normPath(f.filePath);
      var card = el('article', 'wb-file' + (state.highlightedFile === norm ? ' highlight' : ''));
      card.setAttribute('data-wb-file', norm);

      var head = el('div', 'wb-file-head');
      var left = el('div', 'wb-file-left');
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.title = 'Mark reviewed in this session';
      chk.checked = state.verified.has(norm);
      chk.addEventListener('change', function () {
        if (chk.checked) state.verified.add(norm); else state.verified.delete(norm);
        renderAll();
      });
      left.appendChild(chk);

      var expanded = state.expandedFiles.has(f.filePath);
      var pathBtn = el('button', 'wb-file-path', (expanded ? '\u25BE ' : '\u25B8 ') + f.filePath);
      pathBtn.type = 'button';
      pathBtn.addEventListener('click', function () {
        if (state.expandedFiles.has(f.filePath)) state.expandedFiles.delete(f.filePath);
        else state.expandedFiles.add(f.filePath);
        renderFilesOnly();
      });
      left.appendChild(pathBtn);
      left.appendChild(el('span', 'wb-pill', f.category + ' \xB7 +' + f.additions + '/-' + f.deletions));
      if (unexplainedSet.has(norm)) left.appendChild(el('span', 'wb-pill warn', 'unexplained'));
      head.appendChild(left);

      var right = el('div', 'wb-tabs');
      if (Array.isArray(f.overrides) && f.overrides.length > 0) {
        var showingRaw = state.rawDiffFiles.has(f.filePath);
        var toggleBtn = el('button', 'wb-btn', showingRaw ? 'Show Summary' : 'Show Raw Diff');
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', function () {
          state.expandedFiles.add(f.filePath);
          if (showingRaw) state.rawDiffFiles.delete(f.filePath);
          else state.rawDiffFiles.add(f.filePath);
          renderFilesOnly();
        });
        right.appendChild(toggleBtn);
      }
      head.appendChild(right);
      card.appendChild(head);

      if (expanded) {
        var body = el('div', 'wb-file-body');
        if (Array.isArray(f.hunkSymbols) && f.hunkSymbols.length > 0) {
          var symRow = el('div', 'wb-tabs');
          f.hunkSymbols.forEach(function (s) {
            symRow.appendChild(el('span', 'wb-pill accent', s.kind + ' ' + s.symbol + ':' + s.startLine));
          });
          body.appendChild(symRow);
        }

        var hasOverrides = Array.isArray(f.overrides) && f.overrides.length > 0;
        var showRaw = !hasOverrides || state.rawDiffFiles.has(f.filePath);
        if (hasOverrides && !showRaw) {
          f.overrides.forEach(function (ov) {
            var ovCard = el('div', 'wb-override');
            ovCard.appendChild(el('strong', '', ov.symbol + ' (' + String(ov.importance || 'medium').toUpperCase() + ')'));
            var pre = el('pre', 'wb-pre', ov.pseudocode);
            ovCard.appendChild(pre);
            body.appendChild(ovCard);
          });
        } else {
          var diffPre = el('pre', 'wb-pre');
          String(f.rawDiff || '').split(/\\r?\\n/).forEach(function (line) {
            var cls = 'wb-diff-line';
            if (line.indexOf('+') === 0 && line.indexOf('+++') !== 0) cls += ' add';
            else if (line.indexOf('-') === 0 && line.indexOf('---') !== 0) cls += ' del';
            else if (line.indexOf('@@') === 0) cls += ' hunk';
            diffPre.appendChild(el('span', cls, line));
          });
          body.appendChild(diffPre);
        }
        card.appendChild(body);
      }
      holder.appendChild(card);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement && document.activeElement.tagName !== 'INPUT') {
      var s = document.getElementById('wb-search');
      if (s) { e.preventDefault(); s.focus(); }
    } else if (e.key === 'Escape' && state.search) {
      state.search = '';
      renderAll();
    }
  });

  renderAll();
})();
`;
}
function exportReviewToHtml(review, files, options = {}) {
  const isExplain = review.mode === "explain" || !review.baseRef?.trim();
  const safeFiles = isExplain ? [] : files ?? [];
  const projectName = (options.projectName ?? "").trim() || basenameOf(review.projectDir);
  const layouts = {};
  for (const diag of review.diagrams ?? []) {
    if (diag.type === "sequence") continue;
    layouts[diag.id] = options.layouts?.[diag.id] ?? computeFallbackDiagramLayout(diag);
  }
  const { projectDir: _omittedProjectDir, ...safeReview } = review;
  const unexplainedPaths = findUnexplainedLogicFiles(review, safeFiles);
  const anchoredPaths = collectAllAnchoredPaths(review);
  const snapshot = {
    title: review.summary || "Whiteboard Review",
    projectName,
    isExplain,
    review: safeReview,
    files: safeFiles,
    layouts,
    unexplainedPaths,
    anchoredPaths
  };
  const escapedJson = escapeJsonForScript(JSON.stringify(snapshot));
  const safeTitle = (review.summary || "Whiteboard Review").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />`,
    `<title>${safeTitle} \u2014 Whiteboard Review</title>`,
    `<style>${buildInlineStyles()}</style>`,
    "</head>",
    "<body>",
    '<main id="wb-app" class="wb-wrap"></main>',
    `<script id="wb-data" type="application/json">${escapedJson}</script>`,
    `<script>${buildViewerScript()}</script>`,
    "</body>",
    "</html>",
    ""
  ].join("\n");
}

// src/shared/storage.ts
import crypto from "node:crypto";
import fs2 from "node:fs";
import os from "node:os";
import path2 from "node:path";
var REVIEW_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
function getStoreRoot() {
  const override = process.env.OPENCHAMBER_WHITEBOARD_DIR?.trim();
  if (override) {
    return path2.resolve(override);
  }
  return path2.join(os.homedir(), ".config", "openchamber", "whiteboard");
}
function projectHash(projectDir) {
  return crypto.createHash("sha256").update(path2.resolve(projectDir)).digest("hex").slice(0, 16);
}
function getProjectStoreDir(projectDir) {
  return path2.join(getStoreRoot(), projectHash(projectDir));
}
function isValidReviewId(id) {
  return REVIEW_ID_PATTERN.test(id);
}
function getReviewFilePath(projectDir, reviewId) {
  if (!isValidReviewId(reviewId)) {
    throw new Error(`Invalid reviewId "${reviewId}". Expected 1-80 chars of [a-zA-Z0-9_-].`);
  }
  return path2.join(getProjectStoreDir(projectDir), `${reviewId}.json`);
}
function getExportFilePath(projectDir, reviewId, ext) {
  if (!isValidReviewId(reviewId)) {
    throw new Error(`Invalid reviewId "${reviewId}". Expected 1-80 chars of [a-zA-Z0-9_-].`);
  }
  return path2.join(getProjectStoreDir(projectDir), "exports", `${reviewId}.${ext}`);
}
function writeReview(review) {
  const targetPath = getReviewFilePath(review.projectDir, review.id);
  const dir = path2.dirname(targetPath);
  fs2.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs2.writeFileSync(tempPath, `${JSON.stringify(review, null, 2)}
`, "utf8");
  fs2.renameSync(tempPath, targetPath);
}
function readReview(projectDir, reviewId) {
  const targetPath = getReviewFilePath(projectDir, reviewId);
  try {
    const raw = fs2.readFileSync(targetPath, "utf8");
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
    mode: review.mode ?? (review.baseRef ? "diff" : "explain"),
    baseRef: review.baseRef,
    headRef: review.headRef,
    summary: review.summary,
    diagramCount: Array.isArray(review.diagrams) ? review.diagrams.length : 0,
    decisionCount: Array.isArray(review.decisions) ? review.decisions.length : 0,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    ...review.parentReviewId ? { parentReviewId: review.parentReviewId } : {},
    ...typeof review.stackOrder === "number" ? { stackOrder: review.stackOrder } : {}
  };
}
function listReviews(projectDir) {
  const dir = getProjectStoreDir(projectDir);
  let entries;
  try {
    entries = fs2.readdirSync(dir);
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
    const fullPath = path2.join(dir, name);
    try {
      const raw = fs2.readFileSync(fullPath, "utf8");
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
  return path3.resolve(candidate);
}
function generateId(prefix) {
  const stamp = Date.now().toString(36);
  const rand = crypto2.randomBytes(4).toString("hex");
  return `${prefix}_${stamp}_${rand}`;
}
function jsonResult(payload) {
  return { content: JSON.stringify(payload) };
}
function normalizeRelPath2(filePath) {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "").trim();
}
var GIT_REF_PATTERN2 = /^[a-zA-Z0-9._/\-~^]+$/;
function tryResolveGitSha(projectDir, ref) {
  if (!ref || ref.length > 200 || ref.startsWith("-") || ref.includes("..") || !GIT_REF_PATTERN2.test(ref)) {
    return void 0;
  }
  try {
    const out = execFileSync("git", ["rev-parse", "--verify", `${ref}^{commit}`], {
      cwd: projectDir,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 3e3
    });
    const sha = out.toString("utf8").trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : void 0;
  } catch {
    return void 0;
  }
}
var HUNK_OVERRIDE_SCHEMA = {
  type: "object",
  properties: {
    filePath: { type: "string", description: "Project-relative file path" },
    symbol: { type: "string", description: "Enclosing function, method, or class name" },
    pseudocode: { type: "string", description: "Concise readable gist of the function changes" },
    importance: { type: "string", enum: ["high", "medium", "low"] },
    collapsedByDefault: { type: "boolean" }
  },
  required: ["filePath", "symbol", "pseudocode", "importance"],
  additionalProperties: false
};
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
        description: "Create a new Whiteboard visual review (branch diff or codebase data-flow explanation) in the current project.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            mode: {
              type: "string",
              enum: ["diff", "explain"],
              description: 'Use "explain" for codebase/data-flow exploration without a git diff, or "diff" for branch review.'
            },
            baseRef: { type: "string", description: "Base git ref (e.g. main). Required for diff mode." },
            headRef: { type: "string", description: "Head git ref (defaults to HEAD)" },
            summary: { type: "string", description: "High-level summary of the changes or data flow" },
            parentReviewId: {
              type: "string",
              description: "Optional parent review ID when creating a stacked child review"
            },
            stackOrder: {
              type: "integer",
              minimum: 0,
              description: "Optional position inside a parent review stack"
            },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["summary"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const baseRef = typeof args.baseRef === "string" ? args.baseRef.trim() : "";
          const headRef = typeof args.headRef === "string" && args.headRef.trim() ? args.headRef.trim() : "HEAD";
          const summary = typeof args.summary === "string" ? args.summary.trim() : "";
          const parentReviewId = typeof args.parentReviewId === "string" && args.parentReviewId.trim() ? args.parentReviewId.trim() : void 0;
          const stackOrder = typeof args.stackOrder === "number" && Number.isInteger(args.stackOrder) && args.stackOrder >= 0 ? args.stackOrder : void 0;
          const rawMode = args.mode;
          const mode = rawMode === "explain" || rawMode === "diff" ? rawMode : baseRef ? "diff" : "explain";
          if (!summary) {
            return jsonResult({ error: "summary is a required non-empty string." });
          }
          if (parentReviewId && !isValidReviewId(parentReviewId)) {
            return jsonResult({ error: `Invalid parentReviewId "${parentReviewId}".` });
          }
          if (mode === "diff" && !baseRef) {
            return jsonResult({
              error: 'baseRef is required when mode is "diff". Pass mode: "explain" for a data-flow explanation without a git diff.'
            });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const reviewId = generateId("rev");
          const headSha = mode === "diff" ? tryResolveGitSha(projectDir, headRef) : void 0;
          const review = {
            id: reviewId,
            projectDir,
            mode,
            baseRef,
            headRef,
            ...headSha ? { headSha } : {},
            ...parentReviewId ? { parentReviewId } : {},
            ...stackOrder !== void 0 ? { stackOrder } : {},
            createdAt: now,
            updatedAt: now,
            summary,
            diagrams: [],
            hunkOverrides: [],
            decisions: []
          };
          writeReview(review);
          return jsonResult({
            reviewId,
            mode,
            projectDir,
            baseRef,
            headRef,
            ...headSha ? { headSha } : {},
            ...parentReviewId ? { parentReviewId } : {},
            ...stackOrder !== void 0 ? { stackOrder } : {}
          });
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
        name: "whiteboard_annotate_diff",
        description: "Attach or update readable pseudocode summaries for modified symbols in an existing Whiteboard review.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Review ID returned by whiteboard_create_review" },
            overrides: { type: "array", items: HUNK_OVERRIDE_SCHEMA },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId", "overrides"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          const overrides = Array.isArray(args.overrides) ? args.overrides : [];
          if (!reviewId) {
            return jsonResult({ error: "reviewId is required." });
          }
          if (overrides.length === 0) {
            return jsonResult({ error: "overrides must contain at least one entry." });
          }
          const normalizedOverrides = [];
          for (const entry of overrides) {
            const filePath = typeof entry?.filePath === "string" ? normalizeRelPath2(entry.filePath) : "";
            const symbol = typeof entry?.symbol === "string" ? entry.symbol.trim() : "";
            const pseudocode = typeof entry?.pseudocode === "string" ? entry.pseudocode.trim() : "";
            const importance = entry?.importance;
            if (!filePath || !symbol || !pseudocode) {
              return jsonResult({
                error: "Every override requires non-empty filePath, symbol, and pseudocode."
              });
            }
            if (!["high", "medium", "low"].includes(importance)) {
              return jsonResult({ error: `Invalid importance "${String(importance)}".` });
            }
            normalizedOverrides.push({
              filePath,
              symbol,
              pseudocode,
              importance,
              ...typeof entry.collapsedByDefault === "boolean" ? { collapsedByDefault: entry.collapsedByDefault } : {}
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
              (existing) => normalizeRelPath2(existing.filePath) === next.filePath && existing.symbol === next.symbol
            );
            if (idx >= 0) {
              review.hunkOverrides[idx] = next;
            } else {
              review.hunkOverrides.push(next);
            }
            updated += 1;
          }
          review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeReview(review);
          return jsonResult({
            reviewId,
            updated,
            totalOverrides: review.hunkOverrides.length
          });
        }
      });
      tools.add({
        name: "whiteboard_add_decision",
        description: "Log an architectural or implementation decision (agent-autonomous or user-directed) with code anchors.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Review ID returned by whiteboard_create_review" },
            title: { type: "string", description: "Short decision title" },
            rationale: { type: "string", description: "Why this choice was made" },
            alternativesConsidered: {
              type: "array",
              items: { type: "string" },
              description: "Optional rejected alternatives"
            },
            autonomy: {
              type: "string",
              enum: ["agent-autonomous", "user-directed"]
            },
            anchors: { type: "array", items: CODE_ANCHOR_SCHEMA },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId", "title", "rationale", "autonomy", "anchors"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          const title = typeof args.title === "string" ? args.title.trim() : "";
          const rationale = typeof args.rationale === "string" ? args.rationale.trim() : "";
          const autonomy = args.autonomy;
          const rawAnchors = Array.isArray(args.anchors) ? args.anchors : [];
          const alternatives = Array.isArray(args.alternativesConsidered) ? args.alternativesConsidered.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()) : void 0;
          if (!reviewId || !title || !rationale) {
            return jsonResult({ error: "reviewId, title, and rationale are required." });
          }
          if (!["agent-autonomous", "user-directed"].includes(autonomy)) {
            return jsonResult({ error: `Invalid autonomy "${String(autonomy)}".` });
          }
          const anchors = [];
          for (const anchor of rawAnchors) {
            const filePath = typeof anchor?.filePath === "string" ? normalizeRelPath2(anchor.filePath) : "";
            const startLine = Number(anchor?.startLine);
            if (!filePath || !Number.isInteger(startLine) || startLine < 1) {
              return jsonResult({
                error: "Every anchor requires filePath and a positive integer startLine."
              });
            }
            anchors.push({
              filePath,
              startLine,
              ...Number.isInteger(anchor.endLine) && anchor.endLine >= startLine ? { endLine: anchor.endLine } : {},
              ...typeof anchor.symbol === "string" && anchor.symbol.trim() ? { symbol: anchor.symbol.trim() } : {}
            });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }
          const decisionId = generateId("dec");
          const entry = {
            id: decisionId,
            title,
            rationale,
            ...alternatives && alternatives.length > 0 ? { alternativesConsidered: alternatives } : {},
            autonomy,
            anchors
          };
          review.decisions.push(entry);
          review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeReview(review);
          return jsonResult({
            reviewId,
            decisionId,
            totalDecisions: review.decisions.length
          });
        }
      });
      tools.add({
        name: "whiteboard_set_lenses",
        description: "Group changed files into logical review chapters (Diff Lenses) so reviewers can walk large diffs topic by topic.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Review ID returned by whiteboard_create_review" },
            lenses: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  title: { type: "string" },
                  description: { type: "string" },
                  filePaths: { type: "array", items: { type: "string" } }
                },
                required: ["title", "filePaths"],
                additionalProperties: false
              }
            },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId", "lenses"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          const rawLenses = Array.isArray(args.lenses) ? args.lenses : [];
          if (!reviewId) {
            return jsonResult({ error: "reviewId is required." });
          }
          const lenses = [];
          for (let i = 0; i < rawLenses.length; i++) {
            const raw = rawLenses[i];
            const title = typeof raw?.title === "string" ? raw.title.trim() : "";
            const description = typeof raw?.description === "string" ? raw.description.trim() : void 0;
            const rawPaths = Array.isArray(raw?.filePaths) ? raw.filePaths : [];
            const filePaths = rawPaths.filter((p) => typeof p === "string").map((p) => normalizeRelPath2(p)).filter(Boolean);
            if (!title || filePaths.length === 0) {
              return jsonResult({ error: "Every lens requires a non-empty title and at least one filePath." });
            }
            const id = typeof raw?.id === "string" && raw.id.trim() ? raw.id.trim() : `lens_${i + 1}`;
            lenses.push({
              id,
              title,
              ...description ? { description } : {},
              filePaths
            });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }
          review.lenses = lenses;
          review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeReview(review);
          return jsonResult({
            reviewId,
            lensCount: lenses.length
          });
        }
      });
      tools.add({
        name: "whiteboard_add_callout",
        description: "Add a severity-coded risk, breaking-change, security, or invariant callout anchored to code.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Review ID returned by whiteboard_create_review" },
            severity: { type: "string", enum: ["info", "warning", "breaking", "security"] },
            title: { type: "string", description: "Short callout headline" },
            body: { type: "string", description: "Explanation of the risk, invariant, or breaking behavior" },
            anchor: CODE_ANCHOR_SCHEMA,
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId", "severity", "title", "body"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          const severity = args.severity;
          const title = typeof args.title === "string" ? args.title.trim() : "";
          const body = typeof args.body === "string" ? args.body.trim() : "";
          if (!reviewId || !title || !body) {
            return jsonResult({ error: "reviewId, title, and body are required." });
          }
          if (!["info", "warning", "breaking", "security"].includes(severity)) {
            return jsonResult({ error: `Invalid callout severity "${String(severity)}".` });
          }
          let anchor;
          if (args.anchor && typeof args.anchor === "object") {
            const rawAnchor = args.anchor;
            const filePath = typeof rawAnchor.filePath === "string" ? normalizeRelPath2(rawAnchor.filePath) : "";
            const startLine = Number(rawAnchor.startLine);
            if (!filePath || !Number.isInteger(startLine) || startLine < 1) {
              return jsonResult({
                error: "When provided, anchor requires filePath and a positive integer startLine."
              });
            }
            anchor = {
              filePath,
              startLine,
              ...Number.isInteger(rawAnchor.endLine) && rawAnchor.endLine >= startLine ? { endLine: rawAnchor.endLine } : {},
              ...typeof rawAnchor.symbol === "string" && rawAnchor.symbol.trim() ? { symbol: rawAnchor.symbol.trim() } : {}
            };
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }
          const calloutId = generateId("cal");
          const entry = {
            id: calloutId,
            severity,
            title,
            body,
            ...anchor ? { anchor } : {}
          };
          if (!Array.isArray(review.callouts)) {
            review.callouts = [];
          }
          review.callouts.push(entry);
          review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeReview(review);
          return jsonResult({
            reviewId,
            calloutId,
            totalCallouts: review.callouts.length
          });
        }
      });
      tools.add({
        name: "whiteboard_export_artifact",
        description: "Export a saved Whiteboard review as a self-contained interactive HTML artifact (for GitHub PR Artifacts, GitLab MR artifacts, or offline sharing) or Markdown + Mermaid file. Only call when the user asks to export or attach a review.",
        options: { codemode: false },
        input: {
          type: "object",
          properties: {
            reviewId: { type: "string", description: "Target Whiteboard review ID" },
            format: {
              type: "string",
              enum: ["html", "markdown"],
              description: 'Output artifact format (default: "html")'
            },
            outputPath: {
              type: "string",
              description: "Optional project-relative output file path (defaults to store exports/)"
            },
            projectDir: { type: "string", description: "Optional absolute project directory override" }
          },
          required: ["reviewId"],
          additionalProperties: false
        },
        async execute(args, execCtx) {
          const reviewId = typeof args.reviewId === "string" ? args.reviewId.trim() : "";
          if (!isValidReviewId(reviewId)) {
            return jsonResult({ error: `Invalid reviewId "${reviewId}".` });
          }
          const format = args.format === void 0 ? "html" : args.format === "html" || args.format === "markdown" ? args.format : null;
          if (!format) {
            return jsonResult({ error: 'format must be "html" or "markdown".' });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const review = readReview(projectDir, reviewId);
          if (!review) {
            return jsonResult({ error: `Review "${reviewId}" not found for project "${projectDir}".` });
          }
          const ext = format === "html" ? "html" : "md";
          let targetPath;
          try {
            targetPath = resolveSafeExportPath(projectDir, review.id, ext, args.outputPath);
          } catch (err) {
            return jsonResult({ error: err instanceof Error ? err.message : "Invalid outputPath." });
          }
          const files = await tryReadClassifiedDiffs(projectDir, review);
          const content = format === "html" ? exportReviewToHtml(review, files, { projectName: path3.basename(projectDir) }) : exportReviewToMarkdown(review, files);
          writeTextAtomic(targetPath, content);
          return jsonResult({
            reviewId: review.id,
            format,
            outputPath: targetPath,
            filename: `${review.id}.${ext}`,
            bytes: Buffer.byteLength(content, "utf8")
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
function resolveSafeExportPath(projectDir, reviewId, ext, rawOutputPath) {
  if (typeof rawOutputPath !== "string" || !rawOutputPath.trim()) {
    return getExportFilePath(projectDir, reviewId, ext);
  }
  const candidate = rawOutputPath.trim();
  if (candidate.includes("\0") || path3.isAbsolute(candidate) || candidate.startsWith("/") || candidate.startsWith("\\") || /^[A-Za-z]:/.test(candidate)) {
    throw new Error("outputPath must be a safe project-relative file path.");
  }
  const normalized = normalizeRelPath2(candidate);
  const segs = normalized.split("/").filter(Boolean);
  if (segs.length === 0 || segs.some((seg) => seg === ".." || seg === ".") || segs[0]?.toLowerCase() === ".git") {
    throw new Error("outputPath cannot escape the project directory or target .git.");
  }
  const resolvedRoot = path3.resolve(projectDir);
  const resolvedTarget = path3.resolve(resolvedRoot, normalized);
  if (!resolvedTarget.startsWith(`${resolvedRoot}${path3.sep}`)) {
    throw new Error("outputPath escapes projectDir.");
  }
  const realRoot = fs3.existsSync(resolvedRoot) ? fs3.realpathSync(resolvedRoot) : resolvedRoot;
  let cursor = path3.dirname(resolvedTarget);
  while (!fs3.existsSync(cursor)) {
    const parent = path3.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  const realParent = fs3.realpathSync(cursor);
  if (realParent !== realRoot && !realParent.startsWith(`${realRoot}${path3.sep}`)) {
    throw new Error("outputPath resolves outside projectDir via symlink.");
  }
  if (fs3.existsSync(resolvedTarget)) {
    const stat = fs3.lstatSync(resolvedTarget);
    if (stat.isSymbolicLink() || stat.isDirectory()) {
      throw new Error("outputPath cannot overwrite a symlink or directory.");
    }
    const realTarget = fs3.realpathSync(resolvedTarget);
    if (!realTarget.startsWith(`${realRoot}${path3.sep}`)) {
      throw new Error("outputPath resolves outside projectDir via symlink.");
    }
  }
  return resolvedTarget;
}
function writeTextAtomic(filePath, content) {
  fs3.mkdirSync(path3.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}-${crypto2.randomBytes(4).toString("hex")}`;
  fs3.writeFileSync(tempPath, content, "utf8");
  fs3.renameSync(tempPath, filePath);
}
async function tryReadClassifiedDiffs(projectDir, review) {
  if (review.mode === "explain" || !review.baseRef?.trim()) return void 0;
  if (!isValidGitRef(review.baseRef) || !isValidGitRef(review.headRef)) return void 0;
  try {
    const parsed = await getReviewDiff(projectDir, review.baseRef, review.headRef);
    const gitAttributes = loadGitAttributeOverrides(projectDir);
    return buildClassifiedDiffs(parsed, review.hunkOverrides, gitAttributes);
  } catch {
    return void 0;
  }
}
var index_default = whiteboardPlugin;
export {
  index_default as default
};
