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
  code;
  params;
  constructor(message, code, params) {
    super(message);
    this.name = "BadRequestError";
    this.code = code;
    if (params) this.params = params;
  }
};
var PathTraversalError = class extends Error {
  status = 403;
  code;
  params;
  constructor(message, code, params) {
    super(message);
    this.name = "PathTraversalError";
    this.code = code;
    if (params) this.params = params;
  }
};
var NotFoundError = class extends Error {
  status = 404;
  code;
  params;
  constructor(message, code, params) {
    super(message);
    this.name = "NotFoundError";
    this.code = code;
    if (params) this.params = params;
  }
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
    throw new PathTraversalError("Invalid relative file path.", "INVALID_FILE_PATH");
  }
  const root = path.resolve(projectDir);
  const resolved = path.resolve(root, relPath);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!resolved.startsWith(rootPrefix)) {
    throw new PathTraversalError("Path escapes project directory.", "PATH_ESCAPES_PROJECT");
  }
  try {
    const realRoot = fs.realpathSync(root);
    const realTarget = fs.realpathSync(resolved);
    const realPrefix = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
    if (!realTarget.startsWith(realPrefix)) {
      throw new PathTraversalError("Symlink target escapes project directory.", "SYMLINK_ESCAPES_PROJECT");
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
    throw new BadRequestError(`Invalid baseRef "${baseRef}".`, "INVALID_BASE_REF", { ref: baseRef });
  }
  if (!isValidGitRef(headRef)) {
    throw new BadRequestError(`Invalid headRef "${headRef}".`, "INVALID_HEAD_REF", { ref: headRef });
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
      throw new NotFoundError(`File not found: ${relPath}`, "FILE_NOT_FOUND", { path: relPath });
    }
    if (code === "EISDIR") {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, "NOT_REGULAR_FILE", { path: relPath });
    }
    throw err;
  }
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, "NOT_REGULAR_FILE", { path: relPath });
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

// src/shared/i18n.ts
var EN = {
  "common.noProject": "No project",
  "common.refresh": "Refresh",
  "common.close": "Close",
  "common.askAgent": "Ask Agent",
  "time.justNow": "just now",
  "time.minutesAgo": "{n}m ago",
  "time.hoursAgo": "{n}h ago",
  "time.daysAgo": "{n}d ago",
  "status.nudging": "{count} logic file{s} changed (+{add}/-{del} vs {base}) \u2014 no review for this commit yet",
  "status.fresh": "Reviewed \u2022 {head} up to date",
  "status.changedVsBase": "{logic} logic / {total} file{s} changed vs {base}",
  "status.ready": "Ready to draft a review or explain a flow",
  "toast.promptDrafted": "Drafted Whiteboard review prompt in the chat box.",
  "toast.smallModelFailed": "Small Model failed: {error}",
  "toast.quickDraftSaved": "Quick Draft review saved from Small Model.",
  "toast.hunkSummarySaved": "Saved Small Model summary for {filePath}.",
  "toast.contextSent": "Sent context to chat composer \u2014 review and press Send.",
  "toast.verifyNode": "Verify {label}",
  "toast.decisionTitle": "Decision: {title}",
  "toast.promptInserted": "Inserted branch review prompt into chat composer.",
  "toast.noChangedFiles": "No changed files found between {base} and {head}.",
  "toast.quickDraftCreatedTruncated": "Quick Draft created ({included}/{total} files fit Small Model budget).",
  "toast.quickDraftCreated": "Quick Draft created from {base}...{head}.",
  "toast.liveLoopEnabled": "Live Loop decision tracking enabled for {project}.",
  "toast.liveLoopCleared": "Cleared Live Loop instruction for {project} (On Demand mode).",
  "toast.instructionsRejected": 'Could not apply workspace instruction: host rejected workspace instructions update. Approve "instructions" in Settings \u2192 Extensions.',
  "toast.instructionsWarning": 'Could not apply workspace instruction: {warning}. Approve "instructions" in Settings \u2192 Extensions.',
  "toast.summarizeAdded": "Added {count} pseudocode summary item(s) for {filePath}.",
  "toast.refreshPromptInserted": "Inserted review refresh prompt into chat composer.",
  "toast.unexplainedFileTitle": "Unexplained file: {filePath}",
  "toast.explainFlowPromptInserted": "Inserted data-flow walkthrough prompt into chat composer \u2014 press Send to watch it draw.",
  "toast.copiedMarkdown": "Copied Markdown + Mermaid review to clipboard.",
  "toast.copyMarkdownFailed": "Could not access clipboard \u2014 use Export \u2192 Save Markdown (.md) instead.",
  "toast.exportSaved": "Saved {filename} ({sizeKb} KB) to {outputPath}",
  "toast.exportSavedTruncated": "Saved {filename} ({sizeKb} KB) to ...{tail}",
  "settings.postTurn": "Post-turn:",
  "settings.modeOff": "Off",
  "settings.modeNudge": "Nudge",
  "settings.modeAutoDraft": "Auto Draft",
  "settings.minLogicFiles": "Min logic files:",
  "settings.decisions": "Decisions:",
  "settings.onDemand": "On Demand",
  "settings.liveLoop": "Live Loop",
  "settings.decisionTrackingTitle": "Choose whether decisions are logged only on Review in Chat (On Demand) or mid-session via workspace instructions (Live Loop)",
  "settings.decisionsHint": "Known limitation: Quick Draft (Small Model) only reads git diff and cannot capture decisions \u2014 use Review in Chat or Live Loop.",
  "settings.done": "Done",
  "settings.language": "Language",
  "settings.localeAuto": "Auto",
  "settings.localeZh": "\u7B80\u4F53\u4E2D\u6587",
  "settings.localeEn": "English",
  "settings.button": "Settings",
  "settings.title": "Configure post-turn review automation and Live Loop decision tracking",
  "export.title": "Export review as Markdown or self-contained interactive HTML",
  "export.button": "Export",
  "export.saving": "Saving\u2026",
  "export.copyMarkdown": "Copy Markdown",
  "export.copyMarkdownDesc": "Paste into a PR / MR description or comment",
  "export.saveMarkdown": "Save Markdown (.md)",
  "export.saveMarkdownDesc": "Saves to Whiteboard exports/ & offers Copy Path",
  "export.saveHtml": "Save Interactive HTML (.html)",
  "export.saveHtmlDesc": "Saves standalone viewer to exports/ for PR / MR Artifacts",
  "review.backToReviews": "\u2190 Reviews",
  "review.switchProjectTitle": "Switch project workspace",
  "review.staleTitle": "Recorded HEAD {recorded} \u2192 current {current}. Click to draft a refresh prompt.",
  "review.staleRefreshCount": "Stale (+{count}) \u2022 Refresh",
  "review.staleRefresh": "Stale \u2022 Refresh",
  "review.viewModeTitle": "Switch between Swimlane and Graph views",
  "review.viewSwimlane": "Swimlane",
  "review.viewGraph": "Graph",
  "review.densityTitle": "Switch diagram spacing density",
  "review.densityCompact": "Compact",
  "review.densityWide": "Wide",
  "review.tabCanvas": "Canvas",
  "review.tabWalkthrough": "Walkthrough",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "Decisions ({count})",
  "review.autonomousCount": "{count} agent-autonomous decision(s)",
  "review.drawerToggleTitleHide": "Expand diagram to full width",
  "review.drawerToggleTitleShow": "Show side drawer",
  "review.hideDrawer": "Hide Drawer",
  "review.showDrawer": "Show Drawer",
  "list.openProjectHint": "Open a project workspace to browse Whiteboard reviews.",
  "list.emptyTitle": "No reviews in this project yet",
  "list.emptyHint": "Ask your agent to map branch changes onto a visual Whiteboard review.",
  "list.explainChanges": "Explain changes in Whiteboard",
  "list.explainPrefix": "Explain",
  "list.diagrams_one": "{count} diagram",
  "list.diagrams_many": "{count} diagrams",
  "list.decisions_one": "{count} decision",
  "list.decisions_many": "{count} decisions",
  "list.explainPlaceholder": "Explain a data flow\u2026",
  "list.explainButton": "Explain",
  "tags.viewByProject": "By Project",
  "tags.viewByTags": "By Tags",
  "tags.viewToggleTitle": "Switch between project view and tag view",
  "tags.groupBy": "Group by",
  "tags.groupAuto": "Auto",
  "tags.groupHint": 'Auto picks "task" when present, otherwise the kind with the most tagged reviews. Reviews without a tag of the selected kind appear under Unassigned.',
  "tags.currentOnly": "Only current {tag}",
  "tags.currentTitle": "Show only reviews tagged with the current directory default tag",
  "tags.currentBadge": "\u25CF Current",
  "tags.unassigned": "Unassigned {kind} ({count})",
  "tags.unassignedNote": "Reviews without a {kind} tag",
  "tags.unassignedAll": "Unassigned ({count})",
  "tags.unassignedAllNote": "No tags yet. Add tags with \uFF0B on a card and reviews will be grouped by tag automatically.",
  "tags.groupStats": "{count} reviews \xB7 across {projects} projects",
  "tags.filtering": "Filtering:",
  "tags.clearFilter": "Clear filter",
  "tags.clearAll": "Clear filters & search",
  "tags.emptyTitle": "No matching reviews",
  "tags.emptySub": "No reviews match the current tag filter, search query, or current-only filter. Try clearing them.",
  "tags.emptyNoTags": "No tagged reviews yet",
  "tags.emptyNoTagsHint": "Create a review with tags, or add tags from the By Tags view after creating one.",
  "tags.loadFailed": "Failed to load reviews: {error}",
  "tags.searchPlaceholder": "Search titles\u2026",
  "tags.addPlaceholder": "kind:value, press Enter to add",
  "tags.addButton": "Add",
  "tags.addHint": "Lowercase kind + colon + value, e.g. pr:12, repo:demo",
  "tags.invalidFormat": "Invalid format: expected kind:value.",
  "tags.duplicate": "Tag already exists.",
  "tags.limit": "A review can have at most {max} tags.",
  "tags.saved": "Saved",
  "tags.saveFailed": "Failed to save tags: {error}",
  "tags.removeTitle": "Remove tag {tag}",
  "tags.noTagsOnReview": "No tags",
  "tags.reviewsPane": "Reviews",
  "tags.collapseList": "Collapse list",
  "tags.expandList": "Expand list",
  "tags.collapseGroup": "Collapse group",
  "tags.expandGroup": "Expand group",
  "tags.loading": "Loading reviews\u2026",
  "tags.projectPill": "Project:",
  "explain.placeholder": 'What data flow should the agent draw? (e.g. "cost-centre handover flow")',
  "explain.draftPrompt": "Draft Prompt",
  "explain.cancel": "Cancel",
  "explain.explainFlow": "Explain Flow",
  "explain.quickDraftTitle": "Generate a draft review from git diff using OpenChamber's Small Model (known limitation: git diff only \u2014 does not capture chat decisions)",
  "explain.drafting": "Drafting\u2026",
  "explain.quickDraft": "Quick Draft",
  "explain.reviewInChat": "Review in Chat",
  "explain.muteTitle": "Mute nudge highlight for this commit",
  "explain.mute": "Mute",
  "canvas.noDiagrams": "This review has no diagrams yet.",
  "canvas.noDiagramsTitle": "No Whiteboard diagrams yet",
  "canvas.noDiagramsTitleFor": "No Whiteboard diagrams yet for {project}",
  "canvas.emptyHint": "Ask your OpenCode agent to explain how a data flow works on any branch, or review branch changes with code-anchored diagrams.",
  "canvas.openWorkspaceHint": "Open a project workspace in OpenChamber to inspect Whiteboard reviews.",
  "canvas.explainPlaceholder": 'Explain data flow for\u2026 (e.g. "handover dialog")',
  "canvas.explainDataFlow": "Explain Data Flow",
  "canvas.quickDraftTitle": "Generate a draft review directly using OpenChamber's Small Model (known limitation: git diff only \u2014 does not capture chat decisions)",
  "canvas.draftingReview": "Drafting Review\u2026",
  "canvas.quickDraftSmallModel": "Quick Draft (Small Model)",
  "canvas.reviewBranchDiffChat": "Review Branch Diff (Chat)",
  "canvas.resizeTitle": "Drag to resize canvas and drawer",
  "canvas.layoutFailed": "Failed to lay out diagram: {message}",
  "canvas.prev": "Prev",
  "canvas.next": "Next",
  "canvas.start": "Start",
  "canvas.reset": "Reset",
  "canvas.walkthroughSteps": "Walkthrough ({count} steps)",
  "canvas.stepProgress": "Step {index}/{total}",
  "canvas.stepProgressLabel": "Step {index}/{total}: {label}",
  "canvas.stepLabel": "Step {n}",
  "canvas.askAgent": "Ask Agent",
  "canvas.askAgentTitle": "Ask OpenCode agent about this node",
  "canvas.sequenceNoParticipants": "This sequence diagram has no participants yet.",
  "canvas.sequenceNoMessages": "No sequence messages recorded in this diagram yet.",
  "nodeKind.service": "Service",
  "nodeKind.component": "Component",
  "nodeKind.database": "Database",
  "nodeKind.actor": "Actor",
  "nodeKind.function": "Function",
  "nodeKind.entity": "Entity",
  "changeStatus.added": "added",
  "changeStatus.modified": "modified",
  "changeStatus.deleted": "deleted",
  "changeStatus.unchanged": "unchanged",
  "severity.security": "SECURITY",
  "severity.breaking": "BREAKING",
  "severity.warning": "WARNING",
  "severity.info": "NOTE",
  "category.logic": "logic",
  "category.test": "test",
  "category.docs": "docs",
  "category.config": "config",
  "category.generated": "generated",
  "importance.high": "high",
  "importance.medium": "medium",
  "importance.low": "low",
  "autonomy.agent-autonomous": "agent-autonomous",
  "autonomy.user-directed": "user-directed",
  "diff.verifiedCount": "Verified {verified}/{total} logic",
  "diff.foldedNonLogic": "{count} non-logic folded",
  "diff.unexplainedCount": "{count} unexplained",
  "diff.verifyLogic": "Verify Logic",
  "diff.reset": "Reset",
  "diff.lensesLabel": "LENSES",
  "diff.lensAll": "All ({count})",
  "diff.filterAll": "All",
  "diff.filterLogic": "Logic Only",
  "diff.filterUnexplained": "Unexplained",
  "diff.filterTests": "Tests",
  "diff.filterDocs": "Docs",
  "diff.filterOther": "Other",
  "diff.searchPlaceholder": "Filter file or symbol (/)",
  "diff.loading": "Loading git diff...",
  "diff.emptyNoChanges": "No file changes found for this branch comparison.",
  "diff.emptyNoMatch": "No changed files match the selected filter.",
  "diff.verifiedTitleOn": "Marked as verified (click to unmark)",
  "diff.verifiedTitleOff": "Mark file as verified",
  "diff.highlightTitle": "Highlight diagram nodes and edges referencing this file",
  "diff.canvas": "Canvas",
  "diff.unexplainedTitle": "Modified logic file has no anchor in diagrams, decisions, or pseudocode summaries",
  "diff.unexplainedBadge": "unexplained",
  "diff.overrides_one": "{count} summary",
  "diff.overrides_many": "{count} summaries",
  "diff.notReferenced": "Not referenced in any diagram node, edge, or decision.",
  "diff.symbolTitle": "{kind} {symbol} (lines {start}-{end}, {source})",
  "diff.pseudocodeSummary": "PSEUDOCODE SUMMARY",
  "diff.resummarizeTitle": "Re-generate pseudocode summary using OpenChamber's Small Model",
  "diff.summarizing": "Summarizing\u2026",
  "diff.resummarize": "Re-summarize",
  "diff.hideRawDiff": "Hide Raw Diff",
  "diff.showRawDiff": "Show Raw Diff",
  "diff.noPseudocode": "No pseudocode summary yet.",
  "diff.summarizeTitle": "Summarize changed functions/hunks using OpenChamber's Small Model",
  "diff.summarizeSmallModel": "Summarize (Small Model)",
  "diff.binaryOrEmpty": "Binary or empty diff ({status})",
  "decisions.all": "All",
  "decisions.agentAutonomous": "Agent-Autonomous",
  "decisions.userDirected": "User-Directed",
  "decisions.emptyHint": 'No decisions logged for this review yet. Known limitation: Quick Draft (Small Model) only reads git diff and cannot capture decisions. Run "Review in Chat" in the coding session or enable Settings \u2192 Decisions: Live Loop so the agent records autonomous vs user-directed choices via whiteboard_add_decision.',
  "decisions.emptyFilter": "No decisions match this filter.",
  "decisions.alternatives": "Alternatives considered:",
  "decisions.askAgent": "Ask Agent About This",
  "flow.overview": "OVERVIEW",
  "flow.steps": "FLOW STEPS ({count})",
  "flow.anchoredComponents": "ANCHORED COMPONENTS ({count})",
  "snippet.anchoredCode": "Anchored Code",
  "snippet.viewInDiff": "View in Diff",
  "snippet.close": "Close",
  "snippet.loading": "Loading file snippet...",
  "callouts.title": "Callouts & Risks ({n})",
  "md.title": "# Whiteboard Review: {summary}",
  "md.scope": "- **Scope:** {scope}{shaNote}",
  "md.reviewId": "- **Review ID:** `{id}`",
  "md.updated": "- **Updated:** {updatedAt}",
  "md.parentReview": "- **Parent Stack Review:** `{parentId}`",
  "md.calloutsHeading": "## Callouts & Risks",
  "md.diagramsHeading": "## Diagrams",
  "md.decisionsHeading": "## Decisions",
  "md.changedFilesHeading": "## Changed Files",
  "md.otherChangedFilesHeading": "### Other Changed Files",
  "md.tableHeader": "| File | Category | Diff |",
  "md.rationale": "Rationale: {text}",
  "md.alternatives": "Alternatives considered: {text}",
  "md.explainFlow": "Explain Flow",
  "md.step": "step",
  "wb.untitled": "Whiteboard Review",
  "wb.explainFlow": "Explain Flow",
  "wb.updated": "Updated {time} UTC",
  "wb.toggleTheme": "Toggle Theme",
  "wb.filesSummary": "{files} files ({logic} logic, +{add}/-{del})",
  "wb.calloutsCount": "{count} callouts",
  "wb.decisionsCount": "{count} decisions",
  "wb.sessionReviewed": "Session reviewed {verified}/{total} logic",
  "wb.unexplainedFilter": "Unexplained ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Fit ({percent}%)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "Selected anchor: {anchor}",
  "wb.clear": "Clear",
  "wb.calloutsTitle": "Callouts & Risks ({count})",
  "wb.severity.security": "SECURITY",
  "wb.severity.breaking": "BREAKING",
  "wb.severity.warning": "WARNING",
  "wb.severity.info": "INFO",
  "wb.decisionsTitle": "Decision Log ({count})",
  "wb.decisionsAll": "All ({count})",
  "wb.autonomyAgentTab": "Agent-Autonomous",
  "wb.autonomyUserTab": "User-Directed",
  "wb.autonomy.agent-autonomous": "agent-autonomous",
  "wb.autonomy.user-directed": "user-directed",
  "wb.alternatives": "Alternatives considered:",
  "wb.changedFilesTitle": "Changed Files ({count})",
  "wb.searchPlaceholder": "Filter file or symbol (/)",
  "wb.lenses": "Lenses:",
  "wb.all": "All",
  "wb.filesAll": "All ({count})",
  "wb.filterLogic": "Logic Only",
  "wb.filterTests": "Tests",
  "wb.filterDocs": "Docs",
  "wb.noMatch": "No files match the current filter.",
  "wb.markReviewed": "Mark reviewed in this session",
  "wb.unexplainedBadge": "unexplained",
  "wb.showSummary": "Show Summary",
  "wb.showRawDiff": "Show Raw Diff",
  "wb.importance.high": "HIGH",
  "wb.importance.medium": "MEDIUM",
  "wb.importance.low": "LOW",
  "wb.nodeKind.service": "SERVICE",
  "wb.nodeKind.component": "COMPONENT",
  "wb.nodeKind.database": "DATABASE",
  "wb.nodeKind.actor": "ACTOR",
  "wb.nodeKind.function": "FUNCTION",
  "wb.nodeKind.entity": "ENTITY",
  "wb.changeStatus.added": "ADDED",
  "wb.changeStatus.modified": "MODIFIED",
  "wb.changeStatus.deleted": "DELETED",
  "wb.changeStatus.unchanged": "UNCHANGED",
  "serviceClient.noService": "Whiteboard local service is not approved yet. Enable it in Settings \u2192 Extensions.",
  "serviceClient.disabled": "Whiteboard extension is disabled in Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "Invalid JSON from service ({status}).",
  "serviceClient.httpStatus": "Service returned HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "Request body too large.",
  "serviceError.DIR_REQUIRED": 'Missing required "dir" query parameter.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Project directory not found: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Invalid integer parameter "{value}".',
  "serviceError.BODY_INVALID_JSON": "Request body must be valid JSON.",
  "serviceError.BODY_NOT_OBJECT": "Request body must be a JSON object.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" must be an array.',
  "serviceError.UNAUTHORIZED": "Unauthorized",
  "serviceError.INVALID_SESSION_EVENT": "Invalid session event payload.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking must be "on-demand" or "live-loop".',
  "serviceError.INVALID_BASE_REF": 'Invalid baseRef "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Invalid headRef "{ref}".',
  "serviceError.SUMMARY_REQUIRED": 'Review "summary" is required.',
  "serviceError.INVALID_REVIEW_ID": 'Invalid reviewId "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": 'Review "{reviewId}" not found.',
  "serviceError.NO_VALID_OVERRIDES": "No valid hunk overrides provided.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format must be "html" or "markdown".',
  "serviceError.NOT_FOUND": "Not found",
  "serviceError.INTERNAL_ERROR": "Internal server error",
  "serviceError.INVALID_FILE_PATH": "Invalid relative file path.",
  "serviceError.PATH_ESCAPES_PROJECT": "Path escapes project directory.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "Symlink target escapes project directory.",
  "serviceError.FILE_NOT_FOUND": "File not found: {path}",
  "serviceError.NOT_REGULAR_FILE": "Target is not a regular file: {path}",
  "serviceError.INVALID_TAGS": "Invalid tags."
};
var ZH = {
  "common.noProject": "\u65E0\u9879\u76EE",
  "common.refresh": "\u5237\u65B0",
  "common.close": "\u5173\u95ED",
  "common.askAgent": "\u8BE2\u95EE\u667A\u80FD\u4F53",
  "time.justNow": "\u521A\u521A",
  "time.minutesAgo": "{n} \u5206\u949F\u524D",
  "time.hoursAgo": "{n} \u5C0F\u65F6\u524D",
  "time.daysAgo": "{n} \u5929\u524D",
  "status.nudging": "{count} \u4E2A\u903B\u8F91\u6587\u4EF6\u5DF2\u53D8\u66F4\uFF08+{add}/-{del}\uFF0C\u5BF9\u6BD4 {base}\uFF09\u2014 \u8BE5\u63D0\u4EA4\u5C1A\u65E0\u8BC4\u5BA1",
  "status.fresh": "\u5DF2\u8BC4\u5BA1 \u2022 {head} \u4E3A\u6700\u65B0",
  "status.changedVsBase": "{logic} \u4E2A\u903B\u8F91\u6587\u4EF6 / {total} \u4E2A\u6587\u4EF6\u5DF2\u53D8\u66F4\uFF08\u5BF9\u6BD4 {base}\uFF09",
  "status.ready": "\u53EF\u8D77\u8349\u8BC4\u5BA1\u6216\u8BF4\u660E\u6570\u636E\u6D41",
  "toast.promptDrafted": "\u5DF2\u5728\u804A\u5929\u8F93\u5165\u6846\u4E2D\u8D77\u8349\u767D\u677F\u8BC4\u5BA1\u63D0\u793A\u8BCD\u3002",
  "toast.smallModelFailed": "Small Model \u5931\u8D25\uFF1A{error}",
  "toast.quickDraftSaved": "\u5DF2\u901A\u8FC7 Small Model \u4FDD\u5B58\u5FEB\u901F\u8349\u7A3F\u8BC4\u5BA1\u3002",
  "toast.hunkSummarySaved": "\u5DF2\u4E3A {filePath} \u4FDD\u5B58 Small Model \u6458\u8981\u3002",
  "toast.contextSent": "\u5DF2\u5C06\u4E0A\u4E0B\u6587\u53D1\u9001\u5230\u804A\u5929\u8F93\u5165\u6846 \u2014 \u8BF7\u68C0\u67E5\u540E\u6309\u53D1\u9001\u3002",
  "toast.verifyNode": "\u6838\u5B9E {label}",
  "toast.decisionTitle": "\u51B3\u7B56\uFF1A{title}",
  "toast.promptInserted": "\u5DF2\u5C06\u5206\u652F\u8BC4\u5BA1\u63D0\u793A\u8BCD\u63D2\u5165\u804A\u5929\u8F93\u5165\u6846\u3002",
  "toast.noChangedFiles": "\u5728 {base} \u4E0E {head} \u4E4B\u95F4\u672A\u627E\u5230\u53D8\u66F4\u6587\u4EF6\u3002",
  "toast.quickDraftCreatedTruncated": "\u5DF2\u521B\u5EFA\u5FEB\u901F\u8349\u7A3F\uFF08{included}/{total} \u4E2A\u6587\u4EF6\u7B26\u5408 Small Model \u9884\u7B97\uFF09\u3002",
  "toast.quickDraftCreated": "\u5DF2\u6839\u636E {base}...{head} \u521B\u5EFA\u5FEB\u901F\u8349\u7A3F\u3002",
  "toast.liveLoopEnabled": "\u5DF2\u4E3A {project} \u542F\u7528\u5B9E\u65F6\u5FAA\u73AF\u51B3\u7B56\u8DDF\u8E2A\u3002",
  "toast.liveLoopCleared": "\u5DF2\u6E05\u9664 {project} \u7684\u5B9E\u65F6\u5FAA\u73AF\u6307\u4EE4\uFF08\u6309\u9700\u6A21\u5F0F\uFF09\u3002",
  "toast.instructionsRejected": '\u65E0\u6CD5\u5E94\u7528\u5DE5\u4F5C\u533A\u6307\u4EE4\uFF1A\u4E3B\u8FDB\u7A0B\u62D2\u7EDD\u4E86\u5DE5\u4F5C\u533A\u6307\u4EE4\u66F4\u65B0\u3002\u8BF7\u5728 \u8BBE\u7F6E \u2192 \u6269\u5C55 \u4E2D\u6279\u51C6 "instructions"\u3002',
  "toast.instructionsWarning": '\u65E0\u6CD5\u5E94\u7528\u5DE5\u4F5C\u533A\u6307\u4EE4\uFF1A{warning}\u3002\u8BF7\u5728 \u8BBE\u7F6E \u2192 \u6269\u5C55 \u4E2D\u6279\u51C6 "instructions"\u3002',
  "toast.summarizeAdded": "\u5DF2\u4E3A {filePath} \u6DFB\u52A0 {count} \u6761\u4F2A\u4EE3\u7801\u6458\u8981\u3002",
  "toast.refreshPromptInserted": "\u5DF2\u5C06\u8BC4\u5BA1\u5237\u65B0\u63D0\u793A\u8BCD\u63D2\u5165\u804A\u5929\u8F93\u5165\u6846\u3002",
  "toast.unexplainedFileTitle": "\u672A\u5F15\u7528\u6587\u4EF6\uFF1A{filePath}",
  "toast.explainFlowPromptInserted": "\u5DF2\u5C06\u6570\u636E\u6D41\u8BB2\u89E3\u63D0\u793A\u8BCD\u63D2\u5165\u804A\u5929\u8F93\u5165\u6846 \u2014 \u6309\u53D1\u9001\u5373\u53EF\u67E5\u770B\u7ED8\u5236\u3002",
  "toast.copiedMarkdown": "\u5DF2\u5C06 Markdown + Mermaid \u8BC4\u5BA1\u590D\u5236\u5230\u526A\u8D34\u677F\u3002",
  "toast.copyMarkdownFailed": "\u65E0\u6CD5\u8BBF\u95EE\u526A\u8D34\u677F \u2014 \u8BF7\u6539\u7528 \u5BFC\u51FA \u2192 \u4FDD\u5B58 Markdown\uFF08.md\uFF09\u3002",
  "toast.exportSaved": "\u5DF2\u4FDD\u5B58 {filename}\uFF08{sizeKb} KB\uFF09\u81F3 {outputPath}",
  "toast.exportSavedTruncated": "\u5DF2\u4FDD\u5B58 {filename}\uFF08{sizeKb} KB\uFF09\u81F3 ...{tail}",
  "settings.postTurn": "\u8F6E\u540E\uFF1A",
  "settings.modeOff": "\u5173\u95ED",
  "settings.modeNudge": "\u63D0\u793A",
  "settings.modeAutoDraft": "\u81EA\u52A8\u8349\u7A3F",
  "settings.minLogicFiles": "\u6700\u5C11\u903B\u8F91\u6587\u4EF6\u6570\uFF1A",
  "settings.decisions": "\u51B3\u7B56\uFF1A",
  "settings.onDemand": "\u6309\u9700",
  "settings.liveLoop": "\u5B9E\u65F6\u5FAA\u73AF",
  "settings.decisionTrackingTitle": "\u9009\u62E9\u4EC5\u5728\u201C\u5728\u804A\u5929\u4E2D\u8BC4\u5BA1\u201D\u65F6\u8BB0\u5F55\u51B3\u7B56\uFF08\u6309\u9700\uFF09\uFF0C\u8FD8\u662F\u5728\u4F1A\u8BDD\u4E2D\u901A\u8FC7\u5DE5\u4F5C\u533A\u6307\u4EE4\u8BB0\u5F55\uFF08\u5B9E\u65F6\u5FAA\u73AF\uFF09",
  "settings.decisionsHint": "\u5DF2\u77E5\u9650\u5236\uFF1A\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09\u53EA\u8BFB\u53D6 git diff\uFF0C\u65E0\u6CD5\u8BB0\u5F55\u51B3\u7B56 \u2014 \u8BF7\u4F7F\u7528\u201C\u5728\u804A\u5929\u4E2D\u8BC4\u5BA1\u201D\u6216\u5B9E\u65F6\u5FAA\u73AF\u3002",
  "settings.done": "\u5B8C\u6210",
  "settings.language": "\u8BED\u8A00",
  "settings.localeAuto": "\u81EA\u52A8",
  "settings.localeZh": "\u7B80\u4F53\u4E2D\u6587",
  "settings.localeEn": "English",
  "settings.button": "\u8BBE\u7F6E",
  "settings.title": "\u914D\u7F6E\u8F6E\u540E\u8BC4\u5BA1\u81EA\u52A8\u5316\u548C\u5B9E\u65F6\u5FAA\u73AF\u51B3\u7B56\u8DDF\u8E2A",
  "export.title": "\u5C06\u8BC4\u5BA1\u5BFC\u51FA\u4E3A Markdown \u6216\u81EA\u5305\u542B\u4EA4\u4E92\u5F0F HTML",
  "export.button": "\u5BFC\u51FA",
  "export.saving": "\u4FDD\u5B58\u4E2D\u2026",
  "export.copyMarkdown": "\u590D\u5236 Markdown",
  "export.copyMarkdownDesc": "\u7C98\u8D34\u5230 PR / MR \u63CF\u8FF0\u6216\u8BC4\u8BBA\u4E2D",
  "export.saveMarkdown": "\u4FDD\u5B58 Markdown\uFF08.md\uFF09",
  "export.saveMarkdownDesc": "\u4FDD\u5B58\u5230 Whiteboard exports/ \u5E76\u63D0\u4F9B\u590D\u5236\u8DEF\u5F84",
  "export.saveHtml": "\u4FDD\u5B58\u4EA4\u4E92\u5F0F HTML\uFF08.html\uFF09",
  "export.saveHtmlDesc": "\u5C06\u72EC\u7ACB\u67E5\u770B\u5668\u4FDD\u5B58\u5230 exports/\uFF0C\u7528\u4E8E PR / MR \u9644\u4EF6",
  "review.backToReviews": "\u2190 \u8BC4\u5BA1\u5217\u8868",
  "review.switchProjectTitle": "\u5207\u6362\u9879\u76EE\u5DE5\u4F5C\u533A",
  "review.staleTitle": "\u8BB0\u5F55\u7684 HEAD {recorded} \u2192 \u5F53\u524D {current}\u3002\u70B9\u51FB\u8D77\u8349\u5237\u65B0\u63D0\u793A\u8BCD\u3002",
  "review.staleRefreshCount": "\u5DF2\u8FC7\u671F\uFF08+{count}\uFF09\u2022 \u5237\u65B0",
  "review.staleRefresh": "\u5DF2\u8FC7\u671F \u2022 \u5237\u65B0",
  "review.viewModeTitle": "\u5728\u6CF3\u9053\u89C6\u56FE\u4E0E\u56FE\u89C6\u56FE\u4E4B\u95F4\u5207\u6362",
  "review.viewSwimlane": "\u6CF3\u9053",
  "review.viewGraph": "\u56FE",
  "review.densityTitle": "\u5207\u6362\u56FE\u793A\u95F4\u8DDD\u5BC6\u5EA6",
  "review.densityCompact": "\u7D27\u51D1",
  "review.densityWide": "\u5BBD\u677E",
  "review.tabCanvas": "\u753B\u5E03",
  "review.tabWalkthrough": "\u8BB2\u89E3",
  "review.tabDiff": "\u5DEE\u5F02\uFF08{count}\uFF09",
  "review.tabDecisions": "\u51B3\u7B56\uFF08{count}\uFF09",
  "review.autonomousCount": "{count} \u4E2A\u667A\u80FD\u4F53\u81EA\u4E3B\u51B3\u7B56",
  "review.drawerToggleTitleHide": "\u5C06\u56FE\u793A\u5C55\u5F00\u5230\u5168\u5BBD",
  "review.drawerToggleTitleShow": "\u663E\u793A\u4FA7\u8FB9\u62BD\u5C49",
  "review.hideDrawer": "\u9690\u85CF\u62BD\u5C49",
  "review.showDrawer": "\u663E\u793A\u62BD\u5C49",
  "list.openProjectHint": "\u6253\u5F00\u9879\u76EE\u5DE5\u4F5C\u533A\u4EE5\u6D4F\u89C8 Whiteboard \u8BC4\u5BA1\u3002",
  "list.emptyTitle": "\u6B64\u9879\u76EE\u5C1A\u65E0\u8BC4\u5BA1",
  "list.emptyHint": "\u8BA9\u4F60\u7684\u667A\u80FD\u4F53\u628A\u5206\u652F\u53D8\u66F4\u6620\u5C04\u4E3A\u53EF\u89C6\u5316 Whiteboard \u8BC4\u5BA1\u3002",
  "list.explainChanges": "\u5728 Whiteboard \u4E2D\u8BF4\u660E\u53D8\u66F4",
  "list.explainPrefix": "\u8BF4\u660E",
  "list.diagrams_one": "{count} \u4E2A\u56FE\u793A",
  "list.diagrams_many": "{count} \u4E2A\u56FE\u793A",
  "list.decisions_one": "{count} \u6761\u51B3\u7B56",
  "list.decisions_many": "{count} \u6761\u51B3\u7B56",
  "list.explainPlaceholder": "\u8BF4\u660E\u6570\u636E\u6D41\u2026",
  "list.explainButton": "\u8BF4\u660E",
  "tags.viewByProject": "\u6309\u9879\u76EE",
  "tags.viewByTags": "\u6309\u6807\u7B7E",
  "tags.viewToggleTitle": "\u5728\u6309\u9879\u76EE\u89C6\u56FE\u4E0E\u6309\u6807\u7B7E\u89C6\u56FE\u4E4B\u95F4\u5207\u6362",
  "tags.groupBy": "\u5206\u7EC4\u4F9D\u636E",
  "tags.groupAuto": "\u81EA\u52A8",
  "tags.groupHint": "\u81EA\u52A8\uFF1A\u6709 task \u6807\u7B7E\u65F6\u6309 task \u5206\u7EC4\uFF0C\u5426\u5219\u9009\u5E26\u8BE5 kind \u6807\u7B7E\u7684\u8BC4\u5BA1\u6700\u591A\u7684 kind\uFF1B\u6CA1\u6709\u6240\u9009 kind \u6807\u7B7E\u7684\u8BC4\u5BA1\u5F52\u5165\u672A\u5F52\u5C5E\u3002",
  "tags.currentOnly": "\u53EA\u770B\u5F53\u524D {tag}",
  "tags.currentTitle": "\u53EA\u770B\u5E26\u5F53\u524D\u76EE\u5F55\u9ED8\u8BA4\u6807\u7B7E\u7684\u8BC4\u5BA1",
  "tags.currentBadge": "\u25CF \u5F53\u524D",
  "tags.unassigned": "\u672A\u5F52\u5C5E {kind}\uFF08{count}\uFF09",
  "tags.unassignedNote": "\u6CA1\u6709 {kind} \u6807\u7B7E\u7684\u8BC4\u5BA1",
  "tags.unassignedAll": "\u672A\u5F52\u5C5E\uFF08{count}\uFF09",
  "tags.unassignedAllNote": "\u8FD8\u6CA1\u6709\u4EFB\u4F55\u6807\u7B7E\uFF1B\u5728\u5361\u7247\u4E0A\u7528 \uFF0B \u52A0\u6807\u7B7E\u540E\u5373\u4F1A\u6309\u6807\u7B7E\u5206\u7EC4\u3002",
  "tags.groupStats": "{count} \u4EFD\u8BC4\u5BA1 \xB7 \u8DE8 {projects} \u4E2A\u9879\u76EE",
  "tags.filtering": "\u7B5B\u9009\u4E2D\uFF1A",
  "tags.clearFilter": "\u6E05\u9664\u7B5B\u9009",
  "tags.clearAll": "\u6E05\u9664\u7B5B\u9009\u4E0E\u641C\u7D22",
  "tags.emptyTitle": "\u6CA1\u6709\u5339\u914D\u7684\u8BC4\u5BA1",
  "tags.emptySub": "\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\uFF08\u6807\u7B7E\u7B5B\u9009 / \u53EA\u770B\u5F53\u524D / \u641C\u7D22\uFF09\u4E0B\u6CA1\u6709\u8BC4\u5BA1\uFF0C\u8BD5\u8BD5\u6E05\u9664\u540E\u91CD\u770B\u3002",
  "tags.emptyNoTags": "\u8FD8\u6CA1\u6709\u5E26\u6807\u7B7E\u7684\u8BC4\u5BA1",
  "tags.emptyNoTagsHint": "\u65B0\u5EFA\u5E26\u6807\u7B7E\u7684\u8BC4\u5BA1\uFF0C\u6216\u521B\u5EFA\u8BC4\u5BA1\u540E\u5728\u6309\u6807\u7B7E\u89C6\u56FE\u91CC\u6DFB\u52A0\u6807\u7B7E\u3002",
  "tags.loadFailed": "\u52A0\u8F7D\u8BC4\u5BA1\u5931\u8D25\uFF1A{error}",
  "tags.searchPlaceholder": "\u641C\u7D22\u6807\u9898\u2026",
  "tags.addPlaceholder": "kind:value\uFF0C\u56DE\u8F66\u6DFB\u52A0",
  "tags.addButton": "\u6DFB\u52A0",
  "tags.addHint": "\u5C0F\u5199 kind + \u5192\u53F7 + \u503C\uFF0C\u5982 pr:12\u3001repo:demo",
  "tags.invalidFormat": "\u683C\u5F0F\u65E0\u6548\uFF1A\u9700\u4E3A kind:value\uFF08kind \u5C0F\u5199\u5B57\u6BCD\u5F00\u5934\uFF09\u3002",
  "tags.duplicate": "\u8BE5\u6807\u7B7E\u5DF2\u5B58\u5728\u3002",
  "tags.limit": "\u6BCF\u4E2A\u8BC4\u5BA1\u6700\u591A {max} \u4E2A\u6807\u7B7E\u3002",
  "tags.saved": "\u5DF2\u4FDD\u5B58",
  "tags.saveFailed": "\u4FDD\u5B58\u6807\u7B7E\u5931\u8D25\uFF1A{error}",
  "tags.removeTitle": "\u5220\u9664\u6807\u7B7E {tag}",
  "tags.noTagsOnReview": "\u6682\u65E0\u6807\u7B7E",
  "tags.reviewsPane": "\u8BC4\u5BA1\u5217\u8868",
  "tags.collapseList": "\u6536\u8D77\u5217\u8868",
  "tags.expandList": "\u5C55\u5F00\u5217\u8868",
  "tags.collapseGroup": "\u6298\u53E0\u5206\u7EC4",
  "tags.expandGroup": "\u5C55\u5F00\u5206\u7EC4",
  "tags.loading": "\u6B63\u5728\u52A0\u8F7D\u8BC4\u5BA1\u2026",
  "tags.projectPill": "\u9879\u76EE\uFF1A",
  "explain.placeholder": "\u8BA9\u667A\u80FD\u4F53\u7ED8\u5236\u4EC0\u4E48\u6570\u636E\u6D41\uFF1F\uFF08\u4F8B\u5982\uFF1A\u201C\u6210\u672C\u4E2D\u5FC3\u4EA4\u63A5\u6D41\u7A0B\u201D\uFF09",
  "explain.draftPrompt": "\u8D77\u8349\u63D0\u793A\u8BCD",
  "explain.cancel": "\u53D6\u6D88",
  "explain.explainFlow": "\u8BF4\u660E\u6D41\u7A0B",
  "explain.quickDraftTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u6839\u636E git diff \u751F\u6210\u8349\u7A3F\u8BC4\u5BA1\uFF08\u5DF2\u77E5\u9650\u5236\uFF1A\u53EA\u8BFB\u53D6 git diff \u2014 \u4E0D\u8BB0\u5F55\u804A\u5929\u51B3\u7B56\uFF09",
  "explain.drafting": "\u8D77\u8349\u4E2D\u2026",
  "explain.quickDraft": "\u5FEB\u901F\u8349\u7A3F",
  "explain.reviewInChat": "\u5728\u804A\u5929\u4E2D\u8BC4\u5BA1",
  "explain.muteTitle": "\u5FFD\u7565\u8BE5\u63D0\u4EA4\u7684\u63D0\u793A\u9AD8\u4EAE",
  "explain.mute": "\u5FFD\u7565",
  "canvas.noDiagrams": "\u6B64\u8BC4\u5BA1\u5C1A\u65E0\u56FE\u793A\u3002",
  "canvas.noDiagramsTitle": "\u5C1A\u65E0 Whiteboard \u56FE\u793A",
  "canvas.noDiagramsTitleFor": "{project} \u5C1A\u65E0 Whiteboard \u56FE\u793A",
  "canvas.emptyHint": "\u8BA9\u4F60\u7684 OpenCode \u667A\u80FD\u4F53\u8BF4\u660E\u4EFB\u610F\u5206\u652F\u7684\u6570\u636E\u6D41\u5DE5\u4F5C\u539F\u7406\uFF0C\u6216\u7528\u4EE3\u7801\u951A\u5B9A\u56FE\u793A\u8BC4\u5BA1\u5206\u652F\u53D8\u66F4\u3002",
  "canvas.openWorkspaceHint": "\u5728 OpenChamber \u4E2D\u6253\u5F00\u9879\u76EE\u5DE5\u4F5C\u533A\u4EE5\u67E5\u770B Whiteboard \u8BC4\u5BA1\u3002",
  "canvas.explainPlaceholder": "\u8BF4\u660E\u6570\u636E\u6D41\u2026\uFF08\u4F8B\u5982\uFF1A\u201C\u4EA4\u63A5\u5BF9\u8BDD\u6846\u201D\uFF09",
  "canvas.explainDataFlow": "\u8BF4\u660E\u6570\u636E\u6D41",
  "canvas.quickDraftTitle": "\u76F4\u63A5\u4F7F\u7528 OpenChamber \u7684 Small Model \u751F\u6210\u8349\u7A3F\u8BC4\u5BA1\uFF08\u5DF2\u77E5\u9650\u5236\uFF1A\u53EA\u8BFB\u53D6 git diff \u2014 \u4E0D\u8BB0\u5F55\u804A\u5929\u51B3\u7B56\uFF09",
  "canvas.draftingReview": "\u6B63\u5728\u8D77\u8349\u8BC4\u5BA1\u2026",
  "canvas.quickDraftSmallModel": "\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09",
  "canvas.reviewBranchDiffChat": "\u8BC4\u5BA1\u5206\u652F\u5DEE\u5F02\uFF08\u804A\u5929\uFF09",
  "canvas.resizeTitle": "\u62D6\u52A8\u4EE5\u8C03\u6574\u753B\u5E03\u548C\u62BD\u5C49\u5927\u5C0F",
  "canvas.layoutFailed": "\u56FE\u793A\u5E03\u5C40\u5931\u8D25\uFF1A{message}",
  "canvas.prev": "\u4E0A\u4E00\u6B65",
  "canvas.next": "\u4E0B\u4E00\u6B65",
  "canvas.start": "\u5F00\u59CB",
  "canvas.reset": "\u91CD\u7F6E",
  "canvas.walkthroughSteps": "\u8BB2\u89E3\uFF08{count} \u6B65\uFF09",
  "canvas.stepProgress": "\u6B65\u9AA4 {index}/{total}",
  "canvas.stepProgressLabel": "\u6B65\u9AA4 {index}/{total}\uFF1A{label}",
  "canvas.stepLabel": "\u6B65\u9AA4 {n}",
  "canvas.askAgent": "\u8BE2\u95EE\u667A\u80FD\u4F53",
  "canvas.askAgentTitle": "\u5411 OpenCode \u667A\u80FD\u4F53\u8BE2\u95EE\u6B64\u8282\u70B9",
  "canvas.sequenceNoParticipants": "\u6B64\u5E8F\u5217\u56FE\u5C1A\u65E0\u53C2\u4E0E\u8005\u3002",
  "canvas.sequenceNoMessages": "\u6B64\u56FE\u793A\u5C1A\u672A\u8BB0\u5F55\u5E8F\u5217\u6D88\u606F\u3002",
  "nodeKind.service": "\u670D\u52A1",
  "nodeKind.component": "\u7EC4\u4EF6",
  "nodeKind.database": "\u6570\u636E\u5E93",
  "nodeKind.actor": "\u53C2\u4E0E\u8005",
  "nodeKind.function": "\u51FD\u6570",
  "nodeKind.entity": "\u5B9E\u4F53",
  "changeStatus.added": "\u65B0\u589E",
  "changeStatus.modified": "\u5DF2\u4FEE\u6539",
  "changeStatus.deleted": "\u5DF2\u5220\u9664",
  "changeStatus.unchanged": "\u672A\u53D8\u66F4",
  "severity.security": "\u5B89\u5168",
  "severity.breaking": "\u7834\u574F\u6027\u53D8\u66F4",
  "severity.warning": "\u8B66\u544A",
  "severity.info": "\u63D0\u793A",
  "category.logic": "\u903B\u8F91",
  "category.test": "\u6D4B\u8BD5",
  "category.docs": "\u6587\u6863",
  "category.config": "\u914D\u7F6E",
  "category.generated": "\u751F\u6210",
  "importance.high": "\u9AD8",
  "importance.medium": "\u4E2D",
  "importance.low": "\u4F4E",
  "autonomy.agent-autonomous": "\u667A\u80FD\u4F53\u81EA\u4E3B",
  "autonomy.user-directed": "\u7528\u6237\u4E3B\u5BFC",
  "diff.verifiedCount": "\u5DF2\u6838\u5BF9 {verified}/{total} \u4E2A\u903B\u8F91\u6587\u4EF6",
  "diff.foldedNonLogic": "\u5DF2\u6298\u53E0 {count} \u4E2A\u975E\u903B\u8F91\u6587\u4EF6",
  "diff.unexplainedCount": "{count} \u4E2A\u672A\u5F15\u7528",
  "diff.verifyLogic": "\u6838\u5BF9\u903B\u8F91\u6587\u4EF6",
  "diff.reset": "\u91CD\u7F6E",
  "diff.lensesLabel": "\u89C6\u89D2",
  "diff.lensAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "diff.filterAll": "\u5168\u90E8",
  "diff.filterLogic": "\u4EC5\u903B\u8F91",
  "diff.filterUnexplained": "\u672A\u5F15\u7528",
  "diff.filterTests": "\u6D4B\u8BD5",
  "diff.filterDocs": "\u6587\u6863",
  "diff.filterOther": "\u5176\u4ED6",
  "diff.searchPlaceholder": "\u7B5B\u9009\u6587\u4EF6\u6216\u7B26\u53F7\uFF08/\uFF09",
  "diff.loading": "\u6B63\u5728\u52A0\u8F7D git diff...",
  "diff.emptyNoChanges": "\u6B64\u5206\u652F\u5BF9\u6BD4\u672A\u627E\u5230\u6587\u4EF6\u53D8\u66F4\u3002",
  "diff.emptyNoMatch": "\u6CA1\u6709\u7B26\u5408\u6240\u9009\u7B5B\u9009\u6761\u4EF6\u7684\u53D8\u66F4\u6587\u4EF6\u3002",
  "diff.verifiedTitleOn": "\u5DF2\u6807\u8BB0\u4E3A\u5DF2\u6838\u5BF9\uFF08\u70B9\u51FB\u53D6\u6D88\uFF09",
  "diff.verifiedTitleOff": "\u6807\u8BB0\u6587\u4EF6\u4E3A\u5DF2\u6838\u5BF9",
  "diff.highlightTitle": "\u9AD8\u4EAE\u5F15\u7528\u6B64\u6587\u4EF6\u7684\u56FE\u793A\u8282\u70B9\u548C\u8FB9",
  "diff.canvas": "\u753B\u5E03",
  "diff.unexplainedTitle": "\u5DF2\u4FEE\u6539\u7684\u903B\u8F91\u6587\u4EF6\u5728\u56FE\u793A\u3001\u51B3\u7B56\u6216\u4F2A\u4EE3\u7801\u6458\u8981\u4E2D\u5747\u65E0\u951A\u70B9",
  "diff.unexplainedBadge": "\u672A\u5F15\u7528",
  "diff.overrides_one": "{count} \u6761\u6458\u8981",
  "diff.overrides_many": "{count} \u6761\u6458\u8981",
  "diff.notReferenced": "\u672A\u5728\u4EFB\u4F55\u56FE\u793A\u8282\u70B9\u3001\u8FB9\u6216\u51B3\u7B56\u4E2D\u88AB\u5F15\u7528\u3002",
  "diff.symbolTitle": "{kind} {symbol}\uFF08\u7B2C {start}-{end} \u884C\uFF0C{source}\uFF09",
  "diff.pseudocodeSummary": "\u4F2A\u4EE3\u7801\u6458\u8981",
  "diff.resummarizeTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u91CD\u65B0\u751F\u6210\u4F2A\u4EE3\u7801\u6458\u8981",
  "diff.summarizing": "\u6458\u8981\u751F\u6210\u4E2D\u2026",
  "diff.resummarize": "\u91CD\u65B0\u751F\u6210\u6458\u8981",
  "diff.hideRawDiff": "\u9690\u85CF\u539F\u59CB\u5DEE\u5F02",
  "diff.showRawDiff": "\u663E\u793A\u539F\u59CB\u5DEE\u5F02",
  "diff.noPseudocode": "\u5C1A\u65E0\u4F2A\u4EE3\u7801\u6458\u8981\u3002",
  "diff.summarizeTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u6458\u8981\u5DF2\u53D8\u66F4\u7684\u51FD\u6570/\u5DEE\u5F02\u5757",
  "diff.summarizeSmallModel": "\u751F\u6210\u6458\u8981\uFF08Small Model\uFF09",
  "diff.binaryOrEmpty": "\u4E8C\u8FDB\u5236\u6216\u7A7A\u5DEE\u5F02\uFF08{status}\uFF09",
  "decisions.all": "\u5168\u90E8",
  "decisions.agentAutonomous": "\u667A\u80FD\u4F53\u81EA\u4E3B",
  "decisions.userDirected": "\u7528\u6237\u4E3B\u5BFC",
  "decisions.emptyHint": "\u6B64\u8BC4\u5BA1\u5C1A\u672A\u8BB0\u5F55\u51B3\u7B56\u3002\u5DF2\u77E5\u9650\u5236\uFF1A\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09\u53EA\u8BFB\u53D6 git diff\uFF0C\u65E0\u6CD5\u8BB0\u5F55\u51B3\u7B56\u3002\u8BF7\u5728\u7F16\u7801\u4F1A\u8BDD\u4E2D\u8FD0\u884C\u201C\u5728\u804A\u5929\u4E2D\u8BC4\u5BA1\u201D\uFF0C\u6216\u542F\u7528 \u8BBE\u7F6E \u2192 \u51B3\u7B56\uFF1A\u5B9E\u65F6\u5FAA\u73AF\uFF0C\u4EE5\u4FBF\u667A\u80FD\u4F53\u901A\u8FC7 whiteboard_add_decision \u8BB0\u5F55\u81EA\u4E3B\u4E0E\u7528\u6237\u4E3B\u5BFC\u7684\u51B3\u7B56\u3002",
  "decisions.emptyFilter": "\u6CA1\u6709\u7B26\u5408\u6B64\u7B5B\u9009\u6761\u4EF6\u7684\u51B3\u7B56\u3002",
  "decisions.alternatives": "\u8003\u8651\u8FC7\u7684\u5907\u9009\u65B9\u6848\uFF1A",
  "decisions.askAgent": "\u5C31\u6B64\u8BE2\u95EE\u667A\u80FD\u4F53",
  "flow.overview": "\u6982\u89C8",
  "flow.steps": "\u6D41\u7A0B\u6B65\u9AA4\uFF08{count}\uFF09",
  "flow.anchoredComponents": "\u951A\u5B9A\u7EC4\u4EF6\uFF08{count}\uFF09",
  "snippet.anchoredCode": "\u951A\u5B9A\u4EE3\u7801",
  "snippet.viewInDiff": "\u5728\u5DEE\u5F02\u4E2D\u67E5\u770B",
  "snippet.close": "\u5173\u95ED",
  "snippet.loading": "\u6B63\u5728\u52A0\u8F7D\u6587\u4EF6\u7247\u6BB5...",
  "callouts.title": "\u98CE\u9669\u63D0\u793A\uFF08{n}\uFF09",
  "md.title": "# Whiteboard \u8BC4\u5BA1\uFF1A{summary}",
  "md.scope": "- **\u8303\u56F4\uFF1A** {scope}{shaNote}",
  "md.reviewId": "- **\u8BC4\u5BA1 ID\uFF1A** `{id}`",
  "md.updated": "- **\u66F4\u65B0\u65F6\u95F4\uFF1A** {updatedAt}",
  "md.parentReview": "- **\u7236\u7EA7\u8BC4\u5BA1\uFF1A** `{parentId}`",
  "md.calloutsHeading": "## \u98CE\u9669\u63D0\u793A",
  "md.diagramsHeading": "## \u56FE\u793A",
  "md.decisionsHeading": "## \u51B3\u7B56\u8BB0\u5F55",
  "md.changedFilesHeading": "## \u53D8\u66F4\u6587\u4EF6",
  "md.otherChangedFilesHeading": "### \u5176\u4ED6\u53D8\u66F4\u6587\u4EF6",
  "md.tableHeader": "| \u6587\u4EF6 | \u7C7B\u522B | \u5DEE\u5F02 |",
  "md.rationale": "\u7406\u7531\uFF1A{text}",
  "md.alternatives": "\u5907\u9009\u65B9\u6848\uFF1A{text}",
  "md.explainFlow": "\u6D41\u7A0B\u8BF4\u660E",
  "md.step": "\u6B65\u9AA4",
  "wb.untitled": "\u767D\u677F\u8BC4\u5BA1",
  "wb.explainFlow": "\u6D41\u7A0B\u8BF4\u660E",
  "wb.updated": "\u66F4\u65B0\u4E8E {time} UTC",
  "wb.toggleTheme": "\u5207\u6362\u4E3B\u9898",
  "wb.filesSummary": "{files} \u4E2A\u6587\u4EF6\uFF08{logic} \u4E2A\u903B\u8F91\u6587\u4EF6\uFF0C+{add}/-{del}\uFF09",
  "wb.calloutsCount": "{count} \u6761\u98CE\u9669\u63D0\u793A",
  "wb.decisionsCount": "{count} \u6761\u51B3\u7B56",
  "wb.sessionReviewed": "\u5DF2\u6838\u5BF9 {verified}/{total} \u4E2A\u903B\u8F91\u6587\u4EF6",
  "wb.unexplainedFilter": "\u672A\u5F15\u7528\uFF08{count}\uFF09",
  "wb.diagramTab": "{title}\uFF08{type}\uFF09",
  "wb.zoomOut": "\u7F29\u5C0F",
  "wb.fit": "\u9002\u5E94\u7A97\u53E3\uFF08{percent}%\uFF09",
  "wb.zoomIn": "\u653E\u5927",
  "wb.selectedAnchor": "\u5DF2\u9009\u951A\u70B9\uFF1A{anchor}",
  "wb.clear": "\u6E05\u9664",
  "wb.calloutsTitle": "\u98CE\u9669\u63D0\u793A\uFF08{count}\uFF09",
  "wb.severity.security": "\u5B89\u5168",
  "wb.severity.breaking": "\u7834\u574F\u6027\u53D8\u66F4",
  "wb.severity.warning": "\u8B66\u544A",
  "wb.severity.info": "\u63D0\u793A",
  "wb.decisionsTitle": "\u51B3\u7B56\u8BB0\u5F55\uFF08{count}\uFF09",
  "wb.decisionsAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "wb.autonomyAgentTab": "\u667A\u80FD\u4F53\u81EA\u4E3B",
  "wb.autonomyUserTab": "\u7528\u6237\u4E3B\u5BFC",
  "wb.autonomy.agent-autonomous": "\u667A\u80FD\u4F53\u81EA\u4E3B",
  "wb.autonomy.user-directed": "\u7528\u6237\u4E3B\u5BFC",
  "wb.alternatives": "\u8003\u8651\u8FC7\u7684\u5907\u9009\u65B9\u6848\uFF1A",
  "wb.changedFilesTitle": "\u53D8\u66F4\u6587\u4EF6\uFF08{count}\uFF09",
  "wb.searchPlaceholder": "\u7B5B\u9009\u6587\u4EF6\u6216\u7B26\u53F7\uFF08/\uFF09",
  "wb.lenses": "\u89C6\u89D2\uFF1A",
  "wb.all": "\u5168\u90E8",
  "wb.filesAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "wb.filterLogic": "\u4EC5\u903B\u8F91",
  "wb.filterTests": "\u6D4B\u8BD5",
  "wb.filterDocs": "\u6587\u6863",
  "wb.noMatch": "\u6CA1\u6709\u7B26\u5408\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u7684\u6587\u4EF6\u3002",
  "wb.markReviewed": "\u6807\u8BB0\u4E3A\u672C\u6B21\u4F1A\u8BDD\u5DF2\u6838\u5BF9",
  "wb.unexplainedBadge": "\u672A\u5F15\u7528",
  "wb.showSummary": "\u663E\u793A\u6458\u8981",
  "wb.showRawDiff": "\u663E\u793A\u539F\u59CB\u5DEE\u5F02",
  "wb.importance.high": "\u9AD8",
  "wb.importance.medium": "\u4E2D",
  "wb.importance.low": "\u4F4E",
  "wb.nodeKind.service": "\u670D\u52A1",
  "wb.nodeKind.component": "\u7EC4\u4EF6",
  "wb.nodeKind.database": "\u6570\u636E\u5E93",
  "wb.nodeKind.actor": "\u53C2\u4E0E\u8005",
  "wb.nodeKind.function": "\u51FD\u6570",
  "wb.nodeKind.entity": "\u5B9E\u4F53",
  "wb.changeStatus.added": "\u65B0\u589E",
  "wb.changeStatus.modified": "\u5DF2\u4FEE\u6539",
  "wb.changeStatus.deleted": "\u5DF2\u5220\u9664",
  "wb.changeStatus.unchanged": "\u672A\u53D8\u66F4",
  "serviceClient.noService": "Whiteboard \u672C\u5730\u670D\u52A1\u5C1A\u672A\u83B7\u6279\u51C6\u3002\u8BF7\u5728 \u8BBE\u7F6E \u2192 \u6269\u5C55 \u4E2D\u542F\u7528\u3002",
  "serviceClient.disabled": "Whiteboard \u6269\u5C55\u5DF2\u5728 \u8BBE\u7F6E \u2192 \u6269\u5C55 \u4E2D\u7981\u7528\u3002",
  "serviceClient.invalidJson": "\u6765\u81EA\u670D\u52A1\u7684\u65E0\u6548 JSON\uFF08{status}\uFF09\u3002",
  "serviceClient.httpStatus": "\u670D\u52A1\u8FD4\u56DE\u4E86 HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "\u8BF7\u6C42\u4F53\u8FC7\u5927\u3002",
  "serviceError.DIR_REQUIRED": '\u7F3A\u5C11\u5FC5\u9700\u7684 "dir" \u67E5\u8BE2\u53C2\u6570\u3002',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u672A\u627E\u5230\u9879\u76EE\u76EE\u5F55\uFF1A{projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u6574\u6570\u53C2\u6570 "{value}" \u65E0\u6548\u3002',
  "serviceError.BODY_INVALID_JSON": "\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F\u6709\u6548\u7684 JSON\u3002",
  "serviceError.BODY_NOT_OBJECT": "\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F JSON \u5BF9\u8C61\u3002",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" \u5FC5\u987B\u662F\u6570\u7EC4\u3002',
  "serviceError.UNAUTHORIZED": "\u672A\u6388\u6743",
  "serviceError.INVALID_SESSION_EVENT": "\u4F1A\u8BDD\u4E8B\u4EF6\u8D1F\u8F7D\u65E0\u6548\u3002",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking \u5FC5\u987B\u662F "on-demand" \u6216 "live-loop"\u3002',
  "serviceError.INVALID_BASE_REF": 'baseRef "{ref}" \u65E0\u6548\u3002',
  "serviceError.INVALID_HEAD_REF": 'headRef "{ref}" \u65E0\u6548\u3002',
  "serviceError.SUMMARY_REQUIRED": '\u5FC5\u987B\u63D0\u4F9B Review "summary"\u3002',
  "serviceError.INVALID_REVIEW_ID": 'reviewId "{reviewId}" \u65E0\u6548\u3002',
  "serviceError.REVIEW_NOT_FOUND": '\u672A\u627E\u5230\u8BC4\u5BA1 "{reviewId}"\u3002',
  "serviceError.NO_VALID_OVERRIDES": "\u672A\u63D0\u4F9B\u6709\u6548\u7684 hunk \u8986\u76D6\u9879\u3002",
  "serviceError.INVALID_EXPORT_FORMAT": 'format \u5FC5\u987B\u662F "html" \u6216 "markdown"\u3002',
  "serviceError.NOT_FOUND": "\u672A\u627E\u5230\u63A5\u53E3",
  "serviceError.INTERNAL_ERROR": "\u670D\u52A1\u5185\u90E8\u9519\u8BEF",
  "serviceError.INVALID_FILE_PATH": "\u76F8\u5BF9\u6587\u4EF6\u8DEF\u5F84\u65E0\u6548\u3002",
  "serviceError.PATH_ESCAPES_PROJECT": "\u8DEF\u5F84\u8D8A\u51FA\u9879\u76EE\u76EE\u5F55\u3002",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u7B26\u53F7\u94FE\u63A5\u76EE\u6807\u8D8A\u51FA\u9879\u76EE\u76EE\u5F55\u3002",
  "serviceError.FILE_NOT_FOUND": "\u672A\u627E\u5230\u6587\u4EF6\uFF1A{path}",
  "serviceError.NOT_REGULAR_FILE": "\u76EE\u6807\u4E0D\u662F\u666E\u901A\u6587\u4EF6\uFF1A{path}",
  "serviceError.INVALID_TAGS": "\u6807\u7B7E\u65E0\u6548\u3002"
};
function translate(locale, key, vars) {
  const table = locale === "zh" ? ZH : EN;
  const template = table[key] ?? EN[key] ?? key;
  if (!vars) return template;
  return template.replace(
    /\{(\w+)\}/g,
    (match, name) => Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}
function viewerMessages(locale) {
  const table = locale === "zh" ? ZH : EN;
  const out = {};
  for (const [key, value] of Object.entries(table)) {
    if (key.startsWith("wb.")) out[key] = value;
  }
  return out;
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
function renderDiagramToMermaid(diagram, locale) {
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
      const msg = escapeMermaidText(`${prefix}${edge.label ?? translate(locale, "md.step")}`).replace(/:/g, " -");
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
function exportReviewToMarkdown(review, files, locale = "en") {
  const isExplain = review.mode === "explain" || !review.baseRef?.trim();
  const scope = isExplain ? translate(locale, "md.explainFlow") : `\`${review.baseRef}...${review.headRef}\``;
  const shaNote = review.headSha ? ` (\`${review.headSha.slice(0, 7)}\`)` : "";
  const out = [
    translate(locale, "md.title", { summary: review.summary }),
    "",
    translate(locale, "md.scope", { scope, shaNote }),
    translate(locale, "md.reviewId", { id: review.id }),
    translate(locale, "md.updated", { updatedAt: review.updatedAt })
  ];
  if (review.parentReviewId) {
    out.push(translate(locale, "md.parentReview", { parentId: review.parentReviewId }));
  }
  const callouts = review.callouts ?? [];
  if (callouts.length > 0) {
    out.push("", translate(locale, "md.calloutsHeading"), "");
    for (const c of callouts) {
      const anchorStr = c.anchor ? ` (${formatAnchor(c.anchor)})` : "";
      const sev = translate(locale, `wb.severity.${c.severity}`);
      out.push(`- **[${sev.toUpperCase()}] ${c.title}**${anchorStr}: ${c.body}`);
    }
  }
  if (review.diagrams.length > 0) {
    out.push("", translate(locale, "md.diagramsHeading"));
    for (const diag of review.diagrams) {
      out.push("", `### ${diag.title} (\`${diag.type}\`)`, "", renderDiagramToMermaid(diag, locale));
    }
  }
  if (review.decisions.length > 0) {
    out.push("", translate(locale, "md.decisionsHeading"), "");
    for (const dec of review.decisions) {
      const badge = translate(locale, `wb.autonomy.${dec.autonomy}`);
      const anchorList = dec.anchors.length > 0 ? ` \u2014 ${dec.anchors.map((a) => formatAnchor(a)).join(", ")}` : "";
      out.push(`- **${dec.title}** (\`${badge}\`)${anchorList}`);
      out.push(`  - ${translate(locale, "md.rationale", { text: dec.rationale })}`);
      if (dec.alternativesConsidered && dec.alternativesConsidered.length > 0) {
        out.push(
          `  - ${translate(locale, "md.alternatives", {
            text: dec.alternativesConsidered.join("; ")
          })}`
        );
      }
    }
  }
  if (files && files.length > 0) {
    out.push("", translate(locale, "md.changedFilesHeading"), "");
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
        out.push(translate(locale, "md.tableHeader"), "| :--- | :--- | :--- |");
        for (const f of matched) {
          assigned.add(f.filePath);
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
        out.push("");
      }
      const ungrouped = files.filter((f) => !assigned.has(f.filePath));
      if (ungrouped.length > 0) {
        out.push(
          translate(locale, "md.otherChangedFilesHeading"),
          "",
          translate(locale, "md.tableHeader"),
          "| :--- | :--- | :--- |"
        );
        for (const f of ungrouped) {
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
      }
    } else {
      out.push(translate(locale, "md.tableHeader"), "| :--- | :--- | :--- |");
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
  const DATA = JSON.parse(rawEl.textContent || '{}');
  var I18N = DATA.i18n || {};
  function T(k, vars) {
    var msg = Object.prototype.hasOwnProperty.call(I18N, k) ? I18N[k] : k;
    if (vars) {
      msg = String(msg).replace(/\\{(\\w+)\\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
      });
    }
    return String(msg);
  }
  function kindLabel(kind) {
    var labels = {
      service: T('wb.nodeKind.service'),
      component: T('wb.nodeKind.component'),
      database: T('wb.nodeKind.database'),
      actor: T('wb.nodeKind.actor'),
      'function': T('wb.nodeKind.function'),
      entity: T('wb.nodeKind.entity')
    };
    return Object.prototype.hasOwnProperty.call(labels, kind) ? labels[kind] : String(kind || '').toUpperCase();
  }
  function changeStatusLabel(status) {
    var labels = {
      added: T('wb.changeStatus.added'),
      modified: T('wb.changeStatus.modified'),
      deleted: T('wb.changeStatus.deleted'),
      unchanged: T('wb.changeStatus.unchanged')
    };
    return Object.prototype.hasOwnProperty.call(labels, status) ? labels[status] : String(status || '').toUpperCase();
  }
  function severityLabel(sev) {
    var labels = {
      security: T('wb.severity.security'),
      breaking: T('wb.severity.breaking'),
      warning: T('wb.severity.warning'),
      info: T('wb.severity.info')
    };
    return Object.prototype.hasOwnProperty.call(labels, sev) ? labels[sev] : String(sev || 'info').toUpperCase();
  }
  function autonomyLabel(autonomy) {
    var labels = {
      'agent-autonomous': T('wb.autonomy.agent-autonomous'),
      'user-directed': T('wb.autonomy.user-directed')
    };
    return Object.prototype.hasOwnProperty.call(labels, autonomy) ? labels[autonomy] : String(autonomy || '');
  }
  function importanceLabel(importance) {
    var labels = {
      high: T('wb.importance.high'),
      medium: T('wb.importance.medium'),
      low: T('wb.importance.low')
    };
    return Object.prototype.hasOwnProperty.call(labels, importance)
      ? labels[importance]
      : String(importance || 'medium').toUpperCase();
  }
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
      }, kindLabel(n.kind)));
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
      }, kindLabel(node.kind) + (node.changeStatus ? ' \xB7 ' + changeStatusLabel(node.changeStatus) : '')));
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
    hLeft.appendChild(el('h1', 'wb-title', review.summary || T('wb.untitled')));
    var meta = el('div', 'wb-meta');
    if (DATA.projectName) meta.appendChild(el('span', 'wb-pill', DATA.projectName));
    meta.appendChild(el('span', 'wb-pill accent', DATA.isExplain ? T('wb.explainFlow') : (review.baseRef + '...' + review.headRef)));
    if (review.headSha) meta.appendChild(el('span', 'wb-pill', review.headSha.slice(0, 7)));
    if (review.updatedAt) meta.appendChild(el('span', '', T('wb.updated', { time: review.updatedAt.slice(0, 19).replace('T', ' ') })));
    hLeft.appendChild(meta);
    hTop.appendChild(hLeft);

    var themeBtn = el('button', 'wb-btn', T('wb.toggleTheme'));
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
    stats.appendChild(el('span', '', T('wb.filesSummary', { files: files.length, logic: logicCount, add: addSum, del: delSum })));
    stats.appendChild(el('span', '', T('wb.calloutsCount', { count: callouts.length })));
    stats.appendChild(el('span', '', T('wb.decisionsCount', { count: decisions.length })));
    if (logicCount > 0) {
      stats.appendChild(el('span', 'wb-pill success', T('wb.sessionReviewed', { verified: verifiedLogic, total: logicCount })));
    }
    if (unexplainedSet.size > 0) {
      var unexpBtn = el('button', 'wb-btn wb-pill warn', T('wb.unexplainedFilter', { count: unexplainedSet.size }));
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
        var b = el('button', 'wb-btn' + (state.diagramId === d.id ? ' active' : ''), T('wb.diagramTab', { title: d.title, type: d.type }));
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
        [T('wb.zoomOut'), function () { state.zoom = Math.max(0.5, Number((state.zoom - 0.15).toFixed(2))); renderAll(); }],
        [T('wb.fit', { percent: Math.round(state.zoom * 100) }), function () { state.zoom = 1; renderAll(); }],
        [T('wb.zoomIn'), function () { state.zoom = Math.min(2.0, Number((state.zoom + 0.15).toFixed(2))); renderAll(); }]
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
        abar.appendChild(el('span', '', T('wb.selectedAnchor', { anchor: formatAnchor(state.selectedAnchor) })));
        var clr = el('button', 'wb-btn', T('wb.clear'));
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
      cSec.appendChild(el('h2', 'wb-sec-title', T('wb.calloutsTitle', { count: callouts.length })));
      var cGrid = el('div', 'wb-grid');
      callouts.forEach(function (c) {
        var card = el('div', 'wb-card ' + (c.severity || 'info'));
        var top = el('div', 'wb-sec-head');
        top.appendChild(el('strong', '', c.title));
        var sevCls = c.severity === 'security' ? 'danger' : (c.severity === 'info' ? 'info' : 'warn');
        top.appendChild(el('span', 'wb-pill ' + sevCls, severityLabel(c.severity)));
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
      dHead.appendChild(el('h2', 'wb-sec-title', T('wb.decisionsTitle', { count: decisions.length })));
      var dTabs = el('div', 'wb-tabs');
      [
        ['all', T('wb.decisionsAll', { count: decisions.length })],
        ['agent-autonomous', T('wb.autonomyAgentTab')],
        ['user-directed', T('wb.autonomyUserTab')]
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
        top.appendChild(el('span', 'wb-pill ' + (isAuto ? 'warn' : 'accent'), autonomyLabel(dec.autonomy)));
        card.appendChild(top);
        card.appendChild(el('div', '', dec.rationale));
        if (Array.isArray(dec.alternativesConsidered) && dec.alternativesConsidered.length > 0) {
          card.appendChild(el('div', 'wb-muted', T('wb.alternatives')));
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
      fHead.appendChild(el('h2', 'wb-sec-title', T('wb.changedFilesTitle', { count: files.length })));
      var search = el('input', 'wb-search');
      search.type = 'search';
      search.id = 'wb-search';
      search.placeholder = T('wb.searchPlaceholder');
      search.value = state.search;
      search.addEventListener('input', function (e) {
        state.search = e.target.value;
        renderFilesOnly();
      });
      fHead.appendChild(search);
      fSec.appendChild(fHead);

      if (lenses.length > 0) {
        var lRow = el('div', 'wb-tabs');
        lRow.appendChild(el('span', 'wb-muted', T('wb.lenses')));
        var allL = el('button', 'wb-btn' + (state.lensId === 'all' ? ' active' : ''), T('wb.all'));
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
        ['all', T('wb.filesAll', { count: files.length })],
        ['logic', T('wb.filterLogic')],
        ['unexplained', T('wb.unexplainedFilter', { count: unexplainedSet.size })],
        ['test', T('wb.filterTests')],
        ['docs', T('wb.filterDocs')]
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
      holder.appendChild(el('div', 'wb-muted', T('wb.noMatch')));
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
      chk.title = T('wb.markReviewed');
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
      if (unexplainedSet.has(norm)) left.appendChild(el('span', 'wb-pill warn', T('wb.unexplainedBadge')));
      head.appendChild(left);

      var right = el('div', 'wb-tabs');
      if (Array.isArray(f.overrides) && f.overrides.length > 0) {
        var showingRaw = state.rawDiffFiles.has(f.filePath);
        var toggleBtn = el('button', 'wb-btn', showingRaw ? T('wb.showSummary') : T('wb.showRawDiff'));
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
            ovCard.appendChild(el('strong', '', ov.symbol + ' (' + importanceLabel(ov.importance) + ')'));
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
  const locale = options.locale ?? "en";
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
    anchoredPaths,
    i18n: viewerMessages(locale)
  };
  const escapedJson = escapeJsonForScript(JSON.stringify(snapshot));
  const safeTitle = (review.summary || "Whiteboard Review").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return [
    "<!doctype html>",
    `<html lang="${locale === "zh" ? "zh-CN" : "en"}">`,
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

// src/shared/tags.ts
var MAX_TAGS_PER_REVIEW = 32;
var MAX_CONFIG_DEFAULT_TAGS = 16;
var MAX_TAG_VALUE_LEN = 120;
var MAX_TAG_LENGTH = 140;
var MAX_AUTO_TAGS = 3;
var TAG_KIND_RE = /^[a-z][a-z0-9-]{0,15}$/;
var TAG_VALUE_RE = /^[^\x00-\x1f\x7f:\\]{1,120}$/;
var DATE_VALUE_RE = /^\d{4}-\d{2}-\d{2}$/;
var DEFAULT_TAGS_FILE = ".openchamber/whiteboard.json";
function sanitizeTagValue(raw) {
  return raw.replace(/[\x00-\x1f\x7f\\:\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, MAX_TAG_VALUE_LEN);
}
function normalizeTag(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const idx = trimmed.indexOf(":");
  if (idx <= 0) return null;
  const kind = trimmed.slice(0, idx).trim().toLowerCase();
  const value = trimmed.slice(idx + 1).trim();
  if (!TAG_KIND_RE.test(kind)) return null;
  if (!TAG_VALUE_RE.test(value)) return null;
  if (kind === "date" && !DATE_VALUE_RE.test(value)) return null;
  const normalized = `${kind}:${value}`;
  return normalized.length <= MAX_TAG_LENGTH ? normalized : null;
}
function normalizeTags(raw, max = MAX_TAGS_PER_REVIEW) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of raw) {
    if (out.length >= max) break;
    const normalized = normalizeTag(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}
function parseExplicitTags(input) {
  if (input === void 0 || input === null) return { ok: true, tags: [] };
  if (!Array.isArray(input)) return { ok: false, reason: "invalid" };
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of input) {
    if (typeof item !== "string") return { ok: false, reason: "invalid" };
    const normalized = normalizeTag(item);
    if (!normalized) return { ok: false, reason: "invalid" };
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  if (out.length > MAX_TAGS_PER_REVIEW) return { ok: false, reason: "limit" };
  return { ok: true, tags: out };
}
function buildAutoTags(projectDir, options) {
  const tags = [];
  const parts = projectDir.replace(/\\/g, "/").split("/").filter(Boolean);
  const base = parts.length > 0 ? parts[parts.length - 1] : projectDir;
  const projectValue = sanitizeTagValue(base);
  if (projectValue) {
    const projectTag = normalizeTag(`project:${projectValue}`);
    if (projectTag) tags.push(projectTag);
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const dateTag = normalizeTag(`date:${year}-${month}-${day}`);
  if (dateTag) tags.push(dateTag);
  const sessionRaw = typeof options?.sessionId === "string" ? options.sessionId.trim() : "";
  if (sessionRaw) {
    const sessionTag = normalizeTag(`session:${sessionRaw}`);
    if (sessionTag) tags.push(sessionTag);
  }
  return tags;
}
function dedupePreserveOrder(tags) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const tag of tags) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}
function mergeReviewTags(explicit, configDefaults, auto) {
  const autoKept = normalizeTags(auto, MAX_AUTO_TAGS);
  const autoSet = new Set(autoKept);
  const prefix = dedupePreserveOrder([
    ...normalizeTags(explicit, MAX_TAGS_PER_REVIEW),
    ...normalizeTags(configDefaults, MAX_CONFIG_DEFAULT_TAGS)
  ]).filter((tag) => !autoSet.has(tag));
  const maxPrefix = Math.max(0, MAX_TAGS_PER_REVIEW - autoKept.length);
  return [...prefix.slice(0, maxPrefix), ...autoKept];
}

// src/shared/storage.ts
var DEFAULT_TAGS_MAX_BYTES = 64 * 1024;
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
  const tags = Array.isArray(review.tags) ? normalizeTags(review.tags) : [];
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
    ...typeof review.stackOrder === "number" ? { stackOrder: review.stackOrder } : {},
    ...tags.length > 0 ? { tags } : {}
  };
}
function listReviews(projectDir, options) {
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
  const tagFilter = options?.tag;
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
        const summary = toReviewSummary(parsed);
        if (tagFilter && !summary.tags?.includes(tagFilter)) continue;
        summaries.push(summary);
      }
    } catch {
    }
  }
  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}
function listAllReviews(options) {
  const storeRoot = getStoreRoot();
  let subdirs;
  try {
    subdirs = fs2.readdirSync(storeRoot, { withFileTypes: true });
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT") return [];
    throw error;
  }
  const tagFilter = options?.tag;
  const summaries = [];
  for (const dirent of subdirs) {
    if (!dirent.isDirectory()) continue;
    const projectStoreDir = path2.join(storeRoot, dirent.name);
    let files;
    try {
      files = fs2.readdirSync(projectStoreDir);
    } catch {
      continue;
    }
    for (const fileName of files) {
      if (!fileName.endsWith(".json")) continue;
      const reviewId = fileName.slice(0, -5);
      if (!isValidReviewId(reviewId)) continue;
      try {
        const raw = fs2.readFileSync(path2.join(projectStoreDir, fileName), "utf8");
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.id !== "string" || typeof parsed.projectDir !== "string") {
          continue;
        }
        const summary = toReviewSummary(parsed);
        if (tagFilter && !summary.tags?.includes(tagFilter)) continue;
        summaries.push(summary);
      } catch {
      }
    }
  }
  summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return summaries;
}
function readDefaultTags(projectDir) {
  try {
    const safePath = resolveSafeProjectPath(projectDir, DEFAULT_TAGS_FILE);
    const stat = fs2.statSync(safePath);
    if (!stat.isFile() || stat.size > DEFAULT_TAGS_MAX_BYTES) return [];
    const raw = readSafeProjectFile(projectDir, DEFAULT_TAGS_FILE);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
    const rawDefaults = parsed.defaultTags;
    if (!Array.isArray(rawDefaults)) return [];
    return normalizeTags(rawDefaults, MAX_CONFIG_DEFAULT_TAGS);
  } catch {
    return [];
  }
}
function resolveNewReviewTags(projectDir, explicitTags, options) {
  return mergeReviewTags(explicitTags, readDefaultTags(projectDir), buildAutoTags(projectDir, options));
}

// src/plugin/index.ts
function extractExecSessionId(execCtx) {
  if (!execCtx) return void 0;
  const record = execCtx;
  for (const key of ["sessionID", "sessionId"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return void 0;
}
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
            projectDir: { type: "string", description: "Optional absolute project directory override" },
            tags: {
              type: "array",
              items: { type: "string" },
              description: 'Optional grouping tags "<kind>:<value>" (e.g. task:42, pr:12, repo:demo); merged with .openchamber/whiteboard.json defaultTags and auto project:/date: tags'
            }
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
          const parsedTags = parseExplicitTags(args.tags);
          if (!parsedTags.ok) {
            return jsonResult({
              error: 'Invalid tags: expected an array of valid "<kind>:<value>" strings (max 32).'
            });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const sessionId = extractExecSessionId(execCtx);
          const tags = resolveNewReviewTags(
            projectDir,
            parsedTags.tags,
            sessionId ? { sessionId } : {}
          );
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
            decisions: [],
            ...tags.length > 0 ? { tags } : {}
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
            ...stackOrder !== void 0 ? { stackOrder } : {},
            ...tags.length > 0 ? { tags } : {}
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
            projectDir: { type: "string", description: "Optional absolute project directory override" },
            tag: { type: "string", description: 'Optional exact tag filter "<kind>:<value>"' },
            allProjects: {
              type: "boolean",
              description: "When true, list reviews across all project directories instead of only projectDir"
            }
          },
          additionalProperties: false
        },
        async execute(args, execCtx) {
          let tag;
          if (args.tag !== void 0) {
            const rawTag = typeof args.tag === "string" ? args.tag.trim() : "";
            const normalized = rawTag ? normalizeTag(rawTag) : null;
            if (!normalized) {
              return jsonResult({ error: `Invalid tag "${String(args.tag)}".` });
            }
            tag = normalized;
          }
          if (args.allProjects === true) {
            return jsonResult({ reviews: listAllReviews(tag ? { tag } : void 0) });
          }
          const projectDir = resolveProjectDir(args.projectDir, execCtx, ctx);
          const reviews = listReviews(projectDir, tag ? { tag } : void 0);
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
