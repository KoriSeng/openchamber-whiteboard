// src/service/main.ts
import crypto2 from "node:crypto";
import fs3 from "node:fs";
import http from "node:http";
import path3 from "node:path";

// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = /* @__PURE__ */ new WeakMap();
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== void 0)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1e3));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;

// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);

// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_WIRE_VERSION = 1;
var SESSION_EVENTS_IDLE_MS = 10 * 6e4;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
var isGuestSessionEventType = (value) => EVENT_TYPES.has(value);
var readSessionEventRequest = (body) => {
  let wire;
  try {
    const parsed = JSON.parse(body);
    if (Object(parsed) !== parsed || parsed === null)
      return null;
    wire = parsed;
  } catch {
    return null;
  }
  const { v, requestId, event, content } = wire;
  if (v !== SESSION_EVENTS_WIRE_VERSION)
    return null;
  if (String(requestId) !== requestId || requestId.length === 0)
    return null;
  if (Object(event) !== event || event === void 0)
    return null;
  const { id, type, at, session, project, linked, permission, question } = event;
  if (String(id) !== id || id.length === 0)
    return null;
  if (String(type) !== type || !isGuestSessionEventType(type))
    return null;
  if (!Number.isFinite(at))
    return null;
  if (Object(session) !== session || session === void 0)
    return null;
  const sessionId = session.id;
  if (String(sessionId) !== sessionId || sessionId.length === 0)
    return null;
  const parentId = session.parentId;
  if (parentId !== null && (String(parentId) !== parentId || parentId.length === 0))
    return null;
  if (Object(project) !== project || project === void 0)
    return null;
  const directory = project.directory;
  if (directory !== null && (String(directory) !== directory || directory.length === 0))
    return null;
  if (!Array.isArray(linked))
    return null;
  const request = {
    v: SESSION_EVENTS_WIRE_VERSION,
    requestId,
    event: { id, type, at: Number(at), session: { id: sessionId, parentId }, project: { directory }, linked }
  };
  if (permission !== void 0) {
    if (Object(permission) !== permission)
      return null;
    const permissionRequestId = permission.requestId;
    if (String(permissionRequestId) !== permissionRequestId || permissionRequestId.length === 0)
      return null;
    request.event.permission = { requestId: permissionRequestId };
  }
  if (question !== void 0) {
    if (Object(question) !== question)
      return null;
    const { kind, id: questionId } = question;
    if (kind !== "form" && kind !== "page")
      return null;
    if (String(questionId) !== questionId || questionId.length === 0)
      return null;
    request.event.question = { kind, id: questionId };
  }
  if (content !== void 0) {
    if (Object(content) !== content || content.type !== type)
      return null;
    request.content = content;
  }
  return request;
};

// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_HOST_TIMEOUT_MS = 3e4;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 6e4;
var MENTIONS_IDLE_MS = 10 * 6e4;
var ServiceHostError = class extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
};
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== void 0)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === void 0 ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};

// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 6e4;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);

// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 6e4;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 6e4;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 6e4;
var TRACKER_PROVIDER_IDLE_MS = 10 * 6e4;
var QUOTA_PROVIDER_IDLE_MS = 10 * 6e4;

// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);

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
function classifyFilePath(filePath) {
  const normalized = filePath.replace(/\\/g, "/").replace(/^\.\//, "");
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
  return {
    category,
    collapsedByDefault: category !== "logic"
  };
}
function buildClassifiedDiffs(parsedFiles, overrides = []) {
  const overridesByFile = /* @__PURE__ */ new Map();
  for (const override of overrides) {
    const key = override.filePath.replace(/\\/g, "/").replace(/^\.\//, "");
    const list = overridesByFile.get(key) ?? [];
    list.push(override);
    overridesByFile.set(key, list);
  }
  const classified = parsedFiles.map((file) => {
    const normalizedPath = file.filePath.replace(/\\/g, "/").replace(/^\.\//, "");
    const { category, collapsedByDefault } = classifyFilePath(normalizedPath);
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

// src/service/git.ts
import { execFile } from "node:child_process";
import fs2 from "node:fs";
import path2 from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var GIT_REF_PATTERN = /^[a-zA-Z0-9._/\-~^]+$/;
var MAX_SNIPPET_LINES = 400;
var DEFAULT_SNIPPET_WINDOW = 40;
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
  if (!relPath || relPath.includes("\0") || path2.isAbsolute(relPath)) {
    throw new PathTraversalError("Invalid relative file path.");
  }
  const root = path2.resolve(projectDir);
  const resolved = path2.resolve(root, relPath);
  const rootPrefix = root.endsWith(path2.sep) ? root : `${root}${path2.sep}`;
  if (!resolved.startsWith(rootPrefix)) {
    throw new PathTraversalError("Path escapes project directory.");
  }
  if (fs2.existsSync(resolved)) {
    const realRoot = fs2.realpathSync(root);
    const realTarget = fs2.realpathSync(resolved);
    const realPrefix = realRoot.endsWith(path2.sep) ? realRoot : `${realRoot}${path2.sep}`;
    if (!realTarget.startsWith(realPrefix)) {
      throw new PathTraversalError("Symlink target escapes project directory.");
    }
  }
  return resolved;
}
async function execGit(projectDir, args) {
  const { stdout } = await execFileAsync("git", args, {
    cwd: path2.resolve(projectDir),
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
function readFileSnippet(projectDir, relPath, requestedStart, requestedEnd) {
  const safePath = resolveSafeProjectPath(projectDir, relPath);
  if (!fs2.existsSync(safePath)) {
    throw new NotFoundError(`File not found: ${relPath}`);
  }
  const stat = fs2.statSync(safePath);
  if (!stat.isFile()) {
    throw new BadRequestError(`Target is not a regular file: ${relPath}`);
  }
  const content = fs2.readFileSync(safePath, "utf8");
  const allLines = content.split(/\r?\n/);
  const totalLines = allLines.length;
  const startLine = Math.max(1, Math.min(totalLines, Number.isFinite(requestedStart) ? Math.floor(requestedStart) : 1));
  const rawEnd = requestedEnd !== void 0 && Number.isFinite(requestedEnd) ? Math.floor(requestedEnd) : startLine + DEFAULT_SNIPPET_WINDOW - 1;
  const clampedEnd = Math.min(totalLines, Math.max(startLine, Math.min(rawEnd, startLine + MAX_SNIPPET_LINES - 1)));
  const lines = [];
  for (let ln = startLine; ln <= clampedEnd; ln++) {
    lines.push({
      lineNumber: ln,
      text: allLines[ln - 1] ?? ""
    });
  }
  return {
    filePath: relPath.replace(/\\/g, "/"),
    startLine,
    endLine: clampedEnd,
    totalLines,
    lines
  };
}

// src/service/main.ts
var MAX_BODY_BYTES = 1024 * 1024;
var serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
var port = Number.parseInt(process.env.OPENCHAMBER_SERVICE_PORT ?? process.env.PORT ?? "0", 10) || 0;
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
function isAuthorized(req) {
  if (!serviceToken) return true;
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return false;
  const provided = header.slice("Bearer ".length);
  const expectedBuf = Buffer.from(serviceToken, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto2.timingSafeEqual(expectedBuf, providedBuf);
}
async function readBody(req) {
  return await new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new BadRequestError("Request body too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function requireProjectDir(url) {
  const raw = url.searchParams.get("dir")?.trim();
  if (!raw) {
    throw new BadRequestError('Missing required "dir" query parameter.');
  }
  return path3.resolve(raw);
}
function requireExistingDir(projectDir) {
  if (!fs3.existsSync(projectDir) || !fs3.statSync(projectDir).isDirectory()) {
    throw new NotFoundError(`Project directory not found: ${projectDir}`);
  }
}
function parseOptionalInt(value) {
  if (value === null || value.trim() === "") return void 0;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestError(`Invalid integer parameter "${value}".`);
  }
  return parsed;
}
var server = http.createServer(async (req, res) => {
  try {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "Unauthorized" });
      return;
    }
    const method = req.method ?? "GET";
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if (method === "GET" && pathname === "/health") {
      sendJson(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && pathname === "/session-events") {
      const rawBody = await readBody(req);
      const parsed = readSessionEventRequest(rawBody);
      if (!parsed) {
        sendJson(res, 400, { ok: false, error: "Invalid session event payload." });
        return;
      }
      if (process.env.OPENCHAMBER_HOST_CALLBACK_URL) {
        try {
          const host = createServiceHost({ env: process.env });
          await host.emit("whiteboard:refresh", {
            directory: parsed.event.project.directory,
            sessionId: parsed.event.session.id
          });
        } catch {
        }
      }
      sendJson(res, 200, { ok: true });
      return;
    }
    if (method === "GET" && pathname === "/reviews") {
      const projectDir = requireProjectDir(url);
      const reviews = listReviews(projectDir);
      sendJson(res, 200, { reviews });
      return;
    }
    const reviewMatch = pathname.match(/^\/reviews\/([^/]+)$/);
    if (method === "GET" && reviewMatch) {
      const reviewId = decodeURIComponent(reviewMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`);
      }
      const projectDir = requireProjectDir(url);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`);
      }
      sendJson(res, 200, review);
      return;
    }
    const diffMatch = pathname.match(/^\/reviews\/([^/]+)\/diff$/);
    if (method === "GET" && diffMatch) {
      const reviewId = decodeURIComponent(diffMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`);
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`);
      }
      const fileFilter = url.searchParams.get("file") ?? void 0;
      const parsedFiles = await getReviewDiff(projectDir, review.baseRef, review.headRef, fileFilter);
      const files = buildClassifiedDiffs(parsedFiles, review.hunkOverrides);
      sendJson(res, 200, { files });
      return;
    }
    if (method === "GET" && pathname === "/file") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const relPath = url.searchParams.get("path") ?? "";
      const start = parseOptionalInt(url.searchParams.get("start"));
      const end = parseOptionalInt(url.searchParams.get("end"));
      const snippet = readFileSnippet(projectDir, relPath, start, end);
      sendJson(res, 200, snippet);
      return;
    }
    sendJson(res, 404, { error: "Not found" });
  } catch (error) {
    if (error instanceof BadRequestError || error instanceof PathTraversalError || error instanceof NotFoundError) {
      sendJson(res, error.status, { error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : "Internal server error";
    sendJson(res, 500, { error: message });
  }
});
server.listen(port, "127.0.0.1", () => {
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  console.log(`openchamber-whiteboard service listening on 127.0.0.1:${actualPort}`);
});
function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
