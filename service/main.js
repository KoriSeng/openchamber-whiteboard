import { createRequire as __ocCreateRequire } from 'node:module'; const require = __ocCreateRequire(import.meta.url);

// src/service/main.ts
import crypto2 from "node:crypto";
import fs5 from "node:fs";
import http from "node:http";
import path4 from "node:path";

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
var readSessionEventRequest = (body2) => {
  let wire;
  try {
    const parsed = JSON.parse(body2);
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
    const body2 = await response.json().catch(() => null);
    if (response.ok && body2?.result !== void 0)
      return body2.result;
    throw new ServiceHostError(body2?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body2?.error?.code ?? "HOST_UNAVAILABLE", response.status);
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
    readLocale: () => call("locale.read", {}).then(({ locale }) => locale),
    opencodePlugin: {
      getOptions: () => call("opencodePlugin.getOptions", {}),
      setOptions: (options, update) => {
        const input = { options };
        if (update?.unset !== void 0)
          input.unset = update.unset;
        if (update?.replace !== void 0)
          input.replace = update.replace;
        return call("opencodePlugin.setOptions", input);
      }
    },
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    notify: (input) => call("notifications.send", input),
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
  "TOO_MANY_NOTIFICATIONS",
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
  const parts2 = pattern.split("*");
  let cursor = 0;
  if (parts2[0] && !segment.startsWith(parts2[0])) return false;
  cursor = parts2[0]?.length ?? 0;
  for (let i2 = 1; i2 < parts2.length - 1; i2++) {
    const part = parts2[i2] ?? "";
    if (!part) continue;
    const idx = segment.indexOf(part, cursor);
    if (idx === -1) return false;
    cursor = idx + part.length;
  }
  const tail = parts2[parts2.length - 1] ?? "";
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
      for (let i2 = 0; i2 <= fileSegs.length; i2++) {
        seen = seen || Boolean(dp[i2]);
        next[i2] = seen;
      }
    } else {
      for (let i2 = 1; i2 <= fileSegs.length; i2++) {
        if (dp[i2 - 1] && matchSegmentWildcard(fileSegs[i2 - 1] ?? "", pat)) {
          next[i2] = true;
        }
      }
    }
    for (let i2 = 0; i2 <= fileSegs.length; i2++) {
      dp[i2] = next[i2] ?? false;
    }
  }
  return Boolean(dp[fileSegs.length]);
}

// src/shared/locales/zh-CN.ts
var ZH_CN = {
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
  "tags.groupStatsCount": "{count} \u4EFD\u8BC4\u5BA1",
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

// src/shared/locales/zh-TW.ts
var ZH_TW = {
  "common.noProject": "\u7121\u5C08\u6848",
  "common.refresh": "\u91CD\u65B0\u6574\u7406",
  "common.close": "\u95DC\u9589",
  "common.askAgent": "\u8A62\u554F\u4EE3\u7406\u7A0B\u5F0F",
  "time.justNow": "\u525B\u525B",
  "time.minutesAgo": "{n} \u5206\u9418\u524D",
  "time.hoursAgo": "{n} \u5C0F\u6642\u524D",
  "time.daysAgo": "{n} \u5929\u524D",
  "status.nudging": "\u76F8\u8F03\u65BC {base}\uFF0C\u6709 {count} \u500B\u908F\u8F2F\u6A94\u6848\u8B8A\u66F4\uFF08+{add}/-{del}\uFF09\u2014 \u6B64\u6B21\u63D0\u4EA4\u5C1A\u672A\u5BE9\u67E5",
  "status.fresh": "\u5DF2\u5BE9\u67E5 \u2022 {head} \u5DF2\u662F\u6700\u65B0\u7248\u672C",
  "status.changedVsBase": "\u76F8\u8F03\u65BC {base}\uFF0C\u5171\u8B8A\u66F4 {total} \u500B\u6A94\u6848\uFF0C\u5176\u4E2D {logic} \u500B\u662F\u908F\u8F2F\u6A94\u6848",
  "status.ready": "\u53EF\u4EE5\u8349\u64EC\u5BE9\u67E5\u6216\u8AAA\u660E\u6D41\u7A0B",
  "toast.promptDrafted": "\u5DF2\u5728\u5C0D\u8A71\u8F38\u5165\u6846\u8349\u64EC Whiteboard \u5BE9\u67E5\u63D0\u793A\u8A5E\u3002",
  "toast.smallModelFailed": "Small Model \u57F7\u884C\u5931\u6557\uFF1A{error}",
  "toast.quickDraftSaved": "\u5DF2\u5132\u5B58 Small Model \u7522\u751F\u7684\u5FEB\u901F\u8349\u7A3F\u3002",
  "toast.hunkSummarySaved": "\u5DF2\u5132\u5B58 Small Model \u70BA {filePath} \u7522\u751F\u7684\u6458\u8981\u3002",
  "toast.contextSent": "\u5DF2\u5C07\u76F8\u95DC\u5167\u5BB9\u586B\u5165\u5C0D\u8A71\u8F38\u5165\u6846\uFF0C\u8ACB\u78BA\u8A8D\u5F8C\u6309\u300C\u50B3\u9001\u300D\u3002",
  "toast.verifyNode": "\u9A57\u8B49 {label}",
  "toast.decisionTitle": "\u6C7A\u7B56\uFF1A{title}",
  "toast.promptInserted": "\u5DF2\u5C07\u5206\u652F\u5BE9\u67E5\u63D0\u793A\u8A5E\u586B\u5165\u5C0D\u8A71\u8F38\u5165\u6846\u3002",
  "toast.noChangedFiles": "\u5728 {base} \u8207 {head} \u4E4B\u9593\u627E\u4E0D\u5230\u8B8A\u66F4\u7684\u6A94\u6848\u3002",
  "toast.quickDraftCreatedTruncated": "\u5DF2\u5EFA\u7ACB\u5FEB\u901F\u8349\u7A3F\uFF08\u53D7 Small Model \u5BB9\u91CF\u9650\u5236\uFF0C\u50C5\u7D0D\u5165 {included}/{total} \u500B\u6A94\u6848\uFF09\u3002",
  "toast.quickDraftCreated": "\u5DF2\u6839\u64DA {base}...{head} \u5EFA\u7ACB\u5FEB\u901F\u8349\u7A3F\u3002",
  "toast.liveLoopEnabled": "\u5DF2\u70BA {project} \u555F\u7528\u5373\u6642\u8FFD\u8E64\u4EE5\u8A18\u9304\u6C7A\u7B56\u3002",
  "toast.liveLoopCleared": "\u5DF2\u6E05\u9664 {project} \u7684\u5373\u6642\u8FFD\u8E64\u6307\u4EE4\uFF08\u6309\u9700\u6A21\u5F0F\uFF09\u3002",
  "toast.instructionsRejected": '\u7121\u6CD5\u5957\u7528\u5DE5\u4F5C\u5340\u6307\u4EE4\uFF1A\u4E3B\u7A0B\u5F0F\u62D2\u7D55\u66F4\u65B0\u5DE5\u4F5C\u5340\u6307\u4EE4\u3002\u8ACB\u5728 Settings \u2192 Extensions \u4E2D\u5141\u8A31 "instructions"\u3002',
  "toast.instructionsWarning": '\u7121\u6CD5\u5957\u7528\u5DE5\u4F5C\u5340\u6307\u4EE4\uFF1A{warning}\u3002\u8ACB\u5728 Settings \u2192 Extensions \u4E2D\u5141\u8A31 "instructions"\u3002',
  "toast.summarizeAdded": "\u5DF2\u70BA {filePath} \u65B0\u589E {count} \u7B46\u865B\u64EC\u78BC\u6458\u8981\u3002",
  "toast.refreshPromptInserted": "\u5DF2\u5C07\u66F4\u65B0\u5BE9\u67E5\u7684\u63D0\u793A\u8A5E\u586B\u5165\u5C0D\u8A71\u8F38\u5165\u6846\u3002",
  "toast.unexplainedFileTitle": "\u672A\u8AAA\u660E\u7684\u6A94\u6848\uFF1A{filePath}",
  "toast.explainFlowPromptInserted": "\u5DF2\u5C07\u8CC7\u6599\u6D41\u5C0E\u89BD\u63D0\u793A\u8A5E\u586B\u5165\u5C0D\u8A71\u8F38\u5165\u6846\uFF0C\u6309\u300C\u50B3\u9001\u300D\u5373\u53EF\u89C0\u770B\u7E6A\u5716\u904E\u7A0B\u3002",
  "toast.copiedMarkdown": "\u5DF2\u5C07 Markdown + Mermaid \u5BE9\u67E5\u5167\u5BB9\u8907\u88FD\u5230\u526A\u8CBC\u7C3F\u3002",
  "toast.copyMarkdownFailed": "\u7121\u6CD5\u5B58\u53D6\u526A\u8CBC\u7C3F\uFF0C\u8ACB\u6539\u7528 Export \u2192 Save Markdown (.md)\u3002",
  "toast.exportSaved": "\u5DF2\u5C07 {filename}\uFF08{sizeKb} KB\uFF09\u5132\u5B58\u81F3 {outputPath}",
  "toast.exportSavedTruncated": "\u5DF2\u5C07 {filename}\uFF08{sizeKb} KB\uFF09\u5132\u5B58\u81F3 ...{tail}",
  "settings.postTurn": "\u6BCF\u8F2A\u5C0D\u8A71\u7D50\u675F\u5F8C\uFF1A",
  "settings.modeOff": "\u95DC\u9589",
  "settings.modeNudge": "\u63D0\u9192",
  "settings.modeAutoDraft": "\u81EA\u52D5\u8349\u64EC",
  "settings.minLogicFiles": "\u6700\u5C11\u908F\u8F2F\u6A94\u6848\u6578\uFF1A",
  "settings.decisions": "\u6C7A\u7B56\uFF1A",
  "settings.onDemand": "\u6309\u9700",
  "settings.liveLoop": "\u5373\u6642\u8FFD\u8E64",
  "settings.decisionTrackingTitle": "\u9078\u64C7\u53EA\u5728\u300C\u65BC\u5C0D\u8A71\u4E2D\u5BE9\u67E5\u300D\u6642\u8A18\u9304\u6C7A\u7B56\uFF08\u6309\u9700\uFF09\uFF0C\u6216\u5728\u5C0D\u8A71\u671F\u9593\u900F\u904E\u5DE5\u4F5C\u5340\u6307\u4EE4\u8A18\u9304\u6C7A\u7B56\uFF08\u5373\u6642\u8FFD\u8E64\uFF09",
  "settings.decisionsHint": "\u5DF2\u77E5\u9650\u5236\uFF1A\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09\u53EA\u8B80\u53D6 git diff\uFF0C\u7121\u6CD5\u8A18\u9304\u6C7A\u7B56\u3002\u8ACB\u4F7F\u7528\u300C\u65BC\u5C0D\u8A71\u4E2D\u5BE9\u67E5\u300D\u6216\u300C\u5373\u6642\u8FFD\u8E64\u300D\u3002",
  "settings.done": "\u5B8C\u6210",
  "settings.language": "\u8A9E\u8A00",
  "settings.localeAuto": "\u81EA\u52D5",
  "settings.button": "\u8A2D\u5B9A",
  "settings.title": "\u8A2D\u5B9A\u6BCF\u8F2A\u5C0D\u8A71\u7D50\u675F\u5F8C\u7684\u81EA\u52D5\u5BE9\u67E5\uFF0C\u4EE5\u53CA\u6C7A\u7B56\u7684\u5373\u6642\u8FFD\u8E64\u65B9\u5F0F",
  "export.title": "\u5C07\u5BE9\u67E5\u532F\u51FA\u70BA Markdown \u6216\u53EF\u7368\u7ACB\u958B\u555F\u7684\u4E92\u52D5\u5F0F HTML",
  "export.button": "\u532F\u51FA",
  "export.saving": "\u5132\u5B58\u4E2D\u2026",
  "export.copyMarkdown": "\u8907\u88FD Markdown",
  "export.copyMarkdownDesc": "\u8CBC\u5230 PR / MR \u7684\u8AAA\u660E\u6216\u7559\u8A00\u4E2D",
  "export.saveMarkdown": "\u5132\u5B58 Markdown (.md)",
  "export.saveMarkdownDesc": "\u5132\u5B58\u81F3 Whiteboard \u7684 exports/\uFF0C\u4E26\u63D0\u4F9B\u300C\u8907\u88FD\u8DEF\u5F91\u300D\u9078\u9805",
  "export.saveHtml": "\u5132\u5B58\u4E92\u52D5\u5F0F HTML (.html)",
  "export.saveHtmlDesc": "\u5C07\u7368\u7ACB\u6AA2\u8996\u5668\u5132\u5B58\u81F3 exports/\uFF0C\u4F9B PR / MR \u4F5C\u70BA\u6210\u54C1\u4F7F\u7528",
  "review.backToReviews": "\u2190 \u5BE9\u67E5\u6E05\u55AE",
  "review.switchProjectTitle": "\u5207\u63DB\u5C08\u6848\u5DE5\u4F5C\u5340",
  "review.staleTitle": "\u8A18\u9304\u7684 HEAD \u70BA {recorded} \u2192 \u76EE\u524D\u70BA {current}\u3002\u9EDE\u9078\u4EE5\u8349\u64EC\u66F4\u65B0\u63D0\u793A\u8A5E\u3002",
  "review.staleRefreshCount": "\u5DF2\u904E\u6642\uFF08+{count}\uFF09\u2022 \u91CD\u65B0\u6574\u7406",
  "review.staleRefresh": "\u5DF2\u904E\u6642 \u2022 \u91CD\u65B0\u6574\u7406",
  "review.viewModeTitle": "\u5207\u63DB\u6CF3\u9053\u5716\u8207\u95DC\u806F\u5716\u6AA2\u8996",
  "review.viewSwimlane": "\u6CF3\u9053\u5716",
  "review.viewGraph": "\u95DC\u806F\u5716",
  "review.densityTitle": "\u5207\u63DB\u5716\u8868\u9593\u8DDD",
  "review.densityCompact": "\u7DCA\u5BC6",
  "review.densityWide": "\u5BEC\u9B06",
  "review.tabCanvas": "\u756B\u5E03",
  "review.tabWalkthrough": "\u5C0E\u89BD",
  "review.tabDiff": "\u5DEE\u7570\uFF08{count}\uFF09",
  "review.tabDecisions": "\u6C7A\u7B56\uFF08{count}\uFF09",
  "review.autonomousCount": "{count} \u9805\u4EE3\u7406\u7A0B\u5F0F\u81EA\u4E3B\u6C7A\u7B56",
  "review.drawerToggleTitleHide": "\u5C07\u5716\u8868\u5C55\u958B\u81F3\u5168\u5BEC",
  "review.drawerToggleTitleShow": "\u986F\u793A\u5074\u908A\u9762\u677F",
  "review.hideDrawer": "\u96B1\u85CF\u5074\u908A\u9762\u677F",
  "review.showDrawer": "\u986F\u793A\u5074\u908A\u9762\u677F",
  "list.openProjectHint": "\u958B\u555F\u5C08\u6848\u5DE5\u4F5C\u5340\u5373\u53EF\u700F\u89BD Whiteboard \u5BE9\u67E5\u3002",
  "list.emptyTitle": "\u6B64\u5C08\u6848\u5C1A\u7121\u5BE9\u67E5",
  "list.emptyHint": "\u8ACB\u4EE3\u7406\u7A0B\u5F0F\u5C07\u5206\u652F\u8B8A\u66F4\u7E6A\u88FD\u6210\u5716\u8868\uFF0C\u5728 Whiteboard \u4E2D\u5BE9\u67E5\u3002",
  "list.explainChanges": "\u5728 Whiteboard \u4E2D\u8AAA\u660E\u8B8A\u66F4",
  "list.explainPrefix": "\u8AAA\u660E",
  "list.diagrams_one": "{count} \u5F35\u5716\u8868",
  "list.diagrams_many": "{count} \u5F35\u5716\u8868",
  "list.decisions_one": "{count} \u9805\u6C7A\u7B56",
  "list.decisions_many": "{count} \u9805\u6C7A\u7B56",
  "list.explainPlaceholder": "\u8AAA\u660E\u8CC7\u6599\u6D41\u2026",
  "list.explainButton": "\u8AAA\u660E",
  "tags.viewByProject": "\u4F9D\u5C08\u6848",
  "tags.viewByTags": "\u4F9D\u6A19\u7C64",
  "tags.viewToggleTitle": "\u5728\u4F9D\u5C08\u6848\u6AA2\u8996\u8207\u4F9D\u6A19\u7C64\u6AA2\u8996\u4E4B\u9593\u5207\u63DB",
  "tags.groupBy": "\u5206\u7D44\u4F9D\u64DA",
  "tags.groupAuto": "\u81EA\u52D5",
  "tags.groupHint": "\u81EA\u52D5\uFF1A\u6709 task \u6A19\u7C64\u6642\u4F9D task \u5206\u7D44\uFF0C\u5426\u5247\u9078\u5E36\u8A72 kind \u6A19\u7C64\u7684\u5BE9\u67E5\u6700\u591A\u7684 kind\uFF1B\u6C92\u6709\u6240\u9078 kind \u6A19\u7C64\u7684\u5BE9\u67E5\u6B78\u5165\u672A\u6B78\u5C6C\u3002",
  "tags.currentOnly": "\u50C5\u986F\u793A\u76EE\u524D {tag}",
  "tags.currentTitle": "\u50C5\u986F\u793A\u5E36\u6709\u76EE\u524D\u76EE\u9304\u9810\u8A2D\u6A19\u7C64\u7684\u5BE9\u67E5",
  "tags.currentBadge": "\u25CF \u76EE\u524D",
  "tags.unassigned": "\u672A\u6B78\u5C6C {kind}\uFF08{count}\uFF09",
  "tags.unassignedNote": "\u6C92\u6709 {kind} \u6A19\u7C64\u7684\u5BE9\u67E5",
  "tags.unassignedAll": "\u672A\u6B78\u5C6C\uFF08{count}\uFF09",
  "tags.unassignedAllNote": "\u9084\u6C92\u6709\u4EFB\u4F55\u6A19\u7C64\uFF1B\u5728\u5361\u7247\u4E0A\u7528 \uFF0B \u65B0\u589E\u6A19\u7C64\u5F8C\u5373\u6703\u81EA\u52D5\u4F9D\u6A19\u7C64\u5206\u7D44\u3002",
  "tags.groupStats": "{count} \u4EFD\u5BE9\u67E5 \xB7 \u8DE8 {projects} \u500B\u5C08\u6848",
  "tags.groupStatsCount": "{count} \u4EFD\u5BE9\u67E5",
  "tags.filtering": "\u7BE9\u9078\u4E2D\uFF1A",
  "tags.clearFilter": "\u6E05\u9664\u7BE9\u9078",
  "tags.clearAll": "\u6E05\u9664\u7BE9\u9078\u8207\u641C\u5C0B",
  "tags.emptyTitle": "\u6C92\u6709\u7B26\u5408\u7684\u5BE9\u67E5",
  "tags.emptySub": "\u76EE\u524D\u7BE9\u9078\u689D\u4EF6\uFF08\u6A19\u7C64\u7BE9\u9078 / \u50C5\u76EE\u524D / \u641C\u5C0B\uFF09\u4E0B\u6C92\u6709\u5BE9\u67E5\uFF0C\u8A66\u8A66\u6E05\u9664\u5F8C\u91CD\u770B\u3002",
  "tags.emptyNoTags": "\u9084\u6C92\u6709\u5E36\u6A19\u7C64\u7684\u5BE9\u67E5",
  "tags.emptyNoTagsHint": "\u65B0\u589E\u5E36\u6A19\u7C64\u7684\u5BE9\u67E5\uFF0C\u6216\u5EFA\u7ACB\u5BE9\u67E5\u5F8C\u5728\u4F9D\u6A19\u7C64\u6AA2\u8996\u88E1\u65B0\u589E\u6A19\u7C64\u3002",
  "tags.loadFailed": "\u8F09\u5165\u5BE9\u67E5\u5931\u6557\uFF1A{error}",
  "tags.searchPlaceholder": "\u641C\u5C0B\u6A19\u984C\u2026",
  "tags.addPlaceholder": "kind:value\uFF0C\u6309 Enter \u65B0\u589E",
  "tags.addButton": "\u65B0\u589E",
  "tags.addHint": "\u5C0F\u5BEB kind + \u5192\u865F + \u503C\uFF0C\u4F8B\u5982 pr:12\u3001repo:demo",
  "tags.invalidFormat": "\u683C\u5F0F\u7121\u6548\uFF1A\u9700\u70BA kind:value\u3002",
  "tags.duplicate": "\u6B64\u6A19\u7C64\u5DF2\u5B58\u5728\u3002",
  "tags.limit": "\u6BCF\u4EFD\u5BE9\u67E5\u6700\u591A {max} \u500B\u6A19\u7C64\u3002",
  "tags.saved": "\u5DF2\u5132\u5B58",
  "tags.saveFailed": "\u5132\u5B58\u6A19\u7C64\u5931\u6557\uFF1A{error}",
  "tags.removeTitle": "\u79FB\u9664\u6A19\u7C64 {tag}",
  "tags.noTagsOnReview": "\u66AB\u7121\u6A19\u7C64",
  "tags.reviewsPane": "\u5BE9\u67E5\u6E05\u55AE",
  "tags.collapseList": "\u6536\u5408\u6E05\u55AE",
  "tags.expandList": "\u5C55\u958B\u6E05\u55AE",
  "tags.collapseGroup": "\u6536\u5408\u5206\u7D44",
  "tags.expandGroup": "\u5C55\u958B\u5206\u7D44",
  "tags.loading": "\u6B63\u5728\u8F09\u5165\u5BE9\u67E5\u2026",
  "tags.projectPill": "\u5C08\u6848\uFF1A",
  "explain.placeholder": "\u8981\u8ACB\u4EE3\u7406\u7A0B\u5F0F\u7E6A\u88FD\u54EA\u500B\u8CC7\u6599\u6D41\uFF1F\uFF08\u4F8B\u5982\u300C\u6210\u672C\u4E2D\u5FC3\u4EA4\u63A5\u6D41\u7A0B\u300D\uFF09",
  "explain.draftPrompt": "\u8349\u64EC\u63D0\u793A\u8A5E",
  "explain.cancel": "\u53D6\u6D88",
  "explain.explainFlow": "\u8AAA\u660E\u6D41\u7A0B",
  "explain.quickDraftTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u6839\u64DA git diff \u8349\u64EC\u5BE9\u67E5\uFF08\u5DF2\u77E5\u9650\u5236\uFF1A\u53EA\u8B80\u53D6 git diff\uFF0C\u7121\u6CD5\u8A18\u9304\u5C0D\u8A71\u4E2D\u7684\u6C7A\u7B56\uFF09",
  "explain.drafting": "\u8349\u64EC\u4E2D\u2026",
  "explain.quickDraft": "\u5FEB\u901F\u8349\u7A3F",
  "explain.reviewInChat": "\u65BC\u5C0D\u8A71\u4E2D\u5BE9\u67E5",
  "explain.muteTitle": "\u95DC\u9589\u6B64\u6B21\u63D0\u4EA4\u7684\u9192\u76EE\u63D0\u9192",
  "explain.mute": "\u95DC\u9589\u63D0\u9192",
  "canvas.noDiagrams": "\u6B64\u5BE9\u67E5\u5C1A\u7121\u5716\u8868\u3002",
  "canvas.noDiagramsTitle": "\u5C1A\u7121 Whiteboard \u5716\u8868",
  "canvas.noDiagramsTitleFor": "{project} \u5C1A\u7121 Whiteboard \u5716\u8868",
  "canvas.emptyHint": "\u8ACB OpenCode \u4EE3\u7406\u7A0B\u5F0F\u8AAA\u660E\u4EFB\u4E00\u5206\u652F\u7684\u8CC7\u6599\u6D41\uFF0C\u6216\u4F7F\u7528\u9023\u7D50\u81F3\u7A0B\u5F0F\u78BC\u7684\u5716\u8868\u5BE9\u67E5\u5206\u652F\u8B8A\u66F4\u3002",
  "canvas.openWorkspaceHint": "\u5728 OpenChamber \u4E2D\u958B\u555F\u5C08\u6848\u5DE5\u4F5C\u5340\u5373\u53EF\u6AA2\u8996 Whiteboard \u5BE9\u67E5\u3002",
  "canvas.explainPlaceholder": "\u8981\u8AAA\u660E\u54EA\u500B\u90E8\u5206\u7684\u8CC7\u6599\u6D41\uFF1F\uFF08\u4F8B\u5982\u300C\u4EA4\u63A5\u5C0D\u8A71\u65B9\u584A\u300D\uFF09",
  "canvas.explainDataFlow": "\u8AAA\u660E\u8CC7\u6599\u6D41",
  "canvas.quickDraftTitle": "\u76F4\u63A5\u4F7F\u7528 OpenChamber \u7684 Small Model \u8349\u64EC\u5BE9\u67E5\uFF08\u5DF2\u77E5\u9650\u5236\uFF1A\u53EA\u8B80\u53D6 git diff\uFF0C\u7121\u6CD5\u8A18\u9304\u5C0D\u8A71\u4E2D\u7684\u6C7A\u7B56\uFF09",
  "canvas.draftingReview": "\u6B63\u5728\u8349\u64EC\u5BE9\u67E5\u2026",
  "canvas.quickDraftSmallModel": "\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09",
  "canvas.reviewBranchDiffChat": "\u5BE9\u67E5\u5206\u652F\u5DEE\u7570\uFF08\u5C0D\u8A71\uFF09",
  "canvas.resizeTitle": "\u62D6\u66F3\u4EE5\u8ABF\u6574\u756B\u5E03\u8207\u5074\u908A\u9762\u677F\u5927\u5C0F",
  "canvas.layoutFailed": "\u7121\u6CD5\u6392\u5217\u5716\u8868\uFF1A{message}",
  "canvas.prev": "\u4E0A\u4E00\u6B65",
  "canvas.next": "\u4E0B\u4E00\u6B65",
  "canvas.start": "\u958B\u59CB",
  "canvas.reset": "\u91CD\u8A2D",
  "canvas.walkthroughSteps": "\u5C0E\u89BD\uFF08{count} \u500B\u6B65\u9A5F\uFF09",
  "canvas.stepProgress": "\u6B65\u9A5F {index}/{total}",
  "canvas.stepProgressLabel": "\u6B65\u9A5F {index}/{total}\uFF1A{label}",
  "canvas.stepLabel": "\u6B65\u9A5F {n}",
  "canvas.askAgent": "\u8A62\u554F\u4EE3\u7406\u7A0B\u5F0F",
  "canvas.askAgentTitle": "\u5C31\u6B64\u7BC0\u9EDE\u8A62\u554F OpenCode \u4EE3\u7406\u7A0B\u5F0F",
  "canvas.sequenceNoParticipants": "\u6B64\u5FAA\u5E8F\u5716\u5C1A\u7121\u53C3\u8207\u8005\u3002",
  "canvas.sequenceNoMessages": "\u6B64\u5716\u5C1A\u672A\u8A18\u9304\u4EFB\u4F55\u5FAA\u5E8F\u8A0A\u606F\u3002",
  "nodeKind.service": "\u670D\u52D9",
  "nodeKind.component": "\u5143\u4EF6",
  "nodeKind.database": "\u8CC7\u6599\u5EAB",
  "nodeKind.actor": "\u53C3\u8207\u8005",
  "nodeKind.function": "\u51FD\u5F0F",
  "nodeKind.entity": "\u5BE6\u9AD4",
  "changeStatus.added": "\u5DF2\u65B0\u589E",
  "changeStatus.modified": "\u5DF2\u4FEE\u6539",
  "changeStatus.deleted": "\u5DF2\u522A\u9664",
  "changeStatus.unchanged": "\u672A\u8B8A\u66F4",
  "severity.security": "\u8CC7\u5B89",
  "severity.breaking": "\u4E0D\u76F8\u5BB9\u8B8A\u66F4",
  "severity.warning": "\u8B66\u544A",
  "severity.info": "\u5099\u8A3B",
  "category.logic": "\u908F\u8F2F",
  "category.test": "\u6E2C\u8A66",
  "category.docs": "\u6587\u4EF6",
  "category.config": "\u8A2D\u5B9A",
  "category.generated": "\u81EA\u52D5\u7522\u751F",
  "importance.high": "\u9AD8",
  "importance.medium": "\u4E2D",
  "importance.low": "\u4F4E",
  "autonomy.agent-autonomous": "\u4EE3\u7406\u7A0B\u5F0F\u81EA\u4E3B",
  "autonomy.user-directed": "\u4F7F\u7528\u8005\u6307\u5B9A",
  "diff.verifiedCount": "\u5DF2\u9A57\u8B49 {verified}/{total} \u500B\u908F\u8F2F\u6A94\u6848",
  "diff.foldedNonLogic": "\u5DF2\u647A\u758A {count} \u500B\u975E\u908F\u8F2F\u6A94\u6848",
  "diff.unexplainedCount": "{count} \u500B\u672A\u8AAA\u660E",
  "diff.verifyLogic": "\u9A57\u8B49\u908F\u8F2F",
  "diff.reset": "\u91CD\u8A2D",
  "diff.lensesLabel": "\u6AA2\u8996\u89D2\u5EA6",
  "diff.lensAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "diff.filterAll": "\u5168\u90E8",
  "diff.filterLogic": "\u50C5\u908F\u8F2F",
  "diff.filterUnexplained": "\u672A\u8AAA\u660E",
  "diff.filterTests": "\u6E2C\u8A66",
  "diff.filterDocs": "\u6587\u4EF6",
  "diff.filterOther": "\u5176\u4ED6",
  "diff.searchPlaceholder": "\u7BE9\u9078\u6A94\u6848\u6216\u7B26\u865F\uFF08/\uFF09",
  "diff.loading": "\u6B63\u5728\u8F09\u5165 git diff\u2026",
  "diff.emptyNoChanges": "\u6BD4\u8F03\u9019\u4E9B\u5206\u652F\u5F8C\uFF0C\u672A\u767C\u73FE\u6A94\u6848\u8B8A\u66F4\u3002",
  "diff.emptyNoMatch": "\u6C92\u6709\u8B8A\u66F4\u7684\u6A94\u6848\u7B26\u5408\u6240\u9078\u7684\u7BE9\u9078\u689D\u4EF6\u3002",
  "diff.verifiedTitleOn": "\u5DF2\u6A19\u793A\u70BA\u5DF2\u9A57\u8B49\uFF08\u9EDE\u9078\u4EE5\u53D6\u6D88\u6A19\u793A\uFF09",
  "diff.verifiedTitleOff": "\u5C07\u6A94\u6848\u6A19\u793A\u70BA\u5DF2\u9A57\u8B49",
  "diff.highlightTitle": "\u9192\u76EE\u986F\u793A\u5716\u8868\u4E2D\u53C3\u7167\u6B64\u6A94\u6848\u7684\u7BC0\u9EDE\u8207\u9023\u7DDA",
  "diff.canvas": "\u756B\u5E03",
  "diff.unexplainedTitle": "\u5716\u8868\u3001\u6C7A\u7B56\u53CA\u865B\u64EC\u78BC\u6458\u8981\u4E2D\u90FD\u6C92\u6709\u6307\u5411\u6B64\u5DF2\u4FEE\u6539\u908F\u8F2F\u6A94\u6848\u7684\u9328\u9EDE",
  "diff.unexplainedBadge": "\u672A\u8AAA\u660E",
  "diff.overrides_one": "{count} \u7B46\u6458\u8981",
  "diff.overrides_many": "{count} \u7B46\u6458\u8981",
  "diff.notReferenced": "\u6C92\u6709\u4EFB\u4F55\u5716\u8868\u7BC0\u9EDE\u3001\u9023\u7DDA\u6216\u6C7A\u7B56\u53C3\u7167\u6B64\u6A94\u6848\u3002",
  "diff.symbolTitle": "{kind} {symbol}\uFF08\u7B2C {start}-{end} \u884C\uFF0C{source}\uFF09",
  "diff.pseudocodeSummary": "\u865B\u64EC\u78BC\u6458\u8981",
  "diff.resummarizeTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u91CD\u65B0\u7522\u751F\u865B\u64EC\u78BC\u6458\u8981",
  "diff.summarizing": "\u6B63\u5728\u7522\u751F\u6458\u8981\u2026",
  "diff.resummarize": "\u91CD\u65B0\u7522\u751F\u6458\u8981",
  "diff.hideRawDiff": "\u96B1\u85CF\u539F\u59CB\u5DEE\u7570",
  "diff.showRawDiff": "\u986F\u793A\u539F\u59CB\u5DEE\u7570",
  "diff.noPseudocode": "\u5C1A\u7121\u865B\u64EC\u78BC\u6458\u8981\u3002",
  "diff.summarizeTitle": "\u4F7F\u7528 OpenChamber \u7684 Small Model \u70BA\u8B8A\u66F4\u7684\u51FD\u5F0F\u6216\u5DEE\u7570\u5340\u584A\u7522\u751F\u6458\u8981",
  "diff.summarizeSmallModel": "\u7522\u751F\u6458\u8981\uFF08Small Model\uFF09",
  "diff.binaryOrEmpty": "\u4E8C\u9032\u4F4D\u6216\u7A7A\u767D\u5DEE\u7570\uFF08{status}\uFF09",
  "decisions.all": "\u5168\u90E8",
  "decisions.agentAutonomous": "\u4EE3\u7406\u7A0B\u5F0F\u81EA\u4E3B",
  "decisions.userDirected": "\u4F7F\u7528\u8005\u6307\u5B9A",
  "decisions.emptyHint": "\u6B64\u5BE9\u67E5\u5C1A\u7121\u6C7A\u7B56\u7D00\u9304\u3002\u5DF2\u77E5\u9650\u5236\uFF1A\u5FEB\u901F\u8349\u7A3F\uFF08Small Model\uFF09\u53EA\u8B80\u53D6 git diff\uFF0C\u7121\u6CD5\u8A18\u9304\u6C7A\u7B56\u3002\u8ACB\u5728\u64B0\u5BEB\u7A0B\u5F0F\u7684\u5C0D\u8A71\u4E2D\u57F7\u884C\u300C\u65BC\u5C0D\u8A71\u4E2D\u5BE9\u67E5\u300D\uFF0C\u6216\u555F\u7528 Settings \u2192 Decisions: Live Loop\uFF0C\u8B93\u4EE3\u7406\u7A0B\u5F0F\u900F\u904E whiteboard_add_decision \u8A18\u9304\u54EA\u4E9B\u6C7A\u7B56\u662F\u81EA\u4E3B\u505A\u51FA\u3001\u54EA\u4E9B\u662F\u7531\u4F7F\u7528\u8005\u6307\u5B9A\u3002",
  "decisions.emptyFilter": "\u6C92\u6709\u6C7A\u7B56\u7B26\u5408\u6B64\u7BE9\u9078\u689D\u4EF6\u3002",
  "decisions.alternatives": "\u66FE\u8003\u616E\u7684\u66FF\u4EE3\u65B9\u6848\uFF1A",
  "decisions.askAgent": "\u5C31\u6B64\u8A62\u554F\u4EE3\u7406\u7A0B\u5F0F",
  "flow.overview": "\u7E3D\u89BD",
  "flow.steps": "\u6D41\u7A0B\u6B65\u9A5F\uFF08{count}\uFF09",
  "flow.anchoredComponents": "\u5DF2\u9023\u7D50\u81F3\u7A0B\u5F0F\u78BC\u7684\u5143\u4EF6\uFF08{count}\uFF09",
  "snippet.anchoredCode": "\u9328\u9EDE\u6240\u5728\u7684\u7A0B\u5F0F\u78BC",
  "snippet.viewInDiff": "\u5728\u5DEE\u7570\u4E2D\u6AA2\u8996",
  "snippet.close": "\u95DC\u9589",
  "snippet.loading": "\u6B63\u5728\u8F09\u5165\u6A94\u6848\u7247\u6BB5\u2026",
  "callouts.title": "\u6A19\u8A3B\u8207\u98A8\u96AA\uFF08{n}\uFF09",
  "md.title": "# Whiteboard \u5BE9\u67E5\uFF1A{summary}",
  "md.scope": "- **\u7BC4\u570D\uFF1A** {scope}{shaNote}",
  "md.reviewId": "- **\u5BE9\u67E5 ID\uFF1A** `{id}`",
  "md.updated": "- **\u66F4\u65B0\u6642\u9593\uFF1A** {updatedAt}",
  "md.parentReview": "- **\u5806\u758A\u4E2D\u7684\u4E0A\u5C64\u5BE9\u67E5\uFF1A** `{parentId}`",
  "md.calloutsHeading": "## \u6A19\u8A3B\u8207\u98A8\u96AA",
  "md.diagramsHeading": "## \u5716\u8868",
  "md.decisionsHeading": "## \u6C7A\u7B56",
  "md.changedFilesHeading": "## \u8B8A\u66F4\u7684\u6A94\u6848",
  "md.otherChangedFilesHeading": "### \u5176\u4ED6\u8B8A\u66F4\u7684\u6A94\u6848",
  "md.tableHeader": "| \u6A94\u6848 | \u985E\u5225 | \u5DEE\u7570 |",
  "md.rationale": "\u7406\u7531\uFF1A{text}",
  "md.alternatives": "\u66FE\u8003\u616E\u7684\u66FF\u4EE3\u65B9\u6848\uFF1A{text}",
  "md.explainFlow": "\u8AAA\u660E\u6D41\u7A0B",
  "md.step": "\u6B65\u9A5F",
  "wb.untitled": "Whiteboard \u5BE9\u67E5",
  "wb.explainFlow": "\u8AAA\u660E\u6D41\u7A0B",
  "wb.updated": "\u66F4\u65B0\u65BC {time} UTC",
  "wb.toggleTheme": "\u5207\u63DB\u4F48\u666F\u4E3B\u984C",
  "wb.filesSummary": "{files} \u500B\u6A94\u6848\uFF08{logic} \u500B\u908F\u8F2F\u6A94\u6848\uFF0C+{add}/-{del}\uFF09",
  "wb.calloutsCount": "{count} \u5247\u6A19\u8A3B",
  "wb.decisionsCount": "{count} \u9805\u6C7A\u7B56",
  "wb.sessionReviewed": "\u672C\u6B21\u5DF2\u5BE9\u67E5 {verified}/{total} \u500B\u908F\u8F2F\u6A94\u6848",
  "wb.unexplainedFilter": "\u672A\u8AAA\u660E\uFF08{count}\uFF09",
  "wb.diagramTab": "{title}\uFF08{type}\uFF09",
  "wb.zoomOut": "\u7E2E\u5C0F -",
  "wb.fit": "\u7B26\u5408\u8996\u7A97\uFF08{percent}%\uFF09",
  "wb.zoomIn": "\u653E\u5927 +",
  "wb.selectedAnchor": "\u6240\u9078\u9328\u9EDE\uFF1A{anchor}",
  "wb.clear": "\u6E05\u9664",
  "wb.calloutsTitle": "\u6A19\u8A3B\u8207\u98A8\u96AA\uFF08{count}\uFF09",
  "wb.severity.security": "\u8CC7\u5B89",
  "wb.severity.breaking": "\u4E0D\u76F8\u5BB9\u8B8A\u66F4",
  "wb.severity.warning": "\u8B66\u544A",
  "wb.severity.info": "\u8CC7\u8A0A",
  "wb.decisionsTitle": "\u6C7A\u7B56\u7D00\u9304\uFF08{count}\uFF09",
  "wb.decisionsAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "wb.autonomyAgentTab": "\u4EE3\u7406\u7A0B\u5F0F\u81EA\u4E3B",
  "wb.autonomyUserTab": "\u4F7F\u7528\u8005\u6307\u5B9A",
  "wb.autonomy.agent-autonomous": "\u4EE3\u7406\u7A0B\u5F0F\u81EA\u4E3B",
  "wb.autonomy.user-directed": "\u4F7F\u7528\u8005\u6307\u5B9A",
  "wb.alternatives": "\u66FE\u8003\u616E\u7684\u66FF\u4EE3\u65B9\u6848\uFF1A",
  "wb.changedFilesTitle": "\u8B8A\u66F4\u7684\u6A94\u6848\uFF08{count}\uFF09",
  "wb.searchPlaceholder": "\u7BE9\u9078\u6A94\u6848\u6216\u7B26\u865F\uFF08/\uFF09",
  "wb.lenses": "\u6AA2\u8996\u89D2\u5EA6\uFF1A",
  "wb.all": "\u5168\u90E8",
  "wb.filesAll": "\u5168\u90E8\uFF08{count}\uFF09",
  "wb.filterLogic": "\u50C5\u908F\u8F2F",
  "wb.filterTests": "\u6E2C\u8A66",
  "wb.filterDocs": "\u6587\u4EF6",
  "wb.noMatch": "\u6C92\u6709\u6A94\u6848\u7B26\u5408\u76EE\u524D\u7684\u7BE9\u9078\u689D\u4EF6\u3002",
  "wb.markReviewed": "\u6A19\u793A\u70BA\u672C\u6B21\u5DF2\u5BE9\u67E5",
  "wb.unexplainedBadge": "\u672A\u8AAA\u660E",
  "wb.showSummary": "\u986F\u793A\u6458\u8981",
  "wb.showRawDiff": "\u986F\u793A\u539F\u59CB\u5DEE\u7570",
  "wb.importance.high": "\u9AD8",
  "wb.importance.medium": "\u4E2D",
  "wb.importance.low": "\u4F4E",
  "wb.nodeKind.service": "\u670D\u52D9",
  "wb.nodeKind.component": "\u5143\u4EF6",
  "wb.nodeKind.database": "\u8CC7\u6599\u5EAB",
  "wb.nodeKind.actor": "\u53C3\u8207\u8005",
  "wb.nodeKind.function": "\u51FD\u5F0F",
  "wb.nodeKind.entity": "\u5BE6\u9AD4",
  "wb.changeStatus.added": "\u5DF2\u65B0\u589E",
  "wb.changeStatus.modified": "\u5DF2\u4FEE\u6539",
  "wb.changeStatus.deleted": "\u5DF2\u522A\u9664",
  "wb.changeStatus.unchanged": "\u672A\u8B8A\u66F4",
  "serviceClient.noService": "Whiteboard \u672C\u6A5F\u670D\u52D9\u5C1A\u672A\u7372\u51C6\u4F7F\u7528\u3002\u8ACB\u5728 Settings \u2192 Extensions \u4E2D\u555F\u7528\u3002",
  "serviceClient.disabled": "Whiteboard \u64F4\u5145\u529F\u80FD\u5DF2\u5728 Settings \u2192 Extensions \u4E2D\u505C\u7528\u3002",
  "serviceClient.invalidJson": "\u670D\u52D9\u50B3\u56DE\u7684 JSON \u7121\u6548\uFF08{status}\uFF09\u3002",
  "serviceClient.httpStatus": "\u670D\u52D9\u50B3\u56DE HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "\u8ACB\u6C42\u672C\u6587\u904E\u5927\u3002",
  "serviceError.DIR_REQUIRED": '\u7F3A\u5C11\u5FC5\u8981\u7684\u67E5\u8A62\u53C3\u6578 "dir"\u3002',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u627E\u4E0D\u5230\u5C08\u6848\u76EE\u9304\uFF1A{projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u6574\u6578\u53C3\u6578 "{value}" \u7121\u6548\u3002',
  "serviceError.BODY_INVALID_JSON": "\u8ACB\u6C42\u672C\u6587\u5FC5\u9808\u662F\u6709\u6548\u7684 JSON\u3002",
  "serviceError.BODY_NOT_OBJECT": "\u8ACB\u6C42\u672C\u6587\u5FC5\u9808\u662F JSON \u7269\u4EF6\u3002",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" \u5FC5\u9808\u662F\u9663\u5217\u3002',
  "serviceError.UNAUTHORIZED": "\u672A\u7372\u6388\u6B0A",
  "serviceError.INVALID_SESSION_EVENT": "\u5DE5\u4F5C\u968E\u6BB5\u4E8B\u4EF6\u7684\u627F\u8F09\u8CC7\u6599\u7121\u6548\u3002",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking \u5FC5\u9808\u662F "on-demand" \u6216 "live-loop"\u3002',
  "serviceError.INVALID_BASE_REF": 'baseRef "{ref}" \u7121\u6548\u3002',
  "serviceError.INVALID_HEAD_REF": 'headRef "{ref}" \u7121\u6548\u3002',
  "serviceError.SUMMARY_REQUIRED": '\u5FC5\u9808\u63D0\u4F9B\u5BE9\u67E5\u7684 "summary"\u3002',
  "serviceError.INVALID_REVIEW_ID": 'reviewId "{reviewId}" \u7121\u6548\u3002',
  "serviceError.REVIEW_NOT_FOUND": '\u627E\u4E0D\u5230\u5BE9\u67E5 "{reviewId}"\u3002',
  "serviceError.NO_VALID_OVERRIDES": "\u672A\u63D0\u4F9B\u6709\u6548\u7684\u5DEE\u7570\u5340\u584A\u8986\u5BEB\u9805\u76EE\u3002",
  "serviceError.INVALID_EXPORT_FORMAT": 'format \u5FC5\u9808\u662F "html" \u6216 "markdown"\u3002',
  "serviceError.NOT_FOUND": "\u627E\u4E0D\u5230\u8CC7\u6E90",
  "serviceError.INTERNAL_ERROR": "\u4F3A\u670D\u5668\u5167\u90E8\u932F\u8AA4",
  "serviceError.INVALID_FILE_PATH": "\u76F8\u5C0D\u6A94\u6848\u8DEF\u5F91\u7121\u6548\u3002",
  "serviceError.PATH_ESCAPES_PROJECT": "\u8DEF\u5F91\u8D85\u51FA\u5C08\u6848\u76EE\u9304\u7BC4\u570D\u3002",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u7B26\u865F\u9023\u7D50\u7684\u76EE\u6A19\u8D85\u51FA\u5C08\u6848\u76EE\u9304\u7BC4\u570D\u3002",
  "serviceError.FILE_NOT_FOUND": "\u627E\u4E0D\u5230\u6A94\u6848\uFF1A{path}",
  "serviceError.NOT_REGULAR_FILE": "\u76EE\u6A19\u4E0D\u662F\u4E00\u822C\u6A94\u6848\uFF1A{path}",
  "serviceError.INVALID_TAGS": "\u6A19\u7C64\u7121\u6548\u3002"
};

// src/shared/locales/de.ts
var DE = {
  "common.noProject": "Kein Projekt",
  "common.refresh": "Aktualisieren",
  "common.close": "Schlie\xDFen",
  "common.askAgent": "Agenten fragen",
  "time.justNow": "gerade eben",
  "time.minutesAgo": "vor {n} Min.",
  "time.hoursAgo": "vor {n} Std.",
  "time.daysAgo": "vor {n} T.",
  "status.nudging": "Ge\xE4nderte Logikdateien: {count} (+{add}/-{del} gegen\xFCber {base}) \u2014 noch kein Review f\xFCr diesen Commit",
  "status.fresh": "Gepr\xFCft \u2022 {head} ist aktuell",
  "status.changedVsBase": "Ge\xE4nderte Dateien gegen\xFCber {base}: {total}, davon {logic} Logikdateien",
  "status.ready": "Bereit f\xFCr einen Review-Entwurf oder die Erkl\xE4rung eines Ablaufs",
  "toast.promptDrafted": "Prompt f\xFCr das Whiteboard-Review im Chat-Eingabefeld vorbereitet.",
  "toast.smallModelFailed": "Fehler bei Small Model: {error}",
  "toast.quickDraftSaved": "Schnellentwurf von Small Model gespeichert.",
  "toast.hunkSummarySaved": "Zusammenfassung von Small Model f\xFCr {filePath} gespeichert.",
  "toast.contextSent": "Kontext ins Chat-Eingabefeld eingef\xFCgt \u2014 bitte pr\xFCfen und auf \u201ESenden\u201C klicken.",
  "toast.verifyNode": "{label} pr\xFCfen",
  "toast.decisionTitle": "Entscheidung: {title}",
  "toast.promptInserted": "Prompt f\xFCr das Branch-Review ins Chat-Eingabefeld eingef\xFCgt.",
  "toast.noChangedFiles": "Keine ge\xE4nderten Dateien zwischen {base} und {head} gefunden.",
  "toast.quickDraftCreatedTruncated": "Schnellentwurf erstellt (Budget von Small Model reicht f\xFCr {included}/{total} Dateien).",
  "toast.quickDraftCreated": "Schnellentwurf aus {base}...{head} erstellt.",
  "toast.liveLoopEnabled": "Laufende Erfassung von Entscheidungen f\xFCr {project} aktiviert.",
  "toast.liveLoopCleared": "Anweisung zur laufenden Erfassung f\xFCr {project} entfernt (Modus \u201EBei Bedarf\u201C).",
  "toast.instructionsRejected": 'Arbeitsbereichsanweisung nicht \xFCbernommen: Der Host hat die Aktualisierung abgelehnt. Unter Settings \u2192 Extensions die Berechtigung "instructions" erteilen.',
  "toast.instructionsWarning": 'Arbeitsbereichsanweisung nicht \xFCbernommen: {warning}. Unter Settings \u2192 Extensions die Berechtigung "instructions" erteilen.',
  "toast.summarizeAdded": "Eintr\xE4ge zur Pseudocode-Zusammenfassung f\xFCr {filePath} hinzugef\xFCgt: {count}.",
  "toast.refreshPromptInserted": "Prompt zum Aktualisieren des Reviews ins Chat-Eingabefeld eingef\xFCgt.",
  "toast.unexplainedFileTitle": "Unerkl\xE4rte Datei: {filePath}",
  "toast.explainFlowPromptInserted": "Prompt f\xFCr den Rundgang durch den Datenfluss ins Chat-Eingabefeld eingef\xFCgt \u2014 auf \u201ESenden\u201C klicken, um das Diagramm entstehen zu sehen.",
  "toast.copiedMarkdown": "Review mit Markdown und Mermaid in die Zwischenablage kopiert.",
  "toast.copyMarkdownFailed": "Kein Zugriff auf die Zwischenablage \u2014 stattdessen Export \u2192 Save Markdown (.md) verwenden.",
  "toast.exportSaved": "{filename} ({sizeKb} KB) unter {outputPath} gespeichert",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) unter ...{tail} gespeichert",
  "settings.postTurn": "Nach jeder Antwort:",
  "settings.modeOff": "Aus",
  "settings.modeNudge": "Erinnerung",
  "settings.modeAutoDraft": "Automatischer Entwurf",
  "settings.minLogicFiles": "Min. Logikdateien:",
  "settings.decisions": "Entscheidungen:",
  "settings.onDemand": "Bei Bedarf",
  "settings.liveLoop": "Laufende Erfassung",
  "settings.decisionTrackingTitle": "Entscheidungen nur beim Review im Chat protokollieren (Bei Bedarf) oder bereits w\xE4hrend der Sitzung \xFCber Arbeitsbereichsanweisungen (Laufende Erfassung)",
  "settings.decisionsHint": "Bekannte Einschr\xE4nkung: Der Schnellentwurf (Small Model) liest nur git diff und erfasst keine Entscheidungen. Daf\xFCr \u201EReview im Chat\u201C oder \u201ELaufende Erfassung\u201C verwenden.",
  "settings.done": "Fertig",
  "settings.language": "Sprache",
  "settings.localeAuto": "Automatisch",
  "settings.button": "Einstellungen",
  "settings.title": "Automatische Reviews nach jeder Antwort und die laufende Erfassung von Entscheidungen konfigurieren",
  "export.title": "Review als Markdown oder als eigenst\xE4ndige interaktive HTML-Datei exportieren",
  "export.button": "Exportieren",
  "export.saving": "Wird gespeichert\u2026",
  "export.copyMarkdown": "Markdown kopieren",
  "export.copyMarkdownDesc": "In eine PR-/MR-Beschreibung oder einen Kommentar einf\xFCgen",
  "export.saveMarkdown": "Markdown speichern (.md)",
  "export.saveMarkdownDesc": "Speichert im Whiteboard-Ordner exports/ und bietet den Pfad zum Kopieren an",
  "export.saveHtml": "Interaktives HTML speichern (.html)",
  "export.saveHtmlDesc": "Speichert die eigenst\xE4ndige Ansicht f\xFCr PR-/MR-Artefakte in exports/",
  "review.backToReviews": "\u2190 Reviews",
  "review.switchProjectTitle": "Projektarbeitsbereich wechseln",
  "review.staleTitle": "Erfasster HEAD: {recorded} \u2192 aktuell: {current}. Klicken, um einen Prompt zur Aktualisierung vorzubereiten.",
  "review.staleRefreshCount": "Veraltet (+{count}) \u2022 Aktualisieren",
  "review.staleRefresh": "Veraltet \u2022 Aktualisieren",
  "review.viewModeTitle": "Zwischen Bahndiagramm und Graph wechseln",
  "review.viewSwimlane": "Bahndiagramm",
  "review.viewGraph": "Graph",
  "review.densityTitle": "Abst\xE4nde im Diagramm \xE4ndern",
  "review.densityCompact": "Kompakt",
  "review.densityWide": "Weit",
  "review.tabCanvas": "Zeichenfl\xE4che",
  "review.tabWalkthrough": "Rundgang",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "Entscheidungen ({count})",
  "review.autonomousCount": "Eigenst\xE4ndige Entscheidungen des Agenten: {count}",
  "review.drawerToggleTitleHide": "Diagramm auf volle Breite erweitern",
  "review.drawerToggleTitleShow": "Seitenleiste einblenden",
  "review.hideDrawer": "Seitenleiste ausblenden",
  "review.showDrawer": "Seitenleiste einblenden",
  "list.openProjectHint": "Einen Projektarbeitsbereich \xF6ffnen, um Whiteboard-Reviews anzusehen.",
  "list.emptyTitle": "Noch keine Reviews in diesem Projekt",
  "list.emptyHint": "Den Agenten bitten, die Branch-\xC4nderungen in einem visuellen Whiteboard-Review darzustellen.",
  "list.explainChanges": "\xC4nderungen in Whiteboard erkl\xE4ren",
  "list.explainPrefix": "Erkl\xE4ren",
  "list.diagrams_one": "{count} Diagramm",
  "list.diagrams_many": "{count} Diagramme",
  "list.decisions_one": "{count} Entscheidung",
  "list.decisions_many": "{count} Entscheidungen",
  "list.explainPlaceholder": "Datenfluss erkl\xE4ren\u2026",
  "list.explainButton": "Erkl\xE4ren",
  "tags.viewByProject": "Nach Projekt",
  "tags.viewByTags": "Nach Tags",
  "tags.viewToggleTitle": "Zwischen Projektansicht und Tag-Ansicht wechseln",
  "tags.groupBy": "Gruppieren nach",
  "tags.groupAuto": "Automatisch",
  "tags.groupHint": "Automatisch w\xE4hlt \u201Etask\u201C, wenn vorhanden, sonst die Art mit den meisten mit Tags versehenen Reviews. Reviews ohne Tag der gew\xE4hlten Art erscheinen unter Nicht zugewiesen.",
  "tags.currentOnly": "Nur aktuelles {tag}",
  "tags.currentTitle": "Nur Reviews mit dem Standard-Tag des aktuellen Verzeichnisses anzeigen",
  "tags.currentBadge": "\u25CF Aktuell",
  "tags.unassigned": "Nicht zugewiesen {kind} ({count})",
  "tags.unassignedNote": "Reviews ohne {kind}-Tag",
  "tags.unassignedAll": "Nicht zugewiesen ({count})",
  "tags.unassignedAllNote": "Noch keine Tags. F\xFCge Tags mit \uFF0B auf einer Karte hinzu, und Reviews werden automatisch nach Tags gruppiert.",
  "tags.groupStats": "{count} Reviews \xB7 \xFCber {projects} Projekte",
  "tags.groupStatsCount": "{count} Reviews",
  "tags.filtering": "Filter:",
  "tags.clearFilter": "Filter l\xF6schen",
  "tags.clearAll": "Filter & Suche l\xF6schen",
  "tags.emptyTitle": "Keine passenden Reviews",
  "tags.emptySub": "Keine Reviews entsprechen dem aktuellen Tag-Filter, der Suche oder dem Nur-aktuell-Filter. Versuche, sie zu l\xF6schen.",
  "tags.emptyNoTags": "Noch keine getaggten Reviews",
  "tags.emptyNoTagsHint": "Erstelle ein Review mit Tags oder f\xFCge nach dem Erstellen in der Tag-Ansicht Tags hinzu.",
  "tags.loadFailed": "Reviews konnten nicht geladen werden: {error}",
  "tags.searchPlaceholder": "Titel durchsuchen\u2026",
  "tags.addPlaceholder": "kind:value, Enter zum Hinzuf\xFCgen",
  "tags.addButton": "Hinzuf\xFCgen",
  "tags.addHint": "Kleingeschriebene Art + Doppelpunkt + Wert, z. B. pr:12, repo:demo",
  "tags.invalidFormat": "Ung\xFCltiges Format: kind:value erwartet.",
  "tags.duplicate": "Tag existiert bereits.",
  "tags.limit": "Ein Review kann h\xF6chstens {max} Tags haben.",
  "tags.saved": "Gespeichert",
  "tags.saveFailed": "Tags konnten nicht gespeichert werden: {error}",
  "tags.removeTitle": "Tag {tag} entfernen",
  "tags.noTagsOnReview": "Keine Tags",
  "tags.reviewsPane": "Reviews",
  "tags.collapseList": "Liste einklappen",
  "tags.expandList": "Liste ausklappen",
  "tags.collapseGroup": "Gruppe einklappen",
  "tags.expandGroup": "Gruppe ausklappen",
  "tags.loading": "Reviews werden geladen\u2026",
  "tags.projectPill": "Projekt:",
  "explain.placeholder": "Welchen Datenfluss soll der Agent zeichnen? (z. B. \u201E\xDCbergabe zwischen Kostenstellen\u201C)",
  "explain.draftPrompt": "Prompt entwerfen",
  "explain.cancel": "Abbrechen",
  "explain.explainFlow": "Ablauf erkl\xE4ren",
  "explain.quickDraftTitle": "Mit Small Model von OpenChamber einen Review-Entwurf aus git diff erstellen (bekannte Einschr\xE4nkung: nur git diff, keine Entscheidungen aus dem Chat)",
  "explain.drafting": "Entwurf wird erstellt\u2026",
  "explain.quickDraft": "Schnellentwurf",
  "explain.reviewInChat": "Review im Chat",
  "explain.muteTitle": "Hervorhebung der Erinnerung f\xFCr diesen Commit ausschalten",
  "explain.mute": "Stummschalten",
  "canvas.noDiagrams": "Dieses Review enth\xE4lt noch keine Diagramme.",
  "canvas.noDiagramsTitle": "Noch keine Whiteboard-Diagramme",
  "canvas.noDiagramsTitleFor": "Noch keine Whiteboard-Diagramme f\xFCr {project}",
  "canvas.emptyHint": "Den OpenCode-Agenten bitten, einen Datenfluss auf einem beliebigen Branch zu erkl\xE4ren oder Branch-\xC4nderungen anhand von Diagrammen mit Codeverweisen zu pr\xFCfen.",
  "canvas.openWorkspaceHint": "Einen Projektarbeitsbereich in OpenChamber \xF6ffnen, um Whiteboard-Reviews anzusehen.",
  "canvas.explainPlaceholder": "Datenfluss erkl\xE4ren f\xFCr\u2026 (z. B. \u201E\xDCbergabedialog\u201C)",
  "canvas.explainDataFlow": "Datenfluss erkl\xE4ren",
  "canvas.quickDraftTitle": "Mit Small Model von OpenChamber direkt einen Review-Entwurf erstellen (bekannte Einschr\xE4nkung: nur git diff, keine Entscheidungen aus dem Chat)",
  "canvas.draftingReview": "Review-Entwurf wird erstellt\u2026",
  "canvas.quickDraftSmallModel": "Schnellentwurf (Small Model)",
  "canvas.reviewBranchDiffChat": "Branch-Diff pr\xFCfen (Chat)",
  "canvas.resizeTitle": "Ziehen, um die Gr\xF6\xDFe von Zeichenfl\xE4che und Seitenleiste anzupassen",
  "canvas.layoutFailed": "Diagramm konnte nicht angeordnet werden: {message}",
  "canvas.prev": "Zur\xFCck",
  "canvas.next": "Weiter",
  "canvas.start": "Start",
  "canvas.reset": "Zur\xFCcksetzen",
  "canvas.walkthroughSteps": "Rundgang (Schritte: {count})",
  "canvas.stepProgress": "Schritt {index}/{total}",
  "canvas.stepProgressLabel": "Schritt {index}/{total}: {label}",
  "canvas.stepLabel": "Schritt {n}",
  "canvas.askAgent": "Agenten fragen",
  "canvas.askAgentTitle": "OpenCode-Agenten zu diesem Knoten fragen",
  "canvas.sequenceNoParticipants": "Dieses Sequenzdiagramm hat noch keine Teilnehmer.",
  "canvas.sequenceNoMessages": "In diesem Diagramm sind noch keine Nachrichten erfasst.",
  "nodeKind.service": "Dienst",
  "nodeKind.component": "Komponente",
  "nodeKind.database": "Datenbank",
  "nodeKind.actor": "Akteur",
  "nodeKind.function": "Funktion",
  "nodeKind.entity": "Entit\xE4t",
  "changeStatus.added": "hinzugef\xFCgt",
  "changeStatus.modified": "ge\xE4ndert",
  "changeStatus.deleted": "gel\xF6scht",
  "changeStatus.unchanged": "unver\xE4ndert",
  "severity.security": "SICHERHEIT",
  "severity.breaking": "INKOMPATIBEL",
  "severity.warning": "WARNUNG",
  "severity.info": "HINWEIS",
  "category.logic": "Logik",
  "category.test": "Test",
  "category.docs": "Doku",
  "category.config": "Konfiguration",
  "category.generated": "generiert",
  "importance.high": "hoch",
  "importance.medium": "mittel",
  "importance.low": "niedrig",
  "autonomy.agent-autonomous": "vom Agenten entschieden",
  "autonomy.user-directed": "vom Nutzer vorgegeben",
  "diff.verifiedCount": "Logikdateien gepr\xFCft: {verified}/{total}",
  "diff.foldedNonLogic": "Dateien ohne Logik eingeklappt: {count}",
  "diff.unexplainedCount": "{count} unerkl\xE4rt",
  "diff.verifyLogic": "Logik pr\xFCfen",
  "diff.reset": "Zur\xFCcksetzen",
  "diff.lensesLabel": "BLICKWINKEL",
  "diff.lensAll": "Alle ({count})",
  "diff.filterAll": "Alle",
  "diff.filterLogic": "Nur Logik",
  "diff.filterUnexplained": "Unerkl\xE4rt",
  "diff.filterTests": "Tests",
  "diff.filterDocs": "Doku",
  "diff.filterOther": "Sonstige",
  "diff.searchPlaceholder": "Nach Datei oder Symbol filtern (/)",
  "diff.loading": "git diff wird geladen\u2026",
  "diff.emptyNoChanges": "Keine Datei\xE4nderungen beim Vergleich dieser Branches gefunden.",
  "diff.emptyNoMatch": "Keine ge\xE4nderten Dateien f\xFCr den gew\xE4hlten Filter.",
  "diff.verifiedTitleOn": "Als gepr\xFCft markiert (zum Aufheben klicken)",
  "diff.verifiedTitleOff": "Datei als gepr\xFCft markieren",
  "diff.highlightTitle": "Diagrammknoten und Kanten hervorheben, die auf diese Datei verweisen",
  "diff.canvas": "Zeichenfl\xE4che",
  "diff.unexplainedTitle": "Kein Verweis auf diese ge\xE4nderte Logikdatei in Diagrammen, Entscheidungen oder Pseudocode-Zusammenfassungen",
  "diff.unexplainedBadge": "unerkl\xE4rt",
  "diff.overrides_one": "{count} Zusammenfassung",
  "diff.overrides_many": "{count} Zusammenfassungen",
  "diff.notReferenced": "Keine Verweise in Diagrammknoten, Kanten oder Entscheidungen.",
  "diff.symbolTitle": "{kind} {symbol} (Zeilen {start}\u2013{end}, {source})",
  "diff.pseudocodeSummary": "PSEUDOCODE-ZUSAMMENFASSUNG",
  "diff.resummarizeTitle": "Pseudocode-Zusammenfassung mit Small Model von OpenChamber neu erstellen",
  "diff.summarizing": "Wird zusammengefasst\u2026",
  "diff.resummarize": "Erneut zusammenfassen",
  "diff.hideRawDiff": "Roh-Diff ausblenden",
  "diff.showRawDiff": "Roh-Diff anzeigen",
  "diff.noPseudocode": "Noch keine Pseudocode-Zusammenfassung.",
  "diff.summarizeTitle": "Ge\xE4nderte Funktionen und Diff-Bl\xF6cke mit Small Model von OpenChamber zusammenfassen",
  "diff.summarizeSmallModel": "Zusammenfassen (Small Model)",
  "diff.binaryOrEmpty": "Bin\xE4rer oder leerer Diff ({status})",
  "decisions.all": "Alle",
  "decisions.agentAutonomous": "Vom Agenten entschieden",
  "decisions.userDirected": "Vom Nutzer vorgegeben",
  "decisions.emptyHint": "F\xFCr dieses Review wurden noch keine Entscheidungen protokolliert. Bekannte Einschr\xE4nkung: Der Schnellentwurf (Small Model) liest nur git diff und erfasst keine Entscheidungen. In der Programmiersitzung \u201EReview im Chat\u201C starten oder Settings \u2192 Decisions: Live Loop aktivieren, damit der Agent \xFCber whiteboard_add_decision eigene und vom Nutzer vorgegebene Entscheidungen protokolliert.",
  "decisions.emptyFilter": "Keine Entscheidungen f\xFCr diesen Filter.",
  "decisions.alternatives": "Erwogene Alternativen:",
  "decisions.askAgent": "Agenten dazu fragen",
  "flow.overview": "\xDCBERSICHT",
  "flow.steps": "ABLAUFSCHRITTE ({count})",
  "flow.anchoredComponents": "MIT CODE VERKN\xDCPFTE KOMPONENTEN ({count})",
  "snippet.anchoredCode": "Verkn\xFCpfter Code",
  "snippet.viewInDiff": "Im Diff anzeigen",
  "snippet.close": "Schlie\xDFen",
  "snippet.loading": "Dateiausschnitt wird geladen\u2026",
  "callouts.title": "Hinweise & Risiken ({n})",
  "md.title": "# Whiteboard-Review: {summary}",
  "md.scope": "- **Umfang:** {scope}{shaNote}",
  "md.reviewId": "- **Review-ID:** `{id}`",
  "md.updated": "- **Aktualisiert:** {updatedAt}",
  "md.parentReview": "- **\xDCbergeordnetes Review im Stapel:** `{parentId}`",
  "md.calloutsHeading": "## Hinweise & Risiken",
  "md.diagramsHeading": "## Diagramme",
  "md.decisionsHeading": "## Entscheidungen",
  "md.changedFilesHeading": "## Ge\xE4nderte Dateien",
  "md.otherChangedFilesHeading": "### Weitere ge\xE4nderte Dateien",
  "md.tableHeader": "| Datei | Kategorie | Diff |",
  "md.rationale": "Begr\xFCndung: {text}",
  "md.alternatives": "Erwogene Alternativen: {text}",
  "md.explainFlow": "Ablauf erkl\xE4ren",
  "md.step": "Schritt",
  "wb.untitled": "Whiteboard-Review",
  "wb.explainFlow": "Ablauf erkl\xE4ren",
  "wb.updated": "Aktualisiert: {time} UTC",
  "wb.toggleTheme": "Farbschema wechseln",
  "wb.filesSummary": "Dateien: {files} (davon {logic} Logikdateien, +{add}/-{del})",
  "wb.calloutsCount": "Hinweise: {count}",
  "wb.decisionsCount": "Entscheidungen: {count}",
  "wb.sessionReviewed": "In dieser Sitzung gepr\xFCfte Logikdateien: {verified}/{total}",
  "wb.unexplainedFilter": "Unerkl\xE4rt ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Einpassen ({percent} %)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "Gew\xE4hlter Anker: {anchor}",
  "wb.clear": "Auswahl aufheben",
  "wb.calloutsTitle": "Hinweise & Risiken ({count})",
  "wb.severity.security": "SICHERHEIT",
  "wb.severity.breaking": "INKOMPATIBEL",
  "wb.severity.warning": "WARNUNG",
  "wb.severity.info": "INFO",
  "wb.decisionsTitle": "Entscheidungsprotokoll ({count})",
  "wb.decisionsAll": "Alle ({count})",
  "wb.autonomyAgentTab": "Vom Agenten entschieden",
  "wb.autonomyUserTab": "Vom Nutzer vorgegeben",
  "wb.autonomy.agent-autonomous": "vom Agenten entschieden",
  "wb.autonomy.user-directed": "vom Nutzer vorgegeben",
  "wb.alternatives": "Erwogene Alternativen:",
  "wb.changedFilesTitle": "Ge\xE4nderte Dateien ({count})",
  "wb.searchPlaceholder": "Nach Datei oder Symbol filtern (/)",
  "wb.lenses": "Blickwinkel:",
  "wb.all": "Alle",
  "wb.filesAll": "Alle ({count})",
  "wb.filterLogic": "Nur Logik",
  "wb.filterTests": "Tests",
  "wb.filterDocs": "Doku",
  "wb.noMatch": "Keine Dateien f\xFCr den aktuellen Filter.",
  "wb.markReviewed": "F\xFCr diese Sitzung als gepr\xFCft markieren",
  "wb.unexplainedBadge": "unerkl\xE4rt",
  "wb.showSummary": "Zusammenfassung anzeigen",
  "wb.showRawDiff": "Roh-Diff anzeigen",
  "wb.importance.high": "HOCH",
  "wb.importance.medium": "MITTEL",
  "wb.importance.low": "NIEDRIG",
  "wb.nodeKind.service": "DIENST",
  "wb.nodeKind.component": "KOMPONENTE",
  "wb.nodeKind.database": "DATENBANK",
  "wb.nodeKind.actor": "AKTEUR",
  "wb.nodeKind.function": "FUNKTION",
  "wb.nodeKind.entity": "ENTIT\xC4T",
  "wb.changeStatus.added": "HINZUGEF\xDCGT",
  "wb.changeStatus.modified": "GE\xC4NDERT",
  "wb.changeStatus.deleted": "GEL\xD6SCHT",
  "wb.changeStatus.unchanged": "UNVER\xC4NDERT",
  "serviceClient.noService": "Der lokale Whiteboard-Dienst ist noch nicht freigegeben. Unter Settings \u2192 Extensions aktivieren.",
  "serviceClient.disabled": "Die Whiteboard-Erweiterung ist unter Settings \u2192 Extensions deaktiviert.",
  "serviceClient.invalidJson": "Ung\xFCltiges JSON vom Dienst ({status}).",
  "serviceClient.httpStatus": "Dienst meldet HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "Anfrageinhalt zu gro\xDF.",
  "serviceError.DIR_REQUIRED": 'Der erforderliche Abfrageparameter "dir" fehlt.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Projektverzeichnis nicht gefunden: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Ung\xFCltiger Ganzzahlparameter "{value}".',
  "serviceError.BODY_INVALID_JSON": "Der Anfrageinhalt muss g\xFCltiges JSON sein.",
  "serviceError.BODY_NOT_OBJECT": "Der Anfrageinhalt muss ein JSON-Objekt sein.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" muss ein Array sein.',
  "serviceError.UNAUTHORIZED": "Nicht autorisiert",
  "serviceError.INVALID_SESSION_EVENT": "Ung\xFCltige Nutzdaten f\xFCr das Sitzungsereignis.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking muss "on-demand" oder "live-loop" sein.',
  "serviceError.INVALID_BASE_REF": 'Ung\xFCltiger Wert f\xFCr baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Ung\xFCltiger Wert f\xFCr headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": 'F\xFCr das Review ist "summary" erforderlich.',
  "serviceError.INVALID_REVIEW_ID": 'Ung\xFCltige reviewId "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": 'Review "{reviewId}" nicht gefunden.',
  "serviceError.NO_VALID_OVERRIDES": "Keine g\xFCltigen \xDCberschreibungen f\xFCr Diff-Bl\xF6cke angegeben.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format muss "html" oder "markdown" sein.',
  "serviceError.NOT_FOUND": "Nicht gefunden",
  "serviceError.INTERNAL_ERROR": "Interner Serverfehler",
  "serviceError.INVALID_FILE_PATH": "Ung\xFCltiger relativer Dateipfad.",
  "serviceError.PATH_ESCAPES_PROJECT": "Der Pfad f\xFChrt aus dem Projektverzeichnis heraus.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "Das Ziel des symbolischen Links liegt au\xDFerhalb des Projektverzeichnisses.",
  "serviceError.FILE_NOT_FOUND": "Datei nicht gefunden: {path}",
  "serviceError.NOT_REGULAR_FILE": "Ziel ist keine regul\xE4re Datei: {path}",
  "serviceError.INVALID_TAGS": "Ung\xFCltige Tags."
};

// src/shared/locales/fr.ts
var FR = {
  "common.noProject": "Aucun projet",
  "common.refresh": "Actualiser",
  "common.close": "Fermer",
  "common.askAgent": "Interroger l\u2019agent",
  "time.justNow": "\xE0 l\u2019instant",
  "time.minutesAgo": "il y a {n} min",
  "time.hoursAgo": "il y a {n} h",
  "time.daysAgo": "il y a {n} j",
  "status.nudging": "Changements dans {count} fichier{s} de logique (+{add}/-{del} par rapport \xE0 {base}) \u2014 aucune revue pour ce commit",
  "status.fresh": "Revue effectu\xE9e \u2022 {head} \xE0 jour",
  "status.changedVsBase": "Changements dans {total} fichier{s} par rapport \xE0 {base}, dont {logic} de logique",
  "status.ready": "Pr\xEAt \xE0 pr\xE9parer une revue ou \xE0 expliquer un flux",
  "toast.promptDrafted": "La demande de revue Whiteboard est pr\xEAte dans le champ de discussion.",
  "toast.smallModelFailed": "\xC9chec de Small Model : {error}",
  "toast.quickDraftSaved": "Brouillon rapide de Small Model enregistr\xE9.",
  "toast.hunkSummarySaved": "R\xE9sum\xE9 de Small Model enregistr\xE9 pour {filePath}.",
  "toast.contextSent": "Contexte ins\xE9r\xE9 dans le champ de discussion. V\xE9rifiez-le puis cliquez sur Envoyer.",
  "toast.verifyNode": "V\xE9rifier {label}",
  "toast.decisionTitle": "D\xE9cision : {title}",
  "toast.promptInserted": "Demande de revue de la branche ins\xE9r\xE9e dans le champ de discussion.",
  "toast.noChangedFiles": "Aucun fichier modifi\xE9 entre {base} et {head}.",
  "toast.quickDraftCreatedTruncated": "Brouillon rapide cr\xE9\xE9 ({included}/{total} fichiers inclus dans la limite de Small Model).",
  "toast.quickDraftCreated": "Brouillon rapide cr\xE9\xE9 \xE0 partir de {base}...{head}.",
  "toast.liveLoopEnabled": "Suivi des d\xE9cisions en continu activ\xE9 pour {project}.",
  "toast.liveLoopCleared": "Instruction de suivi en continu supprim\xE9e pour {project} (mode \xE0 la demande).",
  "toast.instructionsRejected": "Impossible d\u2019appliquer l\u2019instruction : l\u2019h\xF4te a refus\xE9 la mise \xE0 jour des instructions de l\u2019espace de travail. Autorisez \xAB instructions \xBB dans Settings \u2192 Extensions.",
  "toast.instructionsWarning": "Impossible d\u2019appliquer l\u2019instruction de l\u2019espace de travail : {warning}. Autorisez \xAB instructions \xBB dans Settings \u2192 Extensions.",
  "toast.summarizeAdded": "R\xE9sum\xE9s en pseudo-code ajout\xE9s pour {filePath} : {count}.",
  "toast.refreshPromptInserted": "Demande d\u2019actualisation de la revue ins\xE9r\xE9e dans le champ de discussion.",
  "toast.unexplainedFileTitle": "Fichier inexpliqu\xE9 : {filePath}",
  "toast.explainFlowPromptInserted": "Demande de parcours guid\xE9 du flux de donn\xE9es ins\xE9r\xE9e dans le champ de discussion. Cliquez sur Envoyer pour voir le diagramme se dessiner.",
  "toast.copiedMarkdown": "Revue Markdown + Mermaid copi\xE9e dans le presse-papiers.",
  "toast.copyMarkdownFailed": "Presse-papiers inaccessible. Utilisez Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "{filename} ({sizeKb} KB) enregistr\xE9 dans {outputPath}",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) enregistr\xE9 dans ...{tail}",
  "settings.postTurn": "Apr\xE8s chaque r\xE9ponse :",
  "settings.modeOff": "D\xE9sactiv\xE9",
  "settings.modeNudge": "Rappel",
  "settings.modeAutoDraft": "Brouillon automatique",
  "settings.minLogicFiles": "Minimum de fichiers de logique :",
  "settings.decisions": "D\xE9cisions :",
  "settings.onDemand": "\xC0 la demande",
  "settings.liveLoop": "En continu",
  "settings.decisionTrackingTitle": "Enregistrer les d\xE9cisions uniquement avec \xAB Revoir dans la discussion \xBB (\xE0 la demande) ou pendant la session via les instructions de l\u2019espace de travail (en continu)",
  "settings.decisionsHint": "Limite connue : le brouillon rapide (Small Model) lit uniquement git diff et ne peut pas consigner les d\xE9cisions. Utilisez \xAB Revoir dans la discussion \xBB ou le mode \xAB En continu \xBB.",
  "settings.done": "Termin\xE9",
  "settings.language": "Langue",
  "settings.localeAuto": "Auto",
  "settings.button": "Param\xE8tres",
  "settings.title": "Configurer la revue automatique apr\xE8s chaque r\xE9ponse et le suivi des d\xE9cisions en continu",
  "export.title": "Exporter la revue en Markdown ou en HTML interactif autonome",
  "export.button": "Exporter",
  "export.saving": "Enregistrement\u2026",
  "export.copyMarkdown": "Copier le Markdown",
  "export.copyMarkdownDesc": "\xC0 coller dans la description ou un commentaire de PR / MR",
  "export.saveMarkdown": "Enregistrer en Markdown (.md)",
  "export.saveMarkdownDesc": "Enregistre dans le dossier exports/ de Whiteboard et propose de copier le chemin",
  "export.saveHtml": "Enregistrer en HTML interactif (.html)",
  "export.saveHtmlDesc": "Enregistre la visionneuse autonome dans exports/ pour les artefacts de PR / MR",
  "review.backToReviews": "\u2190 Revues",
  "review.switchProjectTitle": "Changer d\u2019espace de travail de projet",
  "review.staleTitle": "HEAD enregistr\xE9 : {recorded} \u2192 actuel : {current}. Cliquez pour pr\xE9parer une demande d\u2019actualisation.",
  "review.staleRefreshCount": "Obsol\xE8te (+{count}) \u2022 Actualiser",
  "review.staleRefresh": "Obsol\xE8te \u2022 Actualiser",
  "review.viewModeTitle": "Basculer entre les vues Couloirs et Graphe",
  "review.viewSwimlane": "Couloirs",
  "review.viewGraph": "Graphe",
  "review.densityTitle": "Modifier l\u2019espacement du diagramme",
  "review.densityCompact": "Compact",
  "review.densityWide": "A\xE9r\xE9",
  "review.tabCanvas": "Canevas",
  "review.tabWalkthrough": "Parcours guid\xE9",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "D\xE9cisions ({count})",
  "review.autonomousCount": "D\xE9cisions prises par l\u2019agent seul : {count}",
  "review.drawerToggleTitleHide": "Afficher le diagramme sur toute la largeur",
  "review.drawerToggleTitleShow": "Afficher le volet lat\xE9ral",
  "review.hideDrawer": "Masquer le volet",
  "review.showDrawer": "Afficher le volet",
  "list.openProjectHint": "Ouvrez un espace de travail de projet pour parcourir les revues Whiteboard.",
  "list.emptyTitle": "Aucune revue pour ce projet",
  "list.emptyHint": "Demandez \xE0 l\u2019agent de repr\xE9senter les changements de la branche dans une revue visuelle Whiteboard.",
  "list.explainChanges": "Expliquer les changements dans Whiteboard",
  "list.explainPrefix": "Expliquer",
  "list.diagrams_one": "{count} diagramme",
  "list.diagrams_many": "{count} diagrammes",
  "list.decisions_one": "{count} d\xE9cision",
  "list.decisions_many": "{count} d\xE9cisions",
  "list.explainPlaceholder": "Expliquer un flux de donn\xE9es\u2026",
  "list.explainButton": "Expliquer",
  "tags.viewByProject": "Par projet",
  "tags.viewByTags": "Par \xE9tiquettes",
  "tags.viewToggleTitle": "Basculer entre la vue par projet et la vue par \xE9tiquettes",
  "tags.groupBy": "Regrouper par",
  "tags.groupAuto": "Auto",
  "tags.groupHint": "Auto choisit \xAB task \xBB s\u2019il est pr\xE9sent, sinon le type avec le plus de revues \xE9tiquet\xE9es. Les revues sans \xE9tiquette du type s\xE9lectionn\xE9 apparaissent sous Non attribu\xE9.",
  "tags.currentOnly": "Uniquement {tag} actuel",
  "tags.currentTitle": "Afficher uniquement les revues \xE9tiquet\xE9es avec l\u2019\xE9tiquette par d\xE9faut du r\xE9pertoire actuel",
  "tags.currentBadge": "\u25CF Actuel",
  "tags.unassigned": "Non attribu\xE9 {kind} ({count})",
  "tags.unassignedNote": "Revues sans \xE9tiquette {kind}",
  "tags.unassignedAll": "Non attribu\xE9 ({count})",
  "tags.unassignedAllNote": "Aucune \xE9tiquette pour l\u2019instant. Ajoutez des \xE9tiquettes avec \uFF0B sur une carte et les revues seront regroup\xE9es automatiquement par \xE9tiquette.",
  "tags.groupStats": "{count} revues \xB7 sur {projects} projets",
  "tags.groupStatsCount": "{count} revues",
  "tags.filtering": "Filtrage :",
  "tags.clearFilter": "Effacer le filtre",
  "tags.clearAll": "Effacer filtres et recherche",
  "tags.emptyTitle": "Aucune revue correspondante",
  "tags.emptySub": "Aucune revue ne correspond au filtre d\u2019\xE9tiquette actuel, \xE0 la recherche ou au filtre actuel uniquement. Essayez de les effacer.",
  "tags.emptyNoTags": "Aucune revue \xE9tiquet\xE9e pour l\u2019instant",
  "tags.emptyNoTagsHint": "Cr\xE9ez une revue avec des \xE9tiquettes, ou ajoutez des \xE9tiquettes depuis la vue Par \xE9tiquettes apr\xE8s en avoir cr\xE9\xE9 une.",
  "tags.loadFailed": "\xC9chec du chargement des revues : {error}",
  "tags.searchPlaceholder": "Rechercher des titres\u2026",
  "tags.addPlaceholder": "kind:value, Entr\xE9e pour ajouter",
  "tags.addButton": "Ajouter",
  "tags.addHint": "Type en minuscules + deux-points + valeur, p. ex. pr:12, repo:demo",
  "tags.invalidFormat": "Format invalide : kind:value attendu.",
  "tags.duplicate": "L\u2019\xE9tiquette existe d\xE9j\xE0.",
  "tags.limit": "Une revue peut avoir au maximum {max} \xE9tiquettes.",
  "tags.saved": "Enregistr\xE9",
  "tags.saveFailed": "\xC9chec de l\u2019enregistrement des \xE9tiquettes : {error}",
  "tags.removeTitle": "Supprimer l\u2019\xE9tiquette {tag}",
  "tags.noTagsOnReview": "Aucune \xE9tiquette",
  "tags.reviewsPane": "Revues",
  "tags.collapseList": "R\xE9duire la liste",
  "tags.expandList": "D\xE9velopper la liste",
  "tags.collapseGroup": "R\xE9duire le groupe",
  "tags.expandGroup": "D\xE9velopper le groupe",
  "tags.loading": "Chargement des revues\u2026",
  "tags.projectPill": "Projet :",
  "explain.placeholder": "Quel flux de donn\xE9es l\u2019agent doit-il repr\xE9senter ? (Ex. : \xAB transfert entre centres de co\xFBts \xBB)",
  "explain.draftPrompt": "Pr\xE9parer la demande",
  "explain.cancel": "Annuler",
  "explain.explainFlow": "Expliquer le flux",
  "explain.quickDraftTitle": "G\xE9n\xE9rer un brouillon de revue \xE0 partir de git diff avec Small Model d\u2019OpenChamber (limite connue : seul git diff est lu, les d\xE9cisions de la discussion ne sont pas consign\xE9es)",
  "explain.drafting": "R\xE9daction\u2026",
  "explain.quickDraft": "Brouillon rapide",
  "explain.reviewInChat": "Revoir dans la discussion",
  "explain.muteTitle": "Masquer la mise en \xE9vidence du rappel pour ce commit",
  "explain.mute": "Masquer le rappel",
  "canvas.noDiagrams": "Cette revue ne contient pas encore de diagramme.",
  "canvas.noDiagramsTitle": "Aucun diagramme Whiteboard",
  "canvas.noDiagramsTitleFor": "Aucun diagramme Whiteboard pour {project}",
  "canvas.emptyHint": "Demandez \xE0 l\u2019agent OpenCode d\u2019expliquer un flux de donn\xE9es sur la branche de votre choix ou d\u2019examiner les changements d\u2019une branche \xE0 l\u2019aide de diagrammes reli\xE9s au code.",
  "canvas.openWorkspaceHint": "Ouvrez un espace de travail de projet dans OpenChamber pour consulter les revues Whiteboard.",
  "canvas.explainPlaceholder": "Expliquer le flux de donn\xE9es de\u2026 (ex. : \xAB bo\xEEte de dialogue de transfert \xBB)",
  "canvas.explainDataFlow": "Expliquer le flux de donn\xE9es",
  "canvas.quickDraftTitle": "G\xE9n\xE9rer directement un brouillon de revue avec Small Model d\u2019OpenChamber (limite connue : seul git diff est lu, les d\xE9cisions de la discussion ne sont pas consign\xE9es)",
  "canvas.draftingReview": "R\xE9daction de la revue\u2026",
  "canvas.quickDraftSmallModel": "Brouillon rapide (Small Model)",
  "canvas.reviewBranchDiffChat": "Revoir le diff de la branche (discussion)",
  "canvas.resizeTitle": "Faire glisser pour redimensionner le canevas et le volet",
  "canvas.layoutFailed": "\xC9chec de la mise en page du diagramme : {message}",
  "canvas.prev": "Pr\xE9c\xE9dent",
  "canvas.next": "Suivant",
  "canvas.start": "D\xE9marrer",
  "canvas.reset": "R\xE9initialiser",
  "canvas.walkthroughSteps": "Parcours guid\xE9 ({count} \xE9tapes)",
  "canvas.stepProgress": "\xC9tape {index}/{total}",
  "canvas.stepProgressLabel": "\xC9tape {index}/{total} : {label}",
  "canvas.stepLabel": "\xC9tape {n}",
  "canvas.askAgent": "Interroger l\u2019agent",
  "canvas.askAgentTitle": "Interroger l\u2019agent OpenCode sur ce n\u0153ud",
  "canvas.sequenceNoParticipants": "Ce diagramme de s\xE9quence ne contient aucun participant.",
  "canvas.sequenceNoMessages": "Aucun message de s\xE9quence enregistr\xE9 dans ce diagramme.",
  "nodeKind.service": "Service",
  "nodeKind.component": "Composant",
  "nodeKind.database": "Base de donn\xE9es",
  "nodeKind.actor": "Acteur",
  "nodeKind.function": "Fonction",
  "nodeKind.entity": "Entit\xE9",
  "changeStatus.added": "ajout\xE9",
  "changeStatus.modified": "modifi\xE9",
  "changeStatus.deleted": "supprim\xE9",
  "changeStatus.unchanged": "inchang\xE9",
  "severity.security": "S\xC9CURIT\xC9",
  "severity.breaking": "RUPTURE DE COMPATIBILIT\xC9",
  "severity.warning": "AVERTISSEMENT",
  "severity.info": "NOTE",
  "category.logic": "logique",
  "category.test": "test",
  "category.docs": "documentation",
  "category.config": "configuration",
  "category.generated": "g\xE9n\xE9r\xE9",
  "importance.high": "\xE9lev\xE9e",
  "importance.medium": "moyenne",
  "importance.low": "faible",
  "autonomy.agent-autonomous": "initiative de l\u2019agent",
  "autonomy.user-directed": "\xE0 la demande de l\u2019utilisateur",
  "diff.verifiedCount": "Fichiers de logique v\xE9rifi\xE9s : {verified}/{total}",
  "diff.foldedNonLogic": "Fichiers hors logique repli\xE9s : {count}",
  "diff.unexplainedCount": "Inexpliqu\xE9s : {count}",
  "diff.verifyLogic": "V\xE9rifier la logique",
  "diff.reset": "R\xE9initialiser",
  "diff.lensesLabel": "ANGLES DE REVUE",
  "diff.lensAll": "Tous ({count})",
  "diff.filterAll": "Tous",
  "diff.filterLogic": "Logique uniquement",
  "diff.filterUnexplained": "Inexpliqu\xE9s",
  "diff.filterTests": "Tests",
  "diff.filterDocs": "Documentation",
  "diff.filterOther": "Autres",
  "diff.searchPlaceholder": "Filtrer par fichier ou symbole (/)",
  "diff.loading": "Chargement de git diff\u2026",
  "diff.emptyNoChanges": "Aucun fichier modifi\xE9 entre ces branches.",
  "diff.emptyNoMatch": "Aucun fichier modifi\xE9 ne correspond au filtre s\xE9lectionn\xE9.",
  "diff.verifiedTitleOn": "Marqu\xE9 comme v\xE9rifi\xE9 (cliquer pour annuler)",
  "diff.verifiedTitleOff": "Marquer le fichier comme v\xE9rifi\xE9",
  "diff.highlightTitle": "Mettre en \xE9vidence les n\u0153uds et les liens du diagramme qui r\xE9f\xE9rencent ce fichier",
  "diff.canvas": "Canevas",
  "diff.unexplainedTitle": "Ce fichier de logique modifi\xE9 n\u2019a aucun point d\u2019ancrage dans les diagrammes, les d\xE9cisions ou les r\xE9sum\xE9s en pseudo-code",
  "diff.unexplainedBadge": "inexpliqu\xE9",
  "diff.overrides_one": "{count} r\xE9sum\xE9",
  "diff.overrides_many": "{count} r\xE9sum\xE9s",
  "diff.notReferenced": "Aucun n\u0153ud, lien de diagramme ou d\xE9cision ne r\xE9f\xE9rence ce fichier.",
  "diff.symbolTitle": "{kind} {symbol} (lignes {start}-{end}, {source})",
  "diff.pseudocodeSummary": "R\xC9SUM\xC9 EN PSEUDO-CODE",
  "diff.resummarizeTitle": "R\xE9g\xE9n\xE9rer le r\xE9sum\xE9 en pseudo-code avec Small Model d\u2019OpenChamber",
  "diff.summarizing": "R\xE9sum\xE9 en cours\u2026",
  "diff.resummarize": "Refaire le r\xE9sum\xE9",
  "diff.hideRawDiff": "Masquer le diff brut",
  "diff.showRawDiff": "Afficher le diff brut",
  "diff.noPseudocode": "Aucun r\xE9sum\xE9 en pseudo-code pour le moment.",
  "diff.summarizeTitle": "R\xE9sumer les fonctions et les blocs modifi\xE9s avec Small Model d\u2019OpenChamber",
  "diff.summarizeSmallModel": "R\xE9sumer (Small Model)",
  "diff.binaryOrEmpty": "Diff binaire ou vide ({status})",
  "decisions.all": "Toutes",
  "decisions.agentAutonomous": "Initiative de l\u2019agent",
  "decisions.userDirected": "\xC0 la demande de l\u2019utilisateur",
  "decisions.emptyHint": "Aucune d\xE9cision consign\xE9e pour cette revue. Limite connue : le brouillon rapide (Small Model) lit uniquement git diff et ne peut pas consigner les d\xE9cisions. Lancez \xAB Revoir dans la discussion \xBB dans la session de d\xE9veloppement ou activez Settings \u2192 Decisions: Live Loop pour que l\u2019agent consigne via whiteboard_add_decision les d\xE9cisions prises de sa propre initiative ou \xE0 la demande de l\u2019utilisateur.",
  "decisions.emptyFilter": "Aucune d\xE9cision ne correspond \xE0 ce filtre.",
  "decisions.alternatives": "Autres options envisag\xE9es :",
  "decisions.askAgent": "Interroger l\u2019agent \xE0 ce sujet",
  "flow.overview": "VUE D\u2019ENSEMBLE",
  "flow.steps": "\xC9TAPES DU FLUX ({count})",
  "flow.anchoredComponents": "COMPOSANTS RELI\xC9S AU CODE ({count})",
  "snippet.anchoredCode": "Code associ\xE9",
  "snippet.viewInDiff": "Voir dans le diff",
  "snippet.close": "Fermer",
  "snippet.loading": "Chargement de l\u2019extrait du fichier\u2026",
  "callouts.title": "Annotations et risques ({n})",
  "md.title": "# Revue Whiteboard : {summary}",
  "md.scope": "- **P\xE9rim\xE8tre :** {scope}{shaNote}",
  "md.reviewId": "- **Identifiant de la revue :** `{id}`",
  "md.updated": "- **Mise \xE0 jour :** {updatedAt}",
  "md.parentReview": "- **Revue parente dans la pile :** `{parentId}`",
  "md.calloutsHeading": "## Annotations et risques",
  "md.diagramsHeading": "## Diagrammes",
  "md.decisionsHeading": "## D\xE9cisions",
  "md.changedFilesHeading": "## Fichiers modifi\xE9s",
  "md.otherChangedFilesHeading": "### Autres fichiers modifi\xE9s",
  "md.tableHeader": "| Fichier | Cat\xE9gorie | Diff |",
  "md.rationale": "Justification : {text}",
  "md.alternatives": "Autres options envisag\xE9es : {text}",
  "md.explainFlow": "Expliquer le flux",
  "md.step": "\xE9tape",
  "wb.untitled": "Revue Whiteboard",
  "wb.explainFlow": "Expliquer le flux",
  "wb.updated": "Mise \xE0 jour : {time} UTC",
  "wb.toggleTheme": "Changer de th\xE8me",
  "wb.filesSummary": "{files} fichiers (dont {logic} de logique, +{add}/-{del})",
  "wb.calloutsCount": "Annotations : {count}",
  "wb.decisionsCount": "D\xE9cisions : {count}",
  "wb.sessionReviewed": "Fichiers de logique v\xE9rifi\xE9s dans cette session : {verified}/{total}",
  "wb.unexplainedFilter": "Inexpliqu\xE9s ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Ajuster ({percent} %)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "Point d\u2019ancrage s\xE9lectionn\xE9 : {anchor}",
  "wb.clear": "Effacer",
  "wb.calloutsTitle": "Annotations et risques ({count})",
  "wb.severity.security": "S\xC9CURIT\xC9",
  "wb.severity.breaking": "RUPTURE DE COMPATIBILIT\xC9",
  "wb.severity.warning": "AVERTISSEMENT",
  "wb.severity.info": "INFO",
  "wb.decisionsTitle": "Journal des d\xE9cisions ({count})",
  "wb.decisionsAll": "Toutes ({count})",
  "wb.autonomyAgentTab": "Initiative de l\u2019agent",
  "wb.autonomyUserTab": "\xC0 la demande de l\u2019utilisateur",
  "wb.autonomy.agent-autonomous": "initiative de l\u2019agent",
  "wb.autonomy.user-directed": "\xE0 la demande de l\u2019utilisateur",
  "wb.alternatives": "Autres options envisag\xE9es :",
  "wb.changedFilesTitle": "Fichiers modifi\xE9s ({count})",
  "wb.searchPlaceholder": "Filtrer par fichier ou symbole (/)",
  "wb.lenses": "Angles de revue :",
  "wb.all": "Tous",
  "wb.filesAll": "Tous ({count})",
  "wb.filterLogic": "Logique uniquement",
  "wb.filterTests": "Tests",
  "wb.filterDocs": "Documentation",
  "wb.noMatch": "Aucun fichier ne correspond au filtre actuel.",
  "wb.markReviewed": "Marquer comme v\xE9rifi\xE9 dans cette session",
  "wb.unexplainedBadge": "inexpliqu\xE9",
  "wb.showSummary": "Afficher le r\xE9sum\xE9",
  "wb.showRawDiff": "Afficher le diff brut",
  "wb.importance.high": "\xC9LEV\xC9E",
  "wb.importance.medium": "MOYENNE",
  "wb.importance.low": "FAIBLE",
  "wb.nodeKind.service": "SERVICE",
  "wb.nodeKind.component": "COMPOSANT",
  "wb.nodeKind.database": "BASE DE DONN\xC9ES",
  "wb.nodeKind.actor": "ACTEUR",
  "wb.nodeKind.function": "FONCTION",
  "wb.nodeKind.entity": "ENTIT\xC9",
  "wb.changeStatus.added": "AJOUT\xC9",
  "wb.changeStatus.modified": "MODIFI\xC9",
  "wb.changeStatus.deleted": "SUPPRIM\xC9",
  "wb.changeStatus.unchanged": "INCHANG\xC9",
  "serviceClient.noService": "Le service local de Whiteboard n\u2019est pas encore autoris\xE9. Activez-le dans Settings \u2192 Extensions.",
  "serviceClient.disabled": "L\u2019extension Whiteboard est d\xE9sactiv\xE9e dans Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "Le service a renvoy\xE9 du JSON invalide ({status}).",
  "serviceClient.httpStatus": "Le service a renvoy\xE9 le code HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "Le corps de la requ\xEAte est trop volumineux.",
  "serviceError.DIR_REQUIRED": "Le param\xE8tre de requ\xEAte obligatoire \xAB dir \xBB est absent.",
  "serviceError.PROJECT_DIR_NOT_FOUND": "R\xE9pertoire du projet introuvable : {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": "Valeur enti\xE8re invalide pour le param\xE8tre : \xAB {value} \xBB.",
  "serviceError.BODY_INVALID_JSON": "Le corps de la requ\xEAte doit \xEAtre au format JSON valide.",
  "serviceError.BODY_NOT_OBJECT": "Le corps de la requ\xEAte doit \xEAtre un objet JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": "\xAB overrides \xBB doit \xEAtre un tableau.",
  "serviceError.UNAUTHORIZED": "Acc\xE8s non autoris\xE9",
  "serviceError.INVALID_SESSION_EVENT": "Les donn\xE9es de l\u2019\xE9v\xE9nement de session sont invalides.",
  "serviceError.INVALID_DECISION_TRACKING": "decisionTracking doit valoir \xAB on-demand \xBB ou \xAB live-loop \xBB.",
  "serviceError.INVALID_BASE_REF": "Valeur de baseRef invalide : \xAB {ref} \xBB.",
  "serviceError.INVALID_HEAD_REF": "Valeur de headRef invalide : \xAB {ref} \xBB.",
  "serviceError.SUMMARY_REQUIRED": "Le champ \xAB summary \xBB de la revue est obligatoire.",
  "serviceError.INVALID_REVIEW_ID": "Valeur de reviewId invalide : \xAB {reviewId} \xBB.",
  "serviceError.REVIEW_NOT_FOUND": "Revue \xAB {reviewId} \xBB introuvable.",
  "serviceError.NO_VALID_OVERRIDES": "Aucune substitution valide fournie pour les blocs du diff.",
  "serviceError.INVALID_EXPORT_FORMAT": "format doit valoir \xAB html \xBB ou \xAB markdown \xBB.",
  "serviceError.NOT_FOUND": "Ressource introuvable",
  "serviceError.INTERNAL_ERROR": "Erreur interne du serveur",
  "serviceError.INVALID_FILE_PATH": "Chemin de fichier relatif invalide.",
  "serviceError.PATH_ESCAPES_PROJECT": "Le chemin pointe hors du r\xE9pertoire du projet.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "La cible du lien symbolique se trouve hors du r\xE9pertoire du projet.",
  "serviceError.FILE_NOT_FOUND": "Fichier introuvable : {path}",
  "serviceError.NOT_REGULAR_FILE": "La cible n\u2019est pas un fichier ordinaire : {path}",
  "serviceError.INVALID_TAGS": "\xC9tiquettes invalides."
};

// src/shared/locales/nl.ts
var NL = {
  "common.noProject": "Geen project",
  "common.refresh": "Vernieuwen",
  "common.close": "Sluiten",
  "common.askAgent": "Vraag het de agent",
  "time.justNow": "zojuist",
  "time.minutesAgo": "{n} min geleden",
  "time.hoursAgo": "{n} uur geleden",
  "time.daysAgo": "{n} d geleden",
  "status.nudging": "Gewijzigde bestanden met logica: {count} (+{add}/-{del} t.o.v. {base}) \u2014 nog geen review voor deze commit",
  "status.fresh": "Beoordeeld \u2022 {head} is actueel",
  "status.changedVsBase": "Gewijzigde bestanden t.o.v. {base}: {total}, waarvan {logic} met logica",
  "status.ready": "Klaar om een review op te stellen of een gegevensstroom toe te lichten",
  "toast.promptDrafted": "De prompt voor de Whiteboard-review staat klaar in het chatvenster.",
  "toast.smallModelFailed": "Fout bij Small Model: {error}",
  "toast.quickDraftSaved": "Snel concept van Small Model opgeslagen.",
  "toast.hunkSummarySaved": "Samenvatting van Small Model voor {filePath} opgeslagen.",
  "toast.contextSent": "De context staat in het chatvenster. Controleer de tekst en klik op Verzenden.",
  "toast.verifyNode": "{label} verifi\xEBren",
  "toast.decisionTitle": "Besluit: {title}",
  "toast.promptInserted": "De prompt voor de branchreview staat in het chatvenster.",
  "toast.noChangedFiles": "Geen gewijzigde bestanden gevonden tussen {base} en {head}.",
  "toast.quickDraftCreatedTruncated": "Snel concept gemaakt ({included}/{total} bestanden passen binnen de limiet van Small Model).",
  "toast.quickDraftCreated": "Snel concept gemaakt op basis van {base}...{head}.",
  "toast.liveLoopEnabled": "Doorlopend volgen van besluiten ingeschakeld voor {project}.",
  "toast.liveLoopCleared": "De instructie voor doorlopend volgen is verwijderd voor {project} (modus Op aanvraag).",
  "toast.instructionsRejected": 'De werkruimte-instructie kon niet worden toegepast: de host heeft de wijziging geweigerd. Geef toestemming voor "instructions" in Settings \u2192 Extensions.',
  "toast.instructionsWarning": 'De werkruimte-instructie kon niet worden toegepast: {warning}. Geef toestemming voor "instructions" in Settings \u2192 Extensions.',
  "toast.summarizeAdded": "Pseudocodesamenvattingen toegevoegd voor {filePath}: {count}.",
  "toast.refreshPromptInserted": "De prompt om de review te vernieuwen staat in het chatvenster.",
  "toast.unexplainedFileTitle": "Niet toegelicht bestand: {filePath}",
  "toast.explainFlowPromptInserted": "De prompt voor de stapsgewijze uitleg van de gegevensstroom staat in het chatvenster. Klik op Verzenden om te zien hoe het diagram wordt getekend.",
  "toast.copiedMarkdown": "De review in Markdown met Mermaid is naar het klembord gekopieerd.",
  "toast.copyMarkdownFailed": "Geen toegang tot het klembord. Gebruik Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "{filename} ({sizeKb} KB) opgeslagen in {outputPath}",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) opgeslagen in ...{tail}",
  "settings.postTurn": "Na elke beurt:",
  "settings.modeOff": "Uit",
  "settings.modeNudge": "Herinnering",
  "settings.modeAutoDraft": "Automatisch concept",
  "settings.minLogicFiles": "Min. bestanden met logica:",
  "settings.decisions": "Besluiten:",
  "settings.onDemand": "Op aanvraag",
  "settings.liveLoop": "Doorlopend volgen",
  "settings.decisionTrackingTitle": "Leg besluiten alleen vast bij \u2018Beoordelen in chat\u2019 (Op aanvraag) of al tijdens de sessie via werkruimte-instructies (Doorlopend volgen).",
  "settings.decisionsHint": "Bekende beperking: Snel concept (Small Model) leest alleen git diff en kan geen besluiten vastleggen. Gebruik Beoordelen in chat of Doorlopend volgen.",
  "settings.done": "Gereed",
  "settings.language": "Taal",
  "settings.localeAuto": "Automatisch",
  "settings.button": "Instellingen",
  "settings.title": "Automatische reviews na elke beurt en doorlopend volgen van besluiten instellen",
  "export.title": "Review exporteren als Markdown of als zelfstandig interactief HTML-bestand",
  "export.button": "Exporteren",
  "export.saving": "Opslaan\u2026",
  "export.copyMarkdown": "Markdown kopi\xEBren",
  "export.copyMarkdownDesc": "Plakken in de beschrijving van of een reactie op een PR of MR",
  "export.saveMarkdown": "Markdown opslaan (.md)",
  "export.saveMarkdownDesc": "Slaat het bestand op in exports/ van Whiteboard en biedt de optie \u2018Pad kopi\xEBren\u2019",
  "export.saveHtml": "Interactieve HTML opslaan (.html)",
  "export.saveHtmlDesc": "Slaat de zelfstandige viewer op in exports/ als artefact voor een PR of MR",
  "review.backToReviews": "\u2190 Reviews",
  "review.switchProjectTitle": "Van projectwerkruimte wisselen",
  "review.staleTitle": "Vastgelegde HEAD: {recorded} \u2192 huidige: {current}. Klik om een prompt voor het vernieuwen op te stellen.",
  "review.staleRefreshCount": "Verouderd (+{count}) \u2022 Vernieuwen",
  "review.staleRefresh": "Verouderd \u2022 Vernieuwen",
  "review.viewModeTitle": "Wisselen tussen zwembaan en graaf",
  "review.viewSwimlane": "Zwembaan",
  "review.viewGraph": "Graaf",
  "review.densityTitle": "De tussenruimte in het diagram aanpassen",
  "review.densityCompact": "Compact",
  "review.densityWide": "Ruim",
  "review.tabCanvas": "Tekenveld",
  "review.tabWalkthrough": "Stapsgewijze uitleg",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "Besluiten ({count})",
  "review.autonomousCount": "Zelfstandig door de agent genomen besluiten: {count}",
  "review.drawerToggleTitleHide": "Het diagram over de volledige breedte tonen",
  "review.drawerToggleTitleShow": "Het zijpaneel tonen",
  "review.hideDrawer": "Zijpaneel verbergen",
  "review.showDrawer": "Zijpaneel tonen",
  "list.openProjectHint": "Open een projectwerkruimte om Whiteboard-reviews te bekijken.",
  "list.emptyTitle": "Dit project heeft nog geen reviews",
  "list.emptyHint": "Vraag de agent om de wijzigingen op deze branch in een visuele Whiteboard-review te tonen.",
  "list.explainChanges": "Wijzigingen toelichten in Whiteboard",
  "list.explainPrefix": "Toelichten",
  "list.diagrams_one": "{count} diagram",
  "list.diagrams_many": "{count} diagrammen",
  "list.decisions_one": "{count} besluit",
  "list.decisions_many": "{count} besluiten",
  "list.explainPlaceholder": "Een gegevensstroom toelichten\u2026",
  "list.explainButton": "Toelichten",
  "tags.viewByProject": "Per project",
  "tags.viewByTags": "Per tag",
  "tags.viewToggleTitle": "Wisselen tussen projectweergave en tagweergave",
  "tags.groupBy": "Groeperen op",
  "tags.groupAuto": "Automatisch",
  "tags.groupHint": 'Automatisch kiest "task" als aanwezig, anders het type met de meeste getagde reviews. Reviews zonder tag van het gekozen type verschijnen onder Niet toegewezen.',
  "tags.currentOnly": "Alleen huidige {tag}",
  "tags.currentTitle": "Alleen reviews tonen met de standaardtag van de huidige map",
  "tags.currentBadge": "\u25CF Huidig",
  "tags.unassigned": "Niet toegewezen {kind} ({count})",
  "tags.unassignedNote": "Reviews zonder {kind}-tag",
  "tags.unassignedAll": "Niet toegewezen ({count})",
  "tags.unassignedAllNote": "Nog geen tags. Voeg tags toe met \uFF0B op een kaart en reviews worden automatisch op tag gegroepeerd.",
  "tags.groupStats": "{count} reviews \xB7 over {projects} projecten",
  "tags.groupStatsCount": "{count} reviews",
  "tags.filtering": "Filteren:",
  "tags.clearFilter": "Filter wissen",
  "tags.clearAll": "Filters en zoeken wissen",
  "tags.emptyTitle": "Geen overeenkomende reviews",
  "tags.emptySub": "Geen reviews voldoen aan het huidige tagfilter, de zoekopdracht of het filter alleen huidig. Probeer ze te wissen.",
  "tags.emptyNoTags": "Nog geen getagde reviews",
  "tags.emptyNoTagsHint": "Maak een review met tags, of voeg na het maken tags toe vanuit de weergave Per tag.",
  "tags.loadFailed": "Reviews laden mislukt: {error}",
  "tags.searchPlaceholder": "Titels zoeken\u2026",
  "tags.addPlaceholder": "kind:value, druk op Enter om toe te voegen",
  "tags.addButton": "Toevoegen",
  "tags.addHint": "Kleine letters type + dubbele punt + waarde, bijv. pr:12, repo:demo",
  "tags.invalidFormat": "Ongeldige indeling: kind:value verwacht.",
  "tags.duplicate": "Tag bestaat al.",
  "tags.limit": "Een review kan maximaal {max} tags hebben.",
  "tags.saved": "Opgeslagen",
  "tags.saveFailed": "Tags opslaan mislukt: {error}",
  "tags.removeTitle": "Tag {tag} verwijderen",
  "tags.noTagsOnReview": "Geen tags",
  "tags.reviewsPane": "Reviews",
  "tags.collapseList": "Lijst samenvouwen",
  "tags.expandList": "Lijst uitvouwen",
  "tags.collapseGroup": "Groep samenvouwen",
  "tags.expandGroup": "Groep uitvouwen",
  "tags.loading": "Reviews laden\u2026",
  "tags.projectPill": "Project:",
  "explain.placeholder": "Welke gegevensstroom moet de agent tekenen? (bijv. \u2018overdracht van een kostenplaats\u2019)",
  "explain.draftPrompt": "Prompt opstellen",
  "explain.cancel": "Annuleren",
  "explain.explainFlow": "Gegevensstroom toelichten",
  "explain.quickDraftTitle": "Maak met Small Model van OpenChamber een conceptreview op basis van git diff (bekende beperking: alleen git diff wordt gelezen; besluiten uit de chat worden niet vastgelegd).",
  "explain.drafting": "Concept maken\u2026",
  "explain.quickDraft": "Snel concept",
  "explain.reviewInChat": "Beoordelen in chat",
  "explain.muteTitle": "De herinnering voor deze commit verbergen",
  "explain.mute": "Dempen",
  "canvas.noDiagrams": "Deze review bevat nog geen diagrammen.",
  "canvas.noDiagramsTitle": "Nog geen Whiteboard-diagrammen",
  "canvas.noDiagramsTitleFor": "Nog geen Whiteboard-diagrammen voor {project}",
  "canvas.emptyHint": "Vraag de OpenCode-agent om een gegevensstroom op een branch naar keuze toe te lichten of wijzigingen te beoordelen met diagrammen die naar de code verwijzen.",
  "canvas.openWorkspaceHint": "Open een projectwerkruimte in OpenChamber om Whiteboard-reviews te bekijken.",
  "canvas.explainPlaceholder": "Gegevensstroom toelichten voor\u2026 (bijv. \u2018overdrachtsvenster\u2019)",
  "canvas.explainDataFlow": "Gegevensstroom toelichten",
  "canvas.quickDraftTitle": "Maak direct een conceptreview met Small Model van OpenChamber (bekende beperking: alleen git diff wordt gelezen; besluiten uit de chat worden niet vastgelegd).",
  "canvas.draftingReview": "Conceptreview maken\u2026",
  "canvas.quickDraftSmallModel": "Snel concept (Small Model)",
  "canvas.reviewBranchDiffChat": "Branchdiff beoordelen (chat)",
  "canvas.resizeTitle": "Sleep om het tekenveld en het zijpaneel te vergroten of te verkleinen",
  "canvas.layoutFailed": "Indelen van het diagram mislukt: {message}",
  "canvas.prev": "Vorige",
  "canvas.next": "Volgende",
  "canvas.start": "Start",
  "canvas.reset": "Herstellen",
  "canvas.walkthroughSteps": "Stapsgewijze uitleg ({count} stappen)",
  "canvas.stepProgress": "Stap {index}/{total}",
  "canvas.stepProgressLabel": "Stap {index}/{total}: {label}",
  "canvas.stepLabel": "Stap {n}",
  "canvas.askAgent": "Vraag het de agent",
  "canvas.askAgentTitle": "De OpenCode-agent een vraag stellen over dit knooppunt",
  "canvas.sequenceNoParticipants": "Dit sequentiediagram heeft nog geen deelnemers.",
  "canvas.sequenceNoMessages": "Er zijn nog geen berichten vastgelegd in dit sequentiediagram.",
  "nodeKind.service": "Service",
  "nodeKind.component": "Component",
  "nodeKind.database": "Database",
  "nodeKind.actor": "Actor",
  "nodeKind.function": "Functie",
  "nodeKind.entity": "Entiteit",
  "changeStatus.added": "toegevoegd",
  "changeStatus.modified": "gewijzigd",
  "changeStatus.deleted": "verwijderd",
  "changeStatus.unchanged": "ongewijzigd",
  "severity.security": "BEVEILIGING",
  "severity.breaking": "INCOMPATIBELE WIJZIGING",
  "severity.warning": "WAARSCHUWING",
  "severity.info": "OPMERKING",
  "category.logic": "logica",
  "category.test": "test",
  "category.docs": "documentatie",
  "category.config": "configuratie",
  "category.generated": "gegenereerd",
  "importance.high": "hoog",
  "importance.medium": "gemiddeld",
  "importance.low": "laag",
  "autonomy.agent-autonomous": "zelfstandig door de agent",
  "autonomy.user-directed": "op aanwijzing van de gebruiker",
  "diff.verifiedCount": "Bestanden met logica geverifieerd: {verified}/{total}",
  "diff.foldedNonLogic": "Ingeklapte bestanden zonder logica: {count}",
  "diff.unexplainedCount": "{count} niet toegelicht",
  "diff.verifyLogic": "Logica verifi\xEBren",
  "diff.reset": "Herstellen",
  "diff.lensesLabel": "INVALSHOEKEN",
  "diff.lensAll": "Alle ({count})",
  "diff.filterAll": "Alle",
  "diff.filterLogic": "Alleen logica",
  "diff.filterUnexplained": "Niet toegelicht",
  "diff.filterTests": "Tests",
  "diff.filterDocs": "Documentatie",
  "diff.filterOther": "Overige",
  "diff.searchPlaceholder": "Filter op bestand of symbool (/)",
  "diff.loading": "git diff laden...",
  "diff.emptyNoChanges": "Geen bestandswijzigingen gevonden bij het vergelijken van deze branches.",
  "diff.emptyNoMatch": "Geen gewijzigde bestanden voldoen aan het geselecteerde filter.",
  "diff.verifiedTitleOn": "Gemarkeerd als geverifieerd (klik om de markering te verwijderen)",
  "diff.verifiedTitleOff": "Bestand als geverifieerd markeren",
  "diff.highlightTitle": "Knooppunten en verbindingen markeren die naar dit bestand verwijzen",
  "diff.canvas": "Tekenveld",
  "diff.unexplainedTitle": "Geen enkel diagram, besluit of pseudocodesamenvatting verwijst naar dit gewijzigde bestand met logica",
  "diff.unexplainedBadge": "niet toegelicht",
  "diff.overrides_one": "{count} samenvatting",
  "diff.overrides_many": "{count} samenvattingen",
  "diff.notReferenced": "Geen enkel knooppunt, verbinding of besluit verwijst hiernaar.",
  "diff.symbolTitle": "{kind} {symbol} (regels {start}-{end}, {source})",
  "diff.pseudocodeSummary": "SAMENVATTING IN PSEUDOCODE",
  "diff.resummarizeTitle": "De pseudocodesamenvatting opnieuw maken met Small Model van OpenChamber",
  "diff.summarizing": "Samenvatten\u2026",
  "diff.resummarize": "Opnieuw samenvatten",
  "diff.hideRawDiff": "Ruwe diff verbergen",
  "diff.showRawDiff": "Ruwe diff tonen",
  "diff.noPseudocode": "Nog geen pseudocodesamenvatting.",
  "diff.summarizeTitle": "Gewijzigde functies en diffblokken samenvatten met Small Model van OpenChamber",
  "diff.summarizeSmallModel": "Samenvatten (Small Model)",
  "diff.binaryOrEmpty": "Binaire of lege diff ({status})",
  "decisions.all": "Alle",
  "decisions.agentAutonomous": "Zelfstandig door de agent",
  "decisions.userDirected": "Op aanwijzing van de gebruiker",
  "decisions.emptyHint": "Er zijn nog geen besluiten vastgelegd voor deze review. Bekende beperking: Snel concept (Small Model) leest alleen git diff en kan geen besluiten vastleggen. Kies \u2018Beoordelen in chat\u2019 tijdens het programmeren of schakel Settings \u2192 Decisions: Live Loop in. De agent legt dan via whiteboard_add_decision vast welke keuzes zelfstandig of op aanwijzing van de gebruiker zijn gemaakt.",
  "decisions.emptyFilter": "Geen besluiten voldoen aan dit filter.",
  "decisions.alternatives": "Overwogen alternatieven:",
  "decisions.askAgent": "Vraag de agent hierover",
  "flow.overview": "OVERZICHT",
  "flow.steps": "STAPPEN IN DE GEGEVENSSTROOM ({count})",
  "flow.anchoredComponents": "AAN CODE GEKOPPELDE COMPONENTEN ({count})",
  "snippet.anchoredCode": "Gekoppelde code",
  "snippet.viewInDiff": "Bekijken in diff",
  "snippet.close": "Sluiten",
  "snippet.loading": "Codefragment laden...",
  "callouts.title": "Aandachtspunten en risico's ({n})",
  "md.title": "# Whiteboard-review: {summary}",
  "md.scope": "- **Bereik:** {scope}{shaNote}",
  "md.reviewId": "- **Review-ID:** `{id}`",
  "md.updated": "- **Bijgewerkt:** {updatedAt}",
  "md.parentReview": "- **Bovenliggende review in de stapel:** `{parentId}`",
  "md.calloutsHeading": "## Aandachtspunten en risico's",
  "md.diagramsHeading": "## Diagrammen",
  "md.decisionsHeading": "## Besluiten",
  "md.changedFilesHeading": "## Gewijzigde bestanden",
  "md.otherChangedFilesHeading": "### Overige gewijzigde bestanden",
  "md.tableHeader": "| Bestand | Categorie | Diff |",
  "md.rationale": "Onderbouwing: {text}",
  "md.alternatives": "Overwogen alternatieven: {text}",
  "md.explainFlow": "Gegevensstroom toelichten",
  "md.step": "stap",
  "wb.untitled": "Whiteboard-review",
  "wb.explainFlow": "Gegevensstroom toelichten",
  "wb.updated": "Bijgewerkt: {time} UTC",
  "wb.toggleTheme": "Thema wisselen",
  "wb.filesSummary": "{files} bestanden ({logic} met logica, +{add}/-{del})",
  "wb.calloutsCount": "{count} aandachtspunten",
  "wb.decisionsCount": "{count} besluiten",
  "wb.sessionReviewed": "Bestanden met logica geverifieerd in deze sessie: {verified}/{total}",
  "wb.unexplainedFilter": "Niet toegelicht ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Passend maken ({percent}%)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "Geselecteerd anker: {anchor}",
  "wb.clear": "Wissen",
  "wb.calloutsTitle": "Aandachtspunten en risico's ({count})",
  "wb.severity.security": "BEVEILIGING",
  "wb.severity.breaking": "INCOMPATIBELE WIJZIGING",
  "wb.severity.warning": "WAARSCHUWING",
  "wb.severity.info": "INFO",
  "wb.decisionsTitle": "Besluitenlogboek ({count})",
  "wb.decisionsAll": "Alle ({count})",
  "wb.autonomyAgentTab": "Zelfstandig door de agent",
  "wb.autonomyUserTab": "Op aanwijzing van de gebruiker",
  "wb.autonomy.agent-autonomous": "zelfstandig door de agent",
  "wb.autonomy.user-directed": "op aanwijzing van de gebruiker",
  "wb.alternatives": "Overwogen alternatieven:",
  "wb.changedFilesTitle": "Gewijzigde bestanden ({count})",
  "wb.searchPlaceholder": "Filter op bestand of symbool (/)",
  "wb.lenses": "Invalshoeken:",
  "wb.all": "Alle",
  "wb.filesAll": "Alle ({count})",
  "wb.filterLogic": "Alleen logica",
  "wb.filterTests": "Tests",
  "wb.filterDocs": "Documentatie",
  "wb.noMatch": "Geen bestanden voldoen aan het huidige filter.",
  "wb.markReviewed": "Markeren als beoordeeld in deze sessie",
  "wb.unexplainedBadge": "niet toegelicht",
  "wb.showSummary": "Samenvatting tonen",
  "wb.showRawDiff": "Ruwe diff tonen",
  "wb.importance.high": "HOOG",
  "wb.importance.medium": "GEMIDDELD",
  "wb.importance.low": "LAAG",
  "wb.nodeKind.service": "SERVICE",
  "wb.nodeKind.component": "COMPONENT",
  "wb.nodeKind.database": "DATABASE",
  "wb.nodeKind.actor": "ACTOR",
  "wb.nodeKind.function": "FUNCTIE",
  "wb.nodeKind.entity": "ENTITEIT",
  "wb.changeStatus.added": "TOEGEVOEGD",
  "wb.changeStatus.modified": "GEWIJZIGD",
  "wb.changeStatus.deleted": "VERWIJDERD",
  "wb.changeStatus.unchanged": "ONGEWIJZIGD",
  "serviceClient.noService": "De lokale Whiteboard-service is nog niet goedgekeurd. Schakel deze in via Settings \u2192 Extensions.",
  "serviceClient.disabled": "De Whiteboard-extensie is uitgeschakeld in Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "De service heeft ongeldige JSON teruggegeven ({status}).",
  "serviceClient.httpStatus": "De service heeft HTTP {status} teruggegeven",
  "serviceError.BODY_TOO_LARGE": "De inhoud van het verzoek is te groot.",
  "serviceError.DIR_REQUIRED": 'De vereiste queryparameter "dir" ontbreekt.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Projectmap niet gevonden: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Ongeldige waarde voor een geheel getal: "{value}".',
  "serviceError.BODY_INVALID_JSON": "De inhoud van het verzoek moet geldige JSON zijn.",
  "serviceError.BODY_NOT_OBJECT": "De inhoud van het verzoek moet een JSON-object zijn.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" moet een array zijn.',
  "serviceError.UNAUTHORIZED": "Niet geautoriseerd",
  "serviceError.INVALID_SESSION_EVENT": "Ongeldige gegevens voor de sessiegebeurtenis.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking moet "on-demand" of "live-loop" zijn.',
  "serviceError.INVALID_BASE_REF": 'Ongeldige baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Ongeldige headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": 'Het veld "summary" is verplicht voor de review.',
  "serviceError.INVALID_REVIEW_ID": 'Ongeldige reviewId: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": 'Review "{reviewId}" niet gevonden.',
  "serviceError.NO_VALID_OVERRIDES": "Geen geldige aanpassingen voor diffblokken opgegeven.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format moet "html" of "markdown" zijn.',
  "serviceError.NOT_FOUND": "Niet gevonden",
  "serviceError.INTERNAL_ERROR": "Interne serverfout",
  "serviceError.INVALID_FILE_PATH": "Ongeldig relatief bestandspad.",
  "serviceError.PATH_ESCAPES_PROJECT": "Het pad verwijst naar een locatie buiten de projectmap.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "Het doel van de symbolische koppeling ligt buiten de projectmap.",
  "serviceError.FILE_NOT_FOUND": "Bestand niet gevonden: {path}",
  "serviceError.NOT_REGULAR_FILE": "Het doel is geen regulier bestand: {path}",
  "serviceError.INVALID_TAGS": "Ongeldige tags."
};

// src/shared/locales/uk.ts
var UK = {
  "common.noProject": "\u041D\u0435\u043C\u0430\u0454 \u043F\u0440\u043E\u0454\u043A\u0442\u0443",
  "common.refresh": "\u041E\u043D\u043E\u0432\u0438\u0442\u0438",
  "common.close": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
  "common.askAgent": "\u0417\u0430\u043F\u0438\u0442\u0430\u0442\u0438 \u0430\u0433\u0435\u043D\u0442\u0430",
  "time.justNow": "\u0449\u043E\u0439\u043D\u043E",
  "time.minutesAgo": "{n} \u0445\u0432 \u0442\u043E\u043C\u0443",
  "time.hoursAgo": "{n} \u0433\u043E\u0434 \u0442\u043E\u043C\u0443",
  "time.daysAgo": "{n} \u0434\u043D. \u0442\u043E\u043C\u0443",
  "status.nudging": "\u0417\u043C\u0456\u043D\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u0456\u0432 \u043B\u043E\u0433\u0456\u043A\u0438: {count} (+{add}/-{del} \u043F\u0440\u043E\u0442\u0438 {base}) \u2014 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u043A\u043E\u043C\u0456\u0442\u0443 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u043E\u0433\u043B\u044F\u0434\u0443",
  "status.fresh": "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u043E \u2022 {head} \u0431\u0435\u0437 \u043D\u043E\u0432\u0438\u0445 \u0437\u043C\u0456\u043D",
  "status.changedVsBase": "\u0417\u043C\u0456\u043D\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u0456\u0432 \u043F\u0440\u043E\u0442\u0438 {base}: {total}, \u0456\u0437 \u043D\u0438\u0445 \u0444\u0430\u0439\u043B\u0456\u0432 \u043B\u043E\u0433\u0456\u043A\u0438: {logic}",
  "status.ready": "\u041C\u043E\u0436\u043D\u0430 \u0441\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043E\u0433\u043B\u044F\u0434\u0443 \u0430\u0431\u043E \u043F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445",
  "toast.promptDrafted": "\u0423 \u043F\u043E\u043B\u0456 \u0447\u0430\u0442\u0443 \u043F\u0456\u0434\u0433\u043E\u0442\u043E\u0432\u043B\u0435\u043D\u043E \u0437\u0430\u043F\u0438\u0442 \u043D\u0430 \u043E\u0433\u043B\u044F\u0434 Whiteboard.",
  "toast.smallModelFailed": "\u041F\u043E\u043C\u0438\u043B\u043A\u0430 Small Model: {error}",
  "toast.quickDraftSaved": "\u0428\u0432\u0438\u0434\u043A\u0443 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043E\u0433\u043B\u044F\u0434\u0443 \u0432\u0456\u0434 Small Model \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E.",
  "toast.hunkSummarySaved": "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u0441\u0442\u0438\u0441\u043B\u0438\u0439 \u043E\u043F\u0438\u0441 \u0432\u0456\u0434 Small Model \u0434\u043B\u044F {filePath}.",
  "toast.contextSent": "\u041A\u043E\u043D\u0442\u0435\u043A\u0441\u0442 \u0434\u043E\u0434\u0430\u043D\u043E \u0432 \u043F\u043E\u043B\u0435 \u0447\u0430\u0442\u0443 \u2014 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0439\u043E\u0433\u043E \u0439 \u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u041D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438\xBB.",
  "toast.verifyNode": "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 {label}",
  "toast.decisionTitle": "\u0420\u0456\u0448\u0435\u043D\u043D\u044F: {title}",
  "toast.promptInserted": "\u0417\u0430\u043F\u0438\u0442 \u043D\u0430 \u043E\u0433\u043B\u044F\u0434 \u0433\u0456\u043B\u043A\u0438 \u0434\u043E\u0434\u0430\u043D\u043E \u0432 \u043F\u043E\u043B\u0435 \u0447\u0430\u0442\u0443.",
  "toast.noChangedFiles": "\u041C\u0456\u0436 {base} \u0456 {head} \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0437\u043C\u0456\u043D\u0435\u043D\u0438\u0445 \u0444\u0430\u0439\u043B\u0456\u0432.",
  "toast.quickDraftCreatedTruncated": "\u0428\u0432\u0438\u0434\u043A\u0443 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E (\u0443 \u043C\u0435\u0436\u0430\u0445 \u043B\u0456\u043C\u0456\u0442\u0443 Small Model \u0443\u043C\u0456\u0441\u0442\u0438\u043B\u043E\u0441\u044F {included}/{total} \u0444\u0430\u0439\u043B\u0456\u0432).",
  "toast.quickDraftCreated": "\u0428\u0432\u0438\u0434\u043A\u0443 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E \u0434\u043B\u044F {base}...{head}.",
  "toast.liveLoopEnabled": "\u0414\u043B\u044F {project} \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E \u0432\u0456\u0434\u0441\u0442\u0435\u0436\u0435\u043D\u043D\u044F \u0440\u0456\u0448\u0435\u043D\u044C \u0443 \u0440\u0435\u0436\u0438\u043C\u0456 \xAB\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B\xBB.",
  "toast.liveLoopCleared": "\u0414\u043B\u044F {project} \u0432\u0438\u043B\u0443\u0447\u0435\u043D\u043E \u0456\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0456\u044E \u0440\u0435\u0436\u0438\u043C\u0443 \xAB\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B\xBB (\u0440\u0435\u0436\u0438\u043C \xAB\u041D\u0430 \u0437\u0430\u043F\u0438\u0442\xBB).",
  "toast.instructionsRejected": '\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0441\u0442\u043E\u0441\u0443\u0432\u0430\u0442\u0438 \u0456\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0456\u044E \u0440\u043E\u0431\u043E\u0447\u043E\u0433\u043E \u043F\u0440\u043E\u0441\u0442\u043E\u0440\u0443: \u0445\u043E\u0441\u0442 \u0432\u0456\u0434\u0445\u0438\u043B\u0438\u0432 \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0456\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0456\u0439. \u041D\u0430\u0434\u0430\u0439\u0442\u0435 \u0434\u043E\u0437\u0432\u0456\u043B "instructions" \u0443 Settings \u2192 Extensions.',
  "toast.instructionsWarning": '\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0441\u0442\u043E\u0441\u0443\u0432\u0430\u0442\u0438 \u0456\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0456\u044E \u0440\u043E\u0431\u043E\u0447\u043E\u0433\u043E \u043F\u0440\u043E\u0441\u0442\u043E\u0440\u0443: {warning}. \u041D\u0430\u0434\u0430\u0439\u0442\u0435 \u0434\u043E\u0437\u0432\u0456\u043B "instructions" \u0443 Settings \u2192 Extensions.',
  "toast.summarizeAdded": "\u0414\u043B\u044F {filePath} \u0434\u043E\u0434\u0430\u043D\u043E \u0441\u0442\u0438\u0441\u043B\u0438\u0445 \u043E\u043F\u0438\u0441\u0456\u0432 \u0443 \u0432\u0438\u0433\u043B\u044F\u0434\u0456 \u043F\u0441\u0435\u0432\u0434\u043E\u043A\u043E\u0434\u0443: {count}.",
  "toast.refreshPromptInserted": "\u0417\u0430\u043F\u0438\u0442 \u043D\u0430 \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u0433\u043B\u044F\u0434\u0443 \u0434\u043E\u0434\u0430\u043D\u043E \u0432 \u043F\u043E\u043B\u0435 \u0447\u0430\u0442\u0443.",
  "toast.unexplainedFileTitle": "\u0411\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F: {filePath}",
  "toast.explainFlowPromptInserted": "\u0417\u0430\u043F\u0438\u0442 \u043D\u0430 \u043F\u043E\u043A\u0440\u043E\u043A\u043E\u0432\u0438\u0439 \u043E\u0433\u043B\u044F\u0434 \u043F\u043E\u0442\u043E\u043A\u0443 \u0434\u0430\u043D\u0438\u0445 \u0434\u043E\u0434\u0430\u043D\u043E \u0432 \u043F\u043E\u043B\u0435 \u0447\u0430\u0442\u0443. \u041D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u041D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438\xBB, \u0449\u043E\u0431 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0438 \u043F\u043E\u0431\u0443\u0434\u043E\u0432\u0443 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0438.",
  "toast.copiedMarkdown": "\u041E\u0433\u043B\u044F\u0434 \u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0456 Markdown + Mermaid \u0441\u043A\u043E\u043F\u0456\u0439\u043E\u0432\u0430\u043D\u043E \u0432 \u0431\u0443\u0444\u0435\u0440 \u043E\u0431\u043C\u0456\u043D\u0443.",
  "toast.copyMarkdownFailed": "\u041D\u0435\u043C\u0430\u0454 \u0434\u043E\u0441\u0442\u0443\u043F\u0443 \u0434\u043E \u0431\u0443\u0444\u0435\u0440\u0430 \u043E\u0431\u043C\u0456\u043D\u0443. \u0421\u043A\u043E\u0440\u0438\u0441\u0442\u0430\u0439\u0442\u0435\u0441\u044F \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u044E Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "\u0424\u0430\u0439\u043B {filename} ({sizeKb} KB) \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u0434\u043E {outputPath}",
  "toast.exportSavedTruncated": "\u0424\u0430\u0439\u043B {filename} ({sizeKb} KB) \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u0434\u043E ...{tail}",
  "settings.postTurn": "\u041F\u0456\u0441\u043B\u044F \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0456:",
  "settings.modeOff": "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  "settings.modeNudge": "\u041D\u0430\u0433\u0430\u0434\u0443\u0432\u0430\u043D\u043D\u044F",
  "settings.modeAutoDraft": "\u0410\u0432\u0442\u043E\u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430",
  "settings.minLogicFiles": "\u041C\u0456\u043D. \u043A\u0456\u043B\u044C\u043A\u0456\u0441\u0442\u044C \u0444\u0430\u0439\u043B\u0456\u0432 \u043B\u043E\u0433\u0456\u043A\u0438:",
  "settings.decisions": "\u0420\u0456\u0448\u0435\u043D\u043D\u044F:",
  "settings.onDemand": "\u041D\u0430 \u0437\u0430\u043F\u0438\u0442",
  "settings.liveLoop": "\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B",
  "settings.decisionTrackingTitle": "\u0412\u0438\u0431\u0435\u0440\u0456\u0442\u044C, \u043A\u043E\u043B\u0438 \u0437\u0430\u043F\u0438\u0441\u0443\u0432\u0430\u0442\u0438 \u0440\u0456\u0448\u0435\u043D\u043D\u044F: \u043B\u0438\u0448\u0435 \u043F\u0456\u0434 \u0447\u0430\u0441 \u043E\u0433\u043B\u044F\u0434\u0443 \u0432 \u0447\u0430\u0442\u0456 (\xAB\u041D\u0430 \u0437\u0430\u043F\u0438\u0442\xBB) \u0447\u0438 \u043F\u0440\u043E\u0442\u044F\u0433\u043E\u043C \u0441\u0435\u0430\u043D\u0441\u0443 \u0437\u0430 \u0456\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0456\u044F\u043C\u0438 \u0440\u043E\u0431\u043E\u0447\u043E\u0433\u043E \u043F\u0440\u043E\u0441\u0442\u043E\u0440\u0443 (\xAB\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B\xBB)",
  "settings.decisionsHint": "\u0412\u0456\u0434\u043E\u043C\u0435 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F: \u0448\u0432\u0438\u0434\u043A\u0430 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430 (Small Model) \u0432\u0440\u0430\u0445\u043E\u0432\u0443\u0454 \u043B\u0438\u0448\u0435 git diff \u0456 \u043D\u0435 \u0444\u0456\u043A\u0441\u0443\u0454 \u0440\u0456\u0448\u0435\u043D\u044C. \u0421\u043A\u043E\u0440\u0438\u0441\u0442\u0430\u0439\u0442\u0435\u0441\u044F \u043E\u0433\u043B\u044F\u0434\u043E\u043C \u0443 \u0447\u0430\u0442\u0456 \u0430\u0431\u043E \u0440\u0435\u0436\u0438\u043C\u043E\u043C \xAB\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B\xBB.",
  "settings.done": "\u0413\u043E\u0442\u043E\u0432\u043E",
  "settings.language": "\u041C\u043E\u0432\u0430",
  "settings.localeAuto": "\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E",
  "settings.button": "\u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F",
  "settings.title": "\u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u0442\u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u0438\u0439 \u043E\u0433\u043B\u044F\u0434 \u043F\u0456\u0441\u043B\u044F \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0456 \u0439 \u0432\u0456\u0434\u0441\u0442\u0435\u0436\u0435\u043D\u043D\u044F \u0440\u0456\u0448\u0435\u043D\u044C \u0443 \u0440\u0435\u0436\u0438\u043C\u0456 \xAB\u0411\u0435\u0437\u043F\u0435\u0440\u0435\u0440\u0432\u043D\u0438\u0439 \u0446\u0438\u043A\u043B\xBB",
  "export.title": "\u0415\u043A\u0441\u043F\u043E\u0440\u0442\u0443\u0432\u0430\u0442\u0438 \u043E\u0433\u043B\u044F\u0434 \u0443 Markdown \u0430\u0431\u043E \u0432 \u0430\u0432\u0442\u043E\u043D\u043E\u043C\u043D\u0438\u0439 \u0456\u043D\u0442\u0435\u0440\u0430\u043A\u0442\u0438\u0432\u043D\u0438\u0439 HTML",
  "export.button": "\u0415\u043A\u0441\u043F\u043E\u0440\u0442",
  "export.saving": "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F\u2026",
  "export.copyMarkdown": "\u041A\u043E\u043F\u0456\u044E\u0432\u0430\u0442\u0438 Markdown",
  "export.copyMarkdownDesc": "\u0414\u043B\u044F \u0432\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043D\u044F \u0432 \u043E\u043F\u0438\u0441 \u0430\u0431\u043E \u043A\u043E\u043C\u0435\u043D\u0442\u0430\u0440 \u0434\u043E PR / MR",
  "export.saveMarkdown": "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 Markdown (.md)",
  "export.saveMarkdownDesc": "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456 exports/ Whiteboard \u0456 \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454 \u0441\u043A\u043E\u043F\u0456\u044E\u0432\u0430\u0442\u0438 \u0448\u043B\u044F\u0445",
  "export.saveHtml": "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0456\u043D\u0442\u0435\u0440\u0430\u043A\u0442\u0438\u0432\u043D\u0438\u0439 HTML (.html)",
  "export.saveHtmlDesc": "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454 \u0430\u0432\u0442\u043E\u043D\u043E\u043C\u043D\u0438\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434\u0430\u0447 \u0443 exports/ \u0434\u043B\u044F \u0430\u0440\u0442\u0435\u0444\u0430\u043A\u0442\u0456\u0432 PR / MR",
  "review.backToReviews": "\u2190 \u041E\u0433\u043B\u044F\u0434\u0438",
  "review.switchProjectTitle": "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0440\u043E\u0431\u043E\u0447\u0438\u0439 \u043F\u0440\u043E\u0441\u0442\u0456\u0440 \u043F\u0440\u043E\u0454\u043A\u0442\u0443",
  "review.staleTitle": "\u0417\u0430\u043F\u0438\u0441\u0430\u043D\u0438\u0439 HEAD: {recorded} \u2192 \u043F\u043E\u0442\u043E\u0447\u043D\u0438\u0439: {current}. \u041D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C, \u0449\u043E\u0431 \u043F\u0456\u0434\u0433\u043E\u0442\u0443\u0432\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0442 \u043D\u0430 \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044F.",
  "review.staleRefreshCount": "\u0417\u0430\u0441\u0442\u0430\u0440\u0456\u043B\u043E (+{count}) \u2022 \u041E\u043D\u043E\u0432\u0438\u0442\u0438",
  "review.staleRefresh": "\u0417\u0430\u0441\u0442\u0430\u0440\u0456\u043B\u043E \u2022 \u041E\u043D\u043E\u0432\u0438\u0442\u0438",
  "review.viewModeTitle": "\u041F\u0435\u0440\u0435\u043C\u043A\u043D\u0443\u0442\u0438 \u0432\u0438\u0433\u043B\u044F\u0434 \u043C\u0456\u0436 \u0440\u0435\u0436\u0438\u043C\u0430\u043C\u0438 \xAB\u0414\u043E\u0440\u0456\u0436\u043A\u0438\xBB \u0442\u0430 \xAB\u0413\u0440\u0430\u0444\xBB",
  "review.viewSwimlane": "\u0414\u043E\u0440\u0456\u0436\u043A\u0438",
  "review.viewGraph": "\u0413\u0440\u0430\u0444",
  "review.densityTitle": "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0432\u0456\u0434\u0441\u0442\u0430\u043D\u044C \u043C\u0456\u0436 \u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u043C\u0438 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0438",
  "review.densityCompact": "\u041A\u043E\u043C\u043F\u0430\u043A\u0442\u043D\u043E",
  "review.densityWide": "\u041F\u0440\u043E\u0441\u0442\u043E\u0440\u043E",
  "review.tabCanvas": "\u041F\u043E\u043B\u043E\u0442\u043D\u043E",
  "review.tabWalkthrough": "\u041F\u043E\u043A\u0440\u043E\u043A\u043E\u0432\u0438\u0439 \u043E\u0433\u043B\u044F\u0434",
  "review.tabDiff": "\u0417\u043C\u0456\u043D\u0438 ({count})",
  "review.tabDecisions": "\u0420\u0456\u0448\u0435\u043D\u043D\u044F ({count})",
  "review.autonomousCount": "\u0421\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u0438\u0445 \u0440\u0456\u0448\u0435\u043D\u044C \u0430\u0433\u0435\u043D\u0442\u0430: {count}",
  "review.drawerToggleTitleHide": "\u0420\u043E\u0437\u0433\u043E\u0440\u043D\u0443\u0442\u0438 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0443 \u043D\u0430 \u0432\u0441\u044E \u0448\u0438\u0440\u0438\u043D\u0443",
  "review.drawerToggleTitleShow": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0431\u0456\u0447\u043D\u0443 \u043F\u0430\u043D\u0435\u043B\u044C",
  "review.hideDrawer": "\u0421\u0445\u043E\u0432\u0430\u0442\u0438 \u043F\u0430\u043D\u0435\u043B\u044C",
  "review.showDrawer": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u043F\u0430\u043D\u0435\u043B\u044C",
  "list.openProjectHint": "\u0412\u0456\u0434\u043A\u0440\u0438\u0439\u0442\u0435 \u0440\u043E\u0431\u043E\u0447\u0438\u0439 \u043F\u0440\u043E\u0441\u0442\u0456\u0440 \u043F\u0440\u043E\u0454\u043A\u0442\u0443, \u0449\u043E\u0431 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u043E\u0433\u043B\u044F\u0434\u0438 Whiteboard.",
  "list.emptyTitle": "\u0423 \u0446\u044C\u043E\u043C\u0443 \u043F\u0440\u043E\u0454\u043A\u0442\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u043E\u0433\u043B\u044F\u0434\u0456\u0432",
  "list.emptyHint": "\u041F\u043E\u043F\u0440\u043E\u0441\u0456\u0442\u044C \u0430\u0433\u0435\u043D\u0442\u0430 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0437\u043C\u0456\u043D\u0438 \u0432 \u0433\u0456\u043B\u0446\u0456 \u0443 \u0432\u0456\u0437\u0443\u0430\u043B\u044C\u043D\u043E\u043C\u0443 \u043E\u0433\u043B\u044F\u0434\u0456 Whiteboard.",
  "list.explainChanges": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u0437\u043C\u0456\u043D\u0438 \u0443 Whiteboard",
  "list.explainPrefix": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438",
  "list.diagrams_one": "{count} \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0430",
  "list.diagrams_many": "\u0414\u0456\u0430\u0433\u0440\u0430\u043C: {count}",
  "list.decisions_one": "{count} \u0440\u0456\u0448\u0435\u043D\u043D\u044F",
  "list.decisions_many": "\u0420\u0456\u0448\u0435\u043D\u044C: {count}",
  "list.explainPlaceholder": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445\u2026",
  "list.explainButton": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438",
  "tags.viewByProject": "\u0417\u0430 \u043F\u0440\u043E\u0454\u043A\u0442\u043E\u043C",
  "tags.viewByTags": "\u0417\u0430 \u0442\u0435\u0433\u0430\u043C\u0438",
  "tags.viewToggleTitle": "\u041F\u0435\u0440\u0435\u043C\u043A\u043D\u0443\u0442\u0438 \u043C\u0456\u0436 \u043F\u043E\u0434\u0430\u043D\u043D\u044F\u043C \u0437\u0430 \u043F\u0440\u043E\u0454\u043A\u0442\u043E\u043C \u0456 \u043F\u043E\u0434\u0430\u043D\u043D\u044F\u043C \u0437\u0430 \u0442\u0435\u0433\u0430\u043C\u0438",
  "tags.groupBy": "\u0413\u0440\u0443\u043F\u0443\u0432\u0430\u0442\u0438 \u0437\u0430",
  "tags.groupAuto": "\u0410\u0432\u0442\u043E",
  "tags.groupHint": '\u0410\u0432\u0442\u043E \u0432\u0438\u0431\u0438\u0440\u0430\u0454 "task", \u044F\u043A\u0449\u043E \u0432\u0456\u043D \u0454, \u0456\u043D\u0430\u043A\u0448\u0435 \u0442\u0438\u043F \u0456\u0437 \u043D\u0430\u0439\u0431\u0456\u043B\u044C\u0448\u043E\u044E \u043A\u0456\u043B\u044C\u043A\u0456\u0441\u0442\u044E \u043E\u0433\u043B\u044F\u0434\u0456\u0432 \u0456\u0437 \u0442\u0435\u0433\u0430\u043C\u0438. \u041E\u0433\u043B\u044F\u0434\u0438 \u0431\u0435\u0437 \u0442\u0435\u0433\u0430 \u0432\u0438\u0431\u0440\u0430\u043D\u043E\u0433\u043E \u0442\u0438\u043F\u0443 \u0437\u2019\u044F\u0432\u043B\u044F\u044E\u0442\u044C\u0441\u044F \u0432 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \xAB\u041D\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E\xBB.',
  "tags.currentOnly": "\u041B\u0438\u0448\u0435 \u043F\u043E\u0442\u043E\u0447\u043D\u0438\u0439 {tag}",
  "tags.currentTitle": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u043B\u0438\u0448\u0435 \u043E\u0433\u043B\u044F\u0434\u0438 \u0437 \u0442\u0435\u0433\u043E\u043C \u0437\u0430 \u0437\u0430\u043C\u043E\u0432\u0447\u0443\u0432\u0430\u043D\u043D\u044F\u043C \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u0457 \u0442\u0435\u043A\u0438",
  "tags.currentBadge": "\u25CF \u041F\u043E\u0442\u043E\u0447\u043D\u0438\u0439",
  "tags.unassigned": "\u041D\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E {kind} ({count})",
  "tags.unassignedNote": "\u041E\u0433\u043B\u044F\u0434\u0438 \u0431\u0435\u0437 \u0442\u0435\u0433\u0430 {kind}",
  "tags.unassignedAll": "\u041D\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E ({count})",
  "tags.unassignedAllNote": "\u0422\u0435\u0433\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454. \u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u0442\u0435\u0433\u0438 \u043A\u043D\u043E\u043F\u043A\u043E\u044E \uFF0B \u043D\u0430 \u043A\u0430\u0440\u0442\u0446\u0456, \u0456 \u043E\u0433\u043B\u044F\u0434\u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E \u0433\u0440\u0443\u043F\u0443\u0432\u0430\u0442\u0438\u043C\u0443\u0442\u044C\u0441\u044F \u0437\u0430 \u0442\u0435\u0433\u0430\u043C\u0438.",
  "tags.groupStats": "{count} \u043E\u0433\u043B\u044F\u0434\u0456\u0432 \xB7 \u0443 {projects} \u043F\u0440\u043E\u0454\u043A\u0442\u0430\u0445",
  "tags.groupStatsCount": "{count} \u043E\u0433\u043B\u044F\u0434\u0456\u0432",
  "tags.filtering": "\u0424\u0456\u043B\u044C\u0442\u0440\u0443\u0432\u0430\u043D\u043D\u044F:",
  "tags.clearFilter": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440",
  "tags.clearAll": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438 \u0439 \u043F\u043E\u0448\u0443\u043A",
  "tags.emptyTitle": "\u041D\u0435\u043C\u0430\u0454 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u043D\u0438\u0445 \u043E\u0433\u043B\u044F\u0434\u0456\u0432",
  "tags.emptySub": "\u0416\u043E\u0434\u0435\u043D \u043E\u0433\u043B\u044F\u0434 \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454 \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u043C\u0443 \u0444\u0456\u043B\u044C\u0442\u0440\u0443 \u0442\u0435\u0433\u0456\u0432, \u043F\u043E\u0448\u0443\u043A\u043E\u0432\u043E\u043C\u0443 \u0437\u0430\u043F\u0438\u0442\u0443 \u0447\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0443 \xAB\u043B\u0438\u0448\u0435 \u043F\u043E\u0442\u043E\u0447\u043D\u0438\u0439\xBB. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0457\u0445 \u043E\u0447\u0438\u0441\u0442\u0438\u0442\u0438.",
  "tags.emptyNoTags": "\u0429\u0435 \u043D\u0435\u043C\u0430\u0454 \u043E\u0433\u043B\u044F\u0434\u0456\u0432 \u0456\u0437 \u0442\u0435\u0433\u0430\u043C\u0438",
  "tags.emptyNoTagsHint": "\u0421\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u043E\u0433\u043B\u044F\u0434 \u0456\u0437 \u0442\u0435\u0433\u0430\u043C\u0438 \u0430\u0431\u043E \u043F\u0456\u0441\u043B\u044F \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u0442\u0435\u0433\u0438 \u0432 \u043F\u043E\u0434\u0430\u043D\u043D\u0456 \xAB\u0417\u0430 \u0442\u0435\u0433\u0430\u043C\u0438\xBB.",
  "tags.loadFailed": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u043E\u0433\u043B\u044F\u0434\u0438: {error}",
  "tags.searchPlaceholder": "\u041F\u043E\u0448\u0443\u043A \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0456\u0432\u2026",
  "tags.addPlaceholder": "kind:value, \u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C Enter, \u0449\u043E\u0431 \u0434\u043E\u0434\u0430\u0442\u0438",
  "tags.addButton": "\u0414\u043E\u0434\u0430\u0442\u0438",
  "tags.addHint": "\u0422\u0438\u043F \u043C\u0430\u043B\u0438\u043C\u0438 \u043B\u0456\u0442\u0435\u0440\u0430\u043C\u0438 + \u0434\u0432\u043E\u043A\u0440\u0430\u043F\u043A\u0430 + \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F, \u043D\u0430\u043F\u0440. pr:12, repo:demo",
  "tags.invalidFormat": "\u041D\u0435\u0434\u0456\u0439\u0441\u043D\u0438\u0439 \u0444\u043E\u0440\u043C\u0430\u0442: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F kind:value.",
  "tags.duplicate": "\u0422\u0435\u0433 \u0443\u0436\u0435 \u0456\u0441\u043D\u0443\u0454.",
  "tags.limit": "\u041E\u0433\u043B\u044F\u0434 \u043C\u043E\u0436\u0435 \u043C\u0430\u0442\u0438 \u0449\u043E\u043D\u0430\u0439\u0431\u0456\u043B\u044C\u0448\u0435 {max} \u0442\u0435\u0433\u0456\u0432.",
  "tags.saved": "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E",
  "tags.saveFailed": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0442\u0435\u0433\u0438: {error}",
  "tags.removeTitle": "\u0412\u0438\u043B\u0443\u0447\u0438\u0442\u0438 \u0442\u0435\u0433 {tag}",
  "tags.noTagsOnReview": "\u041D\u0435\u043C\u0430\u0454 \u0442\u0435\u0433\u0456\u0432",
  "tags.reviewsPane": "\u041E\u0433\u043B\u044F\u0434\u0438",
  "tags.collapseList": "\u0417\u0433\u043E\u0440\u043D\u0443\u0442\u0438 \u0441\u043F\u0438\u0441\u043E\u043A",
  "tags.expandList": "\u0420\u043E\u0437\u0433\u043E\u0440\u043D\u0443\u0442\u0438 \u0441\u043F\u0438\u0441\u043E\u043A",
  "tags.collapseGroup": "\u0417\u0433\u043E\u0440\u043D\u0443\u0442\u0438 \u0433\u0440\u0443\u043F\u0443",
  "tags.expandGroup": "\u0420\u043E\u0437\u0433\u043E\u0440\u043D\u0443\u0442\u0438 \u0433\u0440\u0443\u043F\u0443",
  "tags.loading": "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F \u043E\u0433\u043B\u044F\u0434\u0456\u0432\u2026",
  "tags.projectPill": "\u041F\u0440\u043E\u0454\u043A\u0442:",
  "explain.placeholder": "\u042F\u043A\u0438\u0439 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445 \u043C\u0430\u0454 \u0437\u043E\u0431\u0440\u0430\u0437\u0438\u0442\u0438 \u0430\u0433\u0435\u043D\u0442? \u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \xAB\u041F\u0435\u0440\u0435\u0434\u0430\u0432\u0430\u043D\u043D\u044F \u0434\u0430\u043D\u0438\u0445 \u0446\u0435\u043D\u0442\u0440\u0443 \u0432\u0438\u0442\u0440\u0430\u0442\xBB.",
  "explain.draftPrompt": "\u041F\u0456\u0434\u0433\u043E\u0442\u0443\u0432\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0442",
  "explain.cancel": "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438",
  "explain.explainFlow": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A",
  "explain.quickDraftTitle": "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043E\u0433\u043B\u044F\u0434\u0443 \u043D\u0430 \u043E\u0441\u043D\u043E\u0432\u0456 git diff \u0437\u0430 \u0434\u043E\u043F\u043E\u043C\u043E\u0433\u043E\u044E Small Model \u0432 OpenChamber (\u0432\u0440\u0430\u0445\u043E\u0432\u0443\u0454 \u043B\u0438\u0448\u0435 git diff, \u0431\u0435\u0437 \u0440\u0456\u0448\u0435\u043D\u044C \u0456\u0437 \u0447\u0430\u0442\u0443)",
  "explain.drafting": "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0438\u2026",
  "explain.quickDraft": "\u0428\u0432\u0438\u0434\u043A\u0430 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430",
  "explain.reviewInChat": "\u041E\u0433\u043B\u044F\u0434 \u0443 \u0447\u0430\u0442\u0456",
  "explain.muteTitle": "\u0412\u0438\u043C\u043A\u043D\u0443\u0442\u0438 \u043F\u0456\u0434\u0441\u0432\u0456\u0447\u0443\u0432\u0430\u043D\u043D\u044F \u043D\u0430\u0433\u0430\u0434\u0443\u0432\u0430\u043D\u043D\u044F \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u043A\u043E\u043C\u0456\u0442\u0443",
  "explain.mute": "\u041F\u0440\u0438\u0433\u043B\u0443\u0448\u0438\u0442\u0438",
  "canvas.noDiagrams": "\u0423 \u0446\u044C\u043E\u043C\u0443 \u043E\u0433\u043B\u044F\u0434\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0434\u0456\u0430\u0433\u0440\u0430\u043C.",
  "canvas.noDiagramsTitle": "\u0429\u0435 \u043D\u0435\u043C\u0430\u0454 \u0434\u0456\u0430\u0433\u0440\u0430\u043C Whiteboard",
  "canvas.noDiagramsTitleFor": "\u0414\u043B\u044F {project} \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0434\u0456\u0430\u0433\u0440\u0430\u043C Whiteboard",
  "canvas.emptyHint": "\u041F\u043E\u043F\u0440\u043E\u0441\u0456\u0442\u044C \u0430\u0433\u0435\u043D\u0442\u0430 OpenCode \u043F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445 \u0443 \u0431\u0443\u0434\u044C-\u044F\u043A\u0456\u0439 \u0433\u0456\u043B\u0446\u0456 \u0430\u0431\u043E \u043E\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u0437\u043C\u0456\u043D\u0438 \u0432 \u0433\u0456\u043B\u0446\u0456 \u0437\u0430 \u0434\u043E\u043F\u043E\u043C\u043E\u0433\u043E\u044E \u0434\u0456\u0430\u0433\u0440\u0430\u043C \u0456\u0437 \u043F\u0440\u0438\u0432\u2019\u044F\u0437\u043A\u0430\u043C\u0438 \u0434\u043E \u043A\u043E\u0434\u0443.",
  "canvas.openWorkspaceHint": "\u0412\u0456\u0434\u043A\u0440\u0438\u0439\u0442\u0435 \u0440\u043E\u0431\u043E\u0447\u0438\u0439 \u043F\u0440\u043E\u0441\u0442\u0456\u0440 \u043F\u0440\u043E\u0454\u043A\u0442\u0443 \u0432 OpenChamber, \u0449\u043E\u0431 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u043E\u0433\u043B\u044F\u0434\u0438 Whiteboard.",
  "canvas.explainPlaceholder": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445 \u0434\u043B\u044F\u2026 (\u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, \xAB\u0434\u0456\u0430\u043B\u043E\u0433 \u043F\u0435\u0440\u0435\u0434\u0430\u0432\u0430\u043D\u043D\u044F\xBB)",
  "canvas.explainDataFlow": "\u041F\u043E\u044F\u0441\u043D\u0438\u0442\u0438 \u043F\u043E\u0442\u0456\u043A \u0434\u0430\u043D\u0438\u0445",
  "canvas.quickDraftTitle": "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043E\u0433\u043B\u044F\u0434\u0443 \u0431\u0435\u0437\u043F\u043E\u0441\u0435\u0440\u0435\u0434\u043D\u044C\u043E \u0437\u0430 \u0434\u043E\u043F\u043E\u043C\u043E\u0433\u043E\u044E Small Model \u0432 OpenChamber (\u0432\u0440\u0430\u0445\u043E\u0432\u0443\u0454 \u043B\u0438\u0448\u0435 git diff, \u0431\u0435\u0437 \u0440\u0456\u0448\u0435\u043D\u044C \u0456\u0437 \u0447\u0430\u0442\u0443)",
  "canvas.draftingReview": "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0438 \u043E\u0433\u043B\u044F\u0434\u0443\u2026",
  "canvas.quickDraftSmallModel": "\u0428\u0432\u0438\u0434\u043A\u0430 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430 (Small Model)",
  "canvas.reviewBranchDiffChat": "\u041E\u0433\u043B\u044F\u0434 \u0437\u043C\u0456\u043D \u0443 \u0433\u0456\u043B\u0446\u0456 (\u0447\u0430\u0442)",
  "canvas.resizeTitle": "\u041F\u0435\u0440\u0435\u0442\u044F\u0433\u043D\u0456\u0442\u044C, \u0449\u043E\u0431 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0440\u043E\u0437\u043C\u0456\u0440\u0438 \u043F\u043E\u043B\u043E\u0442\u043D\u0430 \u0439 \u043F\u0430\u043D\u0435\u043B\u0456",
  "canvas.layoutFailed": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0440\u043E\u0437\u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0438 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0438: {message}",
  "canvas.prev": "\u041D\u0430\u0437\u0430\u0434",
  "canvas.next": "\u0414\u0430\u043B\u0456",
  "canvas.start": "\u041F\u043E\u0447\u0430\u0442\u0438",
  "canvas.reset": "\u0421\u043A\u0438\u043D\u0443\u0442\u0438",
  "canvas.walkthroughSteps": "\u041F\u043E\u043A\u0440\u043E\u043A\u043E\u0432\u0438\u0439 \u043E\u0433\u043B\u044F\u0434 (\u043A\u0440\u043E\u043A\u0456\u0432: {count})",
  "canvas.stepProgress": "\u041A\u0440\u043E\u043A {index}/{total}",
  "canvas.stepProgressLabel": "\u041A\u0440\u043E\u043A {index}/{total}: {label}",
  "canvas.stepLabel": "\u041A\u0440\u043E\u043A {n}",
  "canvas.askAgent": "\u0417\u0430\u043F\u0438\u0442\u0430\u0442\u0438 \u0430\u0433\u0435\u043D\u0442\u0430",
  "canvas.askAgentTitle": "\u0417\u0430\u043F\u0438\u0442\u0430\u0442\u0438 \u0430\u0433\u0435\u043D\u0442\u0430 OpenCode \u043F\u0440\u043E \u0446\u0435\u0439 \u0432\u0443\u0437\u043E\u043B",
  "canvas.sequenceNoParticipants": "\u041D\u0430 \u0446\u0456\u0439 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0456 \u043F\u043E\u0441\u043B\u0456\u0434\u043E\u0432\u043D\u043E\u0441\u0442\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0443\u0447\u0430\u0441\u043D\u0438\u043A\u0456\u0432.",
  "canvas.sequenceNoMessages": "\u041D\u0430 \u0446\u0456\u0439 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0456 \u043F\u043E\u0441\u043B\u0456\u0434\u043E\u0432\u043D\u043E\u0441\u0442\u0456 \u0449\u0435 \u043D\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F.",
  "nodeKind.service": "\u0421\u0435\u0440\u0432\u0456\u0441",
  "nodeKind.component": "\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442",
  "nodeKind.database": "\u0411\u0430\u0437\u0430 \u0434\u0430\u043D\u0438\u0445",
  "nodeKind.actor": "\u0423\u0447\u0430\u0441\u043D\u0438\u043A",
  "nodeKind.function": "\u0424\u0443\u043D\u043A\u0446\u0456\u044F",
  "nodeKind.entity": "\u0421\u0443\u0442\u043D\u0456\u0441\u0442\u044C",
  "changeStatus.added": "\u0434\u043E\u0434\u0430\u043D\u043E",
  "changeStatus.modified": "\u0437\u043C\u0456\u043D\u0435\u043D\u043E",
  "changeStatus.deleted": "\u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E",
  "changeStatus.unchanged": "\u0431\u0435\u0437 \u0437\u043C\u0456\u043D",
  "severity.security": "\u0411\u0415\u0417\u041F\u0415\u041A\u0410",
  "severity.breaking": "\u041D\u0415\u0421\u0423\u041C\u0406\u0421\u041D\u0406 \u0417\u041C\u0406\u041D\u0418",
  "severity.warning": "\u041F\u041E\u041F\u0415\u0420\u0415\u0414\u0416\u0415\u041D\u041D\u042F",
  "severity.info": "\u041F\u0420\u0418\u041C\u0406\u0422\u041A\u0410",
  "category.logic": "\u043B\u043E\u0433\u0456\u043A\u0430",
  "category.test": "\u0442\u0435\u0441\u0442",
  "category.docs": "\u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430\u0446\u0456\u044F",
  "category.config": "\u043A\u043E\u043D\u0444\u0456\u0433\u0443\u0440\u0430\u0446\u0456\u044F",
  "category.generated": "\u0437\u0433\u0435\u043D\u0435\u0440\u043E\u0432\u0430\u043D\u043E",
  "importance.high": "\u0432\u0438\u0441\u043E\u043A\u0430",
  "importance.medium": "\u0441\u0435\u0440\u0435\u0434\u043D\u044F",
  "importance.low": "\u043D\u0438\u0437\u044C\u043A\u0430",
  "autonomy.agent-autonomous": "\u0441\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u043E \u0430\u0433\u0435\u043D\u0442\u043E\u043C",
  "autonomy.user-directed": "\u0437\u0430 \u0432\u043A\u0430\u0437\u0456\u0432\u043A\u043E\u044E \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0430",
  "diff.verifiedCount": "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u0456\u0432 \u043B\u043E\u0433\u0456\u043A\u0438: {verified}/{total}",
  "diff.foldedNonLogic": "\u0417\u0433\u043E\u0440\u043D\u0443\u0442\u043E \u0456\u043D\u0448\u0438\u0445 \u0444\u0430\u0439\u043B\u0456\u0432: {count}",
  "diff.unexplainedCount": "\u0411\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F: {count}",
  "diff.verifyLogic": "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u043B\u043E\u0433\u0456\u043A\u0443",
  "diff.reset": "\u0421\u043A\u0438\u043D\u0443\u0442\u0438",
  "diff.lensesLabel": "\u0420\u0410\u041A\u0423\u0420\u0421\u0418",
  "diff.lensAll": "\u0423\u0441\u0456 ({count})",
  "diff.filterAll": "\u0423\u0441\u0456",
  "diff.filterLogic": "\u041B\u0438\u0448\u0435 \u043B\u043E\u0433\u0456\u043A\u0430",
  "diff.filterUnexplained": "\u0411\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F",
  "diff.filterTests": "\u0422\u0435\u0441\u0442\u0438",
  "diff.filterDocs": "\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430\u0446\u0456\u044F",
  "diff.filterOther": "\u0406\u043D\u0448\u0435",
  "diff.searchPlaceholder": "\u0424\u0456\u043B\u044C\u0442\u0440 \u0437\u0430 \u0444\u0430\u0439\u043B\u043E\u043C \u0430\u0431\u043E \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u043C (/)",
  "diff.loading": "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F git diff...",
  "diff.emptyNoChanges": "\u041F\u043E\u0440\u0456\u0432\u043D\u044F\u043D\u043D\u044F \u0433\u0456\u043B\u043E\u043A \u043D\u0435 \u0432\u0438\u044F\u0432\u0438\u043B\u043E \u0437\u043C\u0456\u043D \u0443 \u0444\u0430\u0439\u043B\u0430\u0445.",
  "diff.emptyNoMatch": "\u0416\u043E\u0434\u0435\u043D \u0437\u043C\u0456\u043D\u0435\u043D\u0438\u0439 \u0444\u0430\u0439\u043B \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454 \u0432\u0438\u0431\u0440\u0430\u043D\u043E\u043C\u0443 \u0444\u0456\u043B\u044C\u0442\u0440\u0443.",
  "diff.verifiedTitleOn": "\u041F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u043E \u044F\u043A \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u0438\u0439 (\u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C, \u0449\u043E\u0431 \u0437\u043D\u044F\u0442\u0438 \u043F\u043E\u0437\u043D\u0430\u0447\u043A\u0443)",
  "diff.verifiedTitleOff": "\u041F\u043E\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0444\u0430\u0439\u043B \u044F\u043A \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u0438\u0439",
  "diff.highlightTitle": "\u041F\u0456\u0434\u0441\u0432\u0456\u0442\u0438\u0442\u0438 \u0432\u0443\u0437\u043B\u0438 \u0439 \u0440\u0435\u0431\u0440\u0430 \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0438, \u0449\u043E \u043F\u043E\u0441\u0438\u043B\u0430\u044E\u0442\u044C\u0441\u044F \u043D\u0430 \u0446\u0435\u0439 \u0444\u0430\u0439\u043B",
  "diff.canvas": "\u041F\u043E\u043B\u043E\u0442\u043D\u043E",
  "diff.unexplainedTitle": "\u0417\u043C\u0456\u043D\u0435\u043D\u0438\u0439 \u0444\u0430\u0439\u043B \u043B\u043E\u0433\u0456\u043A\u0438 \u043D\u0435 \u043C\u0430\u0454 \u043F\u0440\u0438\u0432\u2019\u044F\u0437\u043A\u0438 \u0434\u043E \u0434\u0456\u0430\u0433\u0440\u0430\u043C, \u0440\u0456\u0448\u0435\u043D\u044C \u0447\u0438 \u043E\u043F\u0438\u0441\u0456\u0432 \u0443 \u0432\u0438\u0433\u043B\u044F\u0434\u0456 \u043F\u0441\u0435\u0432\u0434\u043E\u043A\u043E\u0434\u0443",
  "diff.unexplainedBadge": "\u0431\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F",
  "diff.overrides_one": "{count} \u043E\u043F\u0438\u0441",
  "diff.overrides_many": "\u041E\u043F\u0438\u0441\u0456\u0432: {count}",
  "diff.notReferenced": "\u0416\u043E\u0434\u0435\u043D \u0432\u0443\u0437\u043E\u043B, \u0440\u0435\u0431\u0440\u043E \u0434\u0456\u0430\u0433\u0440\u0430\u043C\u0438 \u0447\u0438 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0446\u0435\u0439 \u0444\u0430\u0439\u043B.",
  "diff.symbolTitle": "{kind} {symbol} (\u0440\u044F\u0434\u043A\u0438 {start}-{end}, {source})",
  "diff.pseudocodeSummary": "\u0421\u0422\u0418\u0421\u041B\u0418\u0419 \u041E\u041F\u0418\u0421 \u0423 \u0412\u0418\u0413\u041B\u042F\u0414\u0406 \u041F\u0421\u0415\u0412\u0414\u041E\u041A\u041E\u0414\u0423",
  "diff.resummarizeTitle": "\u041F\u043E\u0432\u0442\u043E\u0440\u043D\u043E \u0441\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u043E\u043F\u0438\u0441 \u0443 \u0432\u0438\u0433\u043B\u044F\u0434\u0456 \u043F\u0441\u0435\u0432\u0434\u043E\u043A\u043E\u0434\u0443 \u0437\u0430 \u0434\u043E\u043F\u043E\u043C\u043E\u0433\u043E\u044E Small Model \u0432 OpenChamber",
  "diff.summarizing": "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F \u043E\u043F\u0438\u0441\u0443\u2026",
  "diff.resummarize": "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0438 \u043E\u043F\u0438\u0441",
  "diff.hideRawDiff": "\u0421\u0445\u043E\u0432\u0430\u0442\u0438 \u0432\u0438\u0445\u0456\u0434\u043D\u0456 \u0437\u043C\u0456\u043D\u0438",
  "diff.showRawDiff": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0432\u0438\u0445\u0456\u0434\u043D\u0456 \u0437\u043C\u0456\u043D\u0438",
  "diff.noPseudocode": "\u041E\u043F\u0438\u0441\u0443 \u0443 \u0432\u0438\u0433\u043B\u044F\u0434\u0456 \u043F\u0441\u0435\u0432\u0434\u043E\u043A\u043E\u0434\u0443 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454.",
  "diff.summarizeTitle": "\u0421\u0442\u0438\u0441\u043B\u043E \u043E\u043F\u0438\u0441\u0430\u0442\u0438 \u0437\u043C\u0456\u043D\u0435\u043D\u0456 \u0444\u0443\u043D\u043A\u0446\u0456\u0457 \u0442\u0430 \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0438 \u043A\u043E\u0434\u0443 \u0437\u0430 \u0434\u043E\u043F\u043E\u043C\u043E\u0433\u043E\u044E Small Model \u0432 OpenChamber",
  "diff.summarizeSmallModel": "\u0421\u0442\u0438\u0441\u043B\u043E \u043E\u043F\u0438\u0441\u0430\u0442\u0438 (Small Model)",
  "diff.binaryOrEmpty": "\u0414\u0432\u0456\u0439\u043A\u043E\u0432\u0456 \u0434\u0430\u043D\u0456 \u0430\u0431\u043E \u043F\u043E\u0440\u043E\u0436\u043D\u0456\u0439 \u043D\u0430\u0431\u0456\u0440 \u0437\u043C\u0456\u043D ({status})",
  "decisions.all": "\u0423\u0441\u0456",
  "decisions.agentAutonomous": "\u0421\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u043E \u0430\u0433\u0435\u043D\u0442\u043E\u043C",
  "decisions.userDirected": "\u0417\u0430 \u0432\u043A\u0430\u0437\u0456\u0432\u043A\u043E\u044E \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0430",
  "decisions.emptyHint": "\u0414\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u043E\u0433\u043B\u044F\u0434\u0443 \u0449\u0435 \u043D\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0440\u0456\u0448\u0435\u043D\u044C. \u0412\u0456\u0434\u043E\u043C\u0435 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F: \u0448\u0432\u0438\u0434\u043A\u0430 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430 (Small Model) \u0432\u0440\u0430\u0445\u043E\u0432\u0443\u0454 \u043B\u0438\u0448\u0435 git diff \u0456 \u043D\u0435 \u0444\u0456\u043A\u0441\u0443\u0454 \u0440\u0456\u0448\u0435\u043D\u044C. \u0417\u0430\u043F\u0443\u0441\u0442\u0456\u0442\u044C \xAB\u041E\u0433\u043B\u044F\u0434 \u0443 \u0447\u0430\u0442\u0456\xBB \u043F\u0456\u0434 \u0447\u0430\u0441 \u0440\u043E\u0431\u043E\u0442\u0438 \u0437 \u043A\u043E\u0434\u043E\u043C \u0430\u0431\u043E \u0432\u0432\u0456\u043C\u043A\u043D\u0456\u0442\u044C Settings \u2192 Decisions: Live Loop, \u0449\u043E\u0431 \u0430\u0433\u0435\u043D\u0442 \u0447\u0435\u0440\u0435\u0437 whiteboard_add_decision \u0437\u0430\u043F\u0438\u0441\u0443\u0432\u0430\u0432 \u044F\u043A \u0441\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u0456 \u0440\u0456\u0448\u0435\u043D\u043D\u044F, \u0442\u0430\u043A \u0456 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u0437\u0430 \u0432\u043A\u0430\u0437\u0456\u0432\u043A\u043E\u044E \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0430.",
  "decisions.emptyFilter": "\u0416\u043E\u0434\u043D\u0435 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454 \u0446\u044C\u043E\u043C\u0443 \u0444\u0456\u043B\u044C\u0442\u0440\u0443.",
  "decisions.alternatives": "\u0420\u043E\u0437\u0433\u043B\u044F\u043D\u0443\u0442\u0456 \u0430\u043B\u044C\u0442\u0435\u0440\u043D\u0430\u0442\u0438\u0432\u0438:",
  "decisions.askAgent": "\u0417\u0430\u043F\u0438\u0442\u0430\u0442\u0438 \u0430\u0433\u0435\u043D\u0442\u0430 \u043F\u0440\u043E \u0446\u0435",
  "flow.overview": "\u041E\u0413\u041B\u042F\u0414",
  "flow.steps": "\u041A\u0420\u041E\u041A\u0418 \u041F\u041E\u0422\u041E\u041A\u0423 ({count})",
  "flow.anchoredComponents": "\u041A\u041E\u041C\u041F\u041E\u041D\u0415\u041D\u0422\u0418 \u0417 \u041F\u0420\u0418\u0412\u2019\u042F\u0417\u041A\u041E\u042E \u0414\u041E \u041A\u041E\u0414\u0423 ({count})",
  "snippet.anchoredCode": "\u041F\u0440\u0438\u0432\u2019\u044F\u0437\u0430\u043D\u0438\u0439 \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442 \u043A\u043E\u0434\u0443",
  "snippet.viewInDiff": "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u0443 \u0437\u043C\u0456\u043D\u0430\u0445",
  "snippet.close": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
  "snippet.loading": "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0430 \u0444\u0430\u0439\u043B\u0443...",
  "callouts.title": "\u041F\u0440\u0438\u043C\u0456\u0442\u043A\u0438 \u0442\u0430 \u0440\u0438\u0437\u0438\u043A\u0438 ({n})",
  "md.title": "# \u041E\u0433\u043B\u044F\u0434 Whiteboard: {summary}",
  "md.scope": "- **\u041E\u0431\u0441\u044F\u0433 \u043E\u0433\u043B\u044F\u0434\u0443:** {scope}{shaNote}",
  "md.reviewId": "- **ID \u043E\u0433\u043B\u044F\u0434\u0443:** `{id}`",
  "md.updated": "- **\u041E\u043D\u043E\u0432\u043B\u0435\u043D\u043E:** {updatedAt}",
  "md.parentReview": "- **\u0411\u0430\u0442\u044C\u043A\u0456\u0432\u0441\u044C\u043A\u0438\u0439 \u043E\u0433\u043B\u044F\u0434 \u0443 \u0441\u0442\u0435\u043A\u0443:** `{parentId}`",
  "md.calloutsHeading": "## \u041F\u0440\u0438\u043C\u0456\u0442\u043A\u0438 \u0442\u0430 \u0440\u0438\u0437\u0438\u043A\u0438",
  "md.diagramsHeading": "## \u0414\u0456\u0430\u0433\u0440\u0430\u043C\u0438",
  "md.decisionsHeading": "## \u0420\u0456\u0448\u0435\u043D\u043D\u044F",
  "md.changedFilesHeading": "## \u0417\u043C\u0456\u043D\u0435\u043D\u0456 \u0444\u0430\u0439\u043B\u0438",
  "md.otherChangedFilesHeading": "### \u0406\u043D\u0448\u0456 \u0437\u043C\u0456\u043D\u0435\u043D\u0456 \u0444\u0430\u0439\u043B\u0438",
  "md.tableHeader": "| \u0424\u0430\u0439\u043B | \u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u044F | \u0417\u043C\u0456\u043D\u0438 |",
  "md.rationale": "\u041E\u0431\u0491\u0440\u0443\u043D\u0442\u0443\u0432\u0430\u043D\u043D\u044F: {text}",
  "md.alternatives": "\u0420\u043E\u0437\u0433\u043B\u044F\u043D\u0443\u0442\u0456 \u0430\u043B\u044C\u0442\u0435\u0440\u043D\u0430\u0442\u0438\u0432\u0438: {text}",
  "md.explainFlow": "\u041F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F \u043F\u043E\u0442\u043E\u043A\u0443",
  "md.step": "\u043A\u0440\u043E\u043A",
  "wb.untitled": "\u041E\u0433\u043B\u044F\u0434 Whiteboard",
  "wb.explainFlow": "\u041F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F \u043F\u043E\u0442\u043E\u043A\u0443",
  "wb.updated": "\u041E\u043D\u043E\u0432\u043B\u0435\u043D\u043E: {time} UTC",
  "wb.toggleTheme": "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0442\u0435\u043C\u0443",
  "wb.filesSummary": "\u0424\u0430\u0439\u043B\u0456\u0432: {files} (\u0437 \u043B\u043E\u0433\u0456\u043A\u043E\u044E: {logic}, +{add}/-{del})",
  "wb.calloutsCount": "\u041F\u0440\u0438\u043C\u0456\u0442\u043E\u043A: {count}",
  "wb.decisionsCount": "\u0420\u0456\u0448\u0435\u043D\u044C: {count}",
  "wb.sessionReviewed": "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u0456\u0432 \u043B\u043E\u0433\u0456\u043A\u0438 \u0437\u0430 \u0441\u0435\u0430\u043D\u0441: {verified}/{total}",
  "wb.unexplainedFilter": "\u0411\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "\u041C\u0430\u0441\u0448\u0442\u0430\u0431 -",
  "wb.fit": "\u0412\u043C\u0456\u0441\u0442\u0438\u0442\u0438 ({percent}%)",
  "wb.zoomIn": "\u041C\u0430\u0441\u0448\u0442\u0430\u0431 +",
  "wb.selectedAnchor": "\u0412\u0438\u0431\u0440\u0430\u043D\u0430 \u043F\u0440\u0438\u0432\u2019\u044F\u0437\u043A\u0430: {anchor}",
  "wb.clear": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438",
  "wb.calloutsTitle": "\u041F\u0440\u0438\u043C\u0456\u0442\u043A\u0438 \u0442\u0430 \u0440\u0438\u0437\u0438\u043A\u0438 ({count})",
  "wb.severity.security": "\u0411\u0415\u0417\u041F\u0415\u041A\u0410",
  "wb.severity.breaking": "\u041D\u0415\u0421\u0423\u041C\u0406\u0421\u041D\u0406 \u0417\u041C\u0406\u041D\u0418",
  "wb.severity.warning": "\u041F\u041E\u041F\u0415\u0420\u0415\u0414\u0416\u0415\u041D\u041D\u042F",
  "wb.severity.info": "\u0406\u041D\u0424\u041E\u0420\u041C\u0410\u0426\u0406\u042F",
  "wb.decisionsTitle": "\u0416\u0443\u0440\u043D\u0430\u043B \u0440\u0456\u0448\u0435\u043D\u044C ({count})",
  "wb.decisionsAll": "\u0423\u0441\u0456 ({count})",
  "wb.autonomyAgentTab": "\u0421\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u043E \u0430\u0433\u0435\u043D\u0442\u043E\u043C",
  "wb.autonomyUserTab": "\u0417\u0430 \u0432\u043A\u0430\u0437\u0456\u0432\u043A\u043E\u044E \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0430",
  "wb.autonomy.agent-autonomous": "\u0441\u0430\u043C\u043E\u0441\u0442\u0456\u0439\u043D\u043E \u0430\u0433\u0435\u043D\u0442\u043E\u043C",
  "wb.autonomy.user-directed": "\u0437\u0430 \u0432\u043A\u0430\u0437\u0456\u0432\u043A\u043E\u044E \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0430",
  "wb.alternatives": "\u0420\u043E\u0437\u0433\u043B\u044F\u043D\u0443\u0442\u0456 \u0430\u043B\u044C\u0442\u0435\u0440\u043D\u0430\u0442\u0438\u0432\u0438:",
  "wb.changedFilesTitle": "\u0417\u043C\u0456\u043D\u0435\u043D\u0456 \u0444\u0430\u0439\u043B\u0438 ({count})",
  "wb.searchPlaceholder": "\u0424\u0456\u043B\u044C\u0442\u0440 \u0437\u0430 \u0444\u0430\u0439\u043B\u043E\u043C \u0430\u0431\u043E \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u043C (/)",
  "wb.lenses": "\u0420\u0430\u043A\u0443\u0440\u0441\u0438:",
  "wb.all": "\u0423\u0441\u0456",
  "wb.filesAll": "\u0423\u0441\u0456 ({count})",
  "wb.filterLogic": "\u041B\u0438\u0448\u0435 \u043B\u043E\u0433\u0456\u043A\u0430",
  "wb.filterTests": "\u0422\u0435\u0441\u0442\u0438",
  "wb.filterDocs": "\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430\u0446\u0456\u044F",
  "wb.noMatch": "\u0416\u043E\u0434\u0435\u043D \u0444\u0430\u0439\u043B \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454 \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u043C\u0443 \u0444\u0456\u043B\u044C\u0442\u0440\u0443.",
  "wb.markReviewed": "\u041F\u043E\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u044F\u043A \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u0438\u0439 \u0443 \u0446\u044C\u043E\u043C\u0443 \u0441\u0435\u0430\u043D\u0441\u0456",
  "wb.unexplainedBadge": "\u0431\u0435\u0437 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F",
  "wb.showSummary": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u043E\u043F\u0438\u0441",
  "wb.showRawDiff": "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0432\u0438\u0445\u0456\u0434\u043D\u0456 \u0437\u043C\u0456\u043D\u0438",
  "wb.importance.high": "\u0412\u0418\u0421\u041E\u041A\u0410",
  "wb.importance.medium": "\u0421\u0415\u0420\u0415\u0414\u041D\u042F",
  "wb.importance.low": "\u041D\u0418\u0417\u042C\u041A\u0410",
  "wb.nodeKind.service": "\u0421\u0415\u0420\u0412\u0406\u0421",
  "wb.nodeKind.component": "\u041A\u041E\u041C\u041F\u041E\u041D\u0415\u041D\u0422",
  "wb.nodeKind.database": "\u0411\u0410\u0417\u0410 \u0414\u0410\u041D\u0418\u0425",
  "wb.nodeKind.actor": "\u0423\u0427\u0410\u0421\u041D\u0418\u041A",
  "wb.nodeKind.function": "\u0424\u0423\u041D\u041A\u0426\u0406\u042F",
  "wb.nodeKind.entity": "\u0421\u0423\u0422\u041D\u0406\u0421\u0422\u042C",
  "wb.changeStatus.added": "\u0414\u041E\u0414\u0410\u041D\u041E",
  "wb.changeStatus.modified": "\u0417\u041C\u0406\u041D\u0415\u041D\u041E",
  "wb.changeStatus.deleted": "\u0412\u0418\u0414\u0410\u041B\u0415\u041D\u041E",
  "wb.changeStatus.unchanged": "\u0411\u0415\u0417 \u0417\u041C\u0406\u041D",
  "serviceClient.noService": "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u0438\u0439 \u0441\u0435\u0440\u0432\u0456\u0441 Whiteboard \u0449\u0435 \u043D\u0435 \u0441\u0445\u0432\u0430\u043B\u0435\u043D\u043E. \u0423\u0432\u0456\u043C\u043A\u043D\u0456\u0442\u044C \u0439\u043E\u0433\u043E \u0432 Settings \u2192 Extensions.",
  "serviceClient.disabled": "\u0420\u043E\u0437\u0448\u0438\u0440\u0435\u043D\u043D\u044F Whiteboard \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "\u0421\u0435\u0440\u0432\u0456\u0441 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0432 \u043D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u0439 JSON ({status}).",
  "serviceClient.httpStatus": "\u0421\u0435\u0440\u0432\u0456\u0441 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0432 \u043A\u043E\u0434 HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "\u0422\u0456\u043B\u043E \u0437\u0430\u043F\u0438\u0442\u0443 \u0437\u0430\u0432\u0435\u043B\u0438\u043A\u0435.",
  "serviceError.DIR_REQUIRED": '\u0412\u0456\u0434\u0441\u0443\u0442\u043D\u0456\u0439 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0438\u0439 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440 \u0437\u0430\u043F\u0438\u0442\u0443 "dir".',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043F\u0440\u043E\u0454\u043A\u0442\u0443 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u0446\u0456\u043B\u043E\u0447\u0438\u0441\u043B\u043E\u0432\u043E\u0433\u043E \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u0430: "{value}".',
  "serviceError.BODY_INVALID_JSON": "\u0422\u0456\u043B\u043E \u0437\u0430\u043F\u0438\u0442\u0443 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u043C JSON.",
  "serviceError.BODY_NOT_OBJECT": "\u0422\u0456\u043B\u043E \u0437\u0430\u043F\u0438\u0442\u0443 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043E\u0431\u2019\u0454\u043A\u0442\u043E\u043C JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '\u0417\u043D\u0430\u0447\u0435\u043D\u043D\u044F "overrides" \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043C\u0430\u0441\u0438\u0432\u043E\u043C.',
  "serviceError.UNAUTHORIZED": "\u041D\u0435 \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u043E\u0432\u0430\u043D\u043E",
  "serviceError.INVALID_SESSION_EVENT": "\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0456 \u0434\u0430\u043D\u0456 \u043F\u043E\u0434\u0456\u0457 \u0441\u0435\u0430\u043D\u0441\u0443.",
  "serviceError.INVALID_DECISION_TRACKING": '\u0417\u043D\u0430\u0447\u0435\u043D\u043D\u044F decisionTracking \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 "on-demand" \u0430\u0431\u043E "live-loop".',
  "serviceError.INVALID_BASE_REF": '\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": '\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": '\u041F\u043E\u043B\u0435 "summary" \u0454 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0438\u043C \u0434\u043B\u044F \u043E\u0433\u043B\u044F\u0434\u0443.',
  "serviceError.INVALID_REVIEW_ID": '\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F reviewId: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": '\u041E\u0433\u043B\u044F\u0434 "{reviewId}" \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E.',
  "serviceError.NO_VALID_OVERRIDES": "\u041D\u0435 \u043D\u0430\u0434\u0430\u043D\u043E \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0435\u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0456\u0432 \u0437\u043C\u0456\u043D.",
  "serviceError.INVALID_EXPORT_FORMAT": '\u0417\u043D\u0430\u0447\u0435\u043D\u043D\u044F format \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 "html" \u0430\u0431\u043E "markdown".',
  "serviceError.NOT_FOUND": "\u041D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "serviceError.INTERNAL_ERROR": "\u0412\u043D\u0443\u0442\u0440\u0456\u0448\u043D\u044F \u043F\u043E\u043C\u0438\u043B\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430",
  "serviceError.INVALID_FILE_PATH": "\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u0439 \u0432\u0456\u0434\u043D\u043E\u0441\u043D\u0438\u0439 \u0448\u043B\u044F\u0445 \u0434\u043E \u0444\u0430\u0439\u043B\u0443.",
  "serviceError.PATH_ESCAPES_PROJECT": "\u0428\u043B\u044F\u0445 \u0432\u0438\u0445\u043E\u0434\u0438\u0442\u044C \u0437\u0430 \u043C\u0435\u0436\u0456 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443 \u043F\u0440\u043E\u0454\u043A\u0442\u0443.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u0421\u0438\u043C\u0432\u043E\u043B\u0456\u0447\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0432\u043A\u0430\u0437\u0443\u0454 \u0437\u0430 \u043C\u0435\u0436\u0456 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443 \u043F\u0440\u043E\u0454\u043A\u0442\u0443.",
  "serviceError.FILE_NOT_FOUND": "\u0424\u0430\u0439\u043B \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E: {path}",
  "serviceError.NOT_REGULAR_FILE": "\u0426\u0456\u043B\u044C\u043E\u0432\u0438\u0439 \u043E\u0431\u2019\u0454\u043A\u0442 \u043D\u0435 \u0454 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0438\u043C \u0444\u0430\u0439\u043B\u043E\u043C: {path}",
  "serviceError.INVALID_TAGS": "\u041D\u0435\u0434\u0456\u0439\u0441\u043D\u0456 \u0442\u0435\u0433\u0438."
};

// src/shared/locales/es.ts
var ES = {
  "common.noProject": "Sin proyecto",
  "common.refresh": "Actualizar",
  "common.close": "Cerrar",
  "common.askAgent": "Preguntar al agente",
  "time.justNow": "ahora mismo",
  "time.minutesAgo": "hace {n} min",
  "time.hoursAgo": "hace {n} h",
  "time.daysAgo": "hace {n} d",
  "status.nudging": "{count} archivo{s} de l\xF3gica con cambios (+{add}/-{del} respecto a {base}) \u2014 este commit a\xFAn no tiene revisi\xF3n",
  "status.fresh": "Revisado \u2022 {head} al d\xEDa",
  "status.changedVsBase": "{total} archivo{s} con cambios respecto a {base} ({logic} de l\xF3gica)",
  "status.ready": "Todo listo para redactar una revisi\xF3n o explicar un flujo",
  "toast.promptDrafted": "La solicitud de revisi\xF3n de Whiteboard est\xE1 lista en el cuadro de chat.",
  "toast.smallModelFailed": "Error de Small Model: {error}",
  "toast.quickDraftSaved": "Se guard\xF3 el borrador r\xE1pido de la revisi\xF3n generado por Small Model.",
  "toast.hunkSummarySaved": "Se guard\xF3 el resumen de Small Model para {filePath}.",
  "toast.contextSent": "Se a\xF1adi\xF3 el contexto al cuadro de chat. Rev\xEDsalo y pulsa Enviar.",
  "toast.verifyNode": "Verificar {label}",
  "toast.decisionTitle": "Decisi\xF3n: {title}",
  "toast.promptInserted": "Se a\xF1adi\xF3 la solicitud de revisi\xF3n de la rama al cuadro de chat.",
  "toast.noChangedFiles": "No hay archivos con cambios entre {base} y {head}.",
  "toast.quickDraftCreatedTruncated": "Borrador r\xE1pido creado ({included}/{total} archivos caben en el l\xEDmite de Small Model).",
  "toast.quickDraftCreated": "Se cre\xF3 el borrador r\xE1pido a partir de {base}...{head}.",
  "toast.liveLoopEnabled": "Se activ\xF3 el seguimiento continuo de decisiones para {project}.",
  "toast.liveLoopCleared": "Se borr\xF3 la instrucci\xF3n de seguimiento continuo para {project} (modo bajo demanda).",
  "toast.instructionsRejected": 'No se pudo aplicar la instrucci\xF3n del espacio de trabajo: el anfitri\xF3n rechaz\xF3 la actualizaci\xF3n de las instrucciones. Autoriza "instructions" en Settings \u2192 Extensions.',
  "toast.instructionsWarning": 'No se pudo aplicar la instrucci\xF3n del espacio de trabajo: {warning}. Autoriza "instructions" en Settings \u2192 Extensions.',
  "toast.summarizeAdded": "Elementos a\xF1adidos al resumen en pseudoc\xF3digo de {filePath}: {count}.",
  "toast.refreshPromptInserted": "Se a\xF1adi\xF3 la solicitud de actualizaci\xF3n de la revisi\xF3n al cuadro de chat.",
  "toast.unexplainedFileTitle": "Archivo sin explicar: {filePath}",
  "toast.explainFlowPromptInserted": "Se a\xF1adi\xF3 la solicitud de recorrido del flujo de datos al cuadro de chat. Pulsa Enviar para ver c\xF3mo se dibuja.",
  "toast.copiedMarkdown": "Se copi\xF3 la revisi\xF3n en Markdown + Mermaid al portapapeles.",
  "toast.copyMarkdownFailed": "No se pudo acceder al portapapeles. Usa Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "Se guard\xF3 {filename} ({sizeKb} KB) en {outputPath}",
  "toast.exportSavedTruncated": "Se guard\xF3 {filename} ({sizeKb} KB) en ...{tail}",
  "settings.postTurn": "Al terminar el turno:",
  "settings.modeOff": "Desactivado",
  "settings.modeNudge": "Recordatorio",
  "settings.modeAutoDraft": "Borrador autom\xE1tico",
  "settings.minLogicFiles": "M\xEDn. de archivos de l\xF3gica:",
  "settings.decisions": "Decisiones:",
  "settings.onDemand": "Bajo demanda",
  "settings.liveLoop": "Seguimiento continuo",
  "settings.decisionTrackingTitle": "Elige si registrar las decisiones solo al usar \xABRevisar en el chat\xBB (bajo demanda) o durante la sesi\xF3n mediante instrucciones del espacio de trabajo (seguimiento continuo)",
  "settings.decisionsHint": "Limitaci\xF3n conocida: el borrador r\xE1pido (Small Model) solo lee git diff y no registra decisiones. Usa \xABRevisar en el chat\xBB o el seguimiento continuo.",
  "settings.done": "Listo",
  "settings.language": "Idioma",
  "settings.localeAuto": "Autom\xE1tico",
  "settings.button": "Ajustes",
  "settings.title": "Configurar la revisi\xF3n autom\xE1tica al terminar el turno y el seguimiento continuo de decisiones",
  "export.title": "Exportar la revisi\xF3n como Markdown o HTML interactivo aut\xF3nomo",
  "export.button": "Exportar",
  "export.saving": "Guardando\u2026",
  "export.copyMarkdown": "Copiar Markdown",
  "export.copyMarkdownDesc": "Para pegar en la descripci\xF3n o en un comentario de una PR o MR",
  "export.saveMarkdown": "Guardar Markdown (.md)",
  "export.saveMarkdownDesc": "Guarda en exports/ de Whiteboard y permite copiar la ruta",
  "export.saveHtml": "Guardar HTML interactivo (.html)",
  "export.saveHtmlDesc": "Guarda el visor aut\xF3nomo en exports/ para adjuntarlo como artefacto a una PR o MR",
  "review.backToReviews": "\u2190 Revisiones",
  "review.switchProjectTitle": "Cambiar el espacio de trabajo del proyecto",
  "review.staleTitle": "HEAD registrado: {recorded} \u2192 actual: {current}. Haz clic para redactar una solicitud de actualizaci\xF3n.",
  "review.staleRefreshCount": "Desactualizada (+{count}) \u2022 Actualizar",
  "review.staleRefresh": "Desactualizada \u2022 Actualizar",
  "review.viewModeTitle": "Alternar entre las vistas de carriles y de grafo",
  "review.viewSwimlane": "Carriles",
  "review.viewGraph": "Grafo",
  "review.densityTitle": "Cambiar el espaciado del diagrama",
  "review.densityCompact": "Compacto",
  "review.densityWide": "Amplio",
  "review.tabCanvas": "Lienzo",
  "review.tabWalkthrough": "Recorrido",
  "review.tabDiff": "Diferencias ({count})",
  "review.tabDecisions": "Decisiones ({count})",
  "review.autonomousCount": "Decisiones aut\xF3nomas del agente: {count}",
  "review.drawerToggleTitleHide": "Ampliar el diagrama a todo el ancho",
  "review.drawerToggleTitleShow": "Mostrar el panel lateral",
  "review.hideDrawer": "Ocultar panel",
  "review.showDrawer": "Mostrar panel",
  "list.openProjectHint": "Abre el espacio de trabajo de un proyecto para ver sus revisiones de Whiteboard.",
  "list.emptyTitle": "Este proyecto a\xFAn no tiene revisiones",
  "list.emptyHint": "Pide al agente que represente los cambios de la rama en una revisi\xF3n visual de Whiteboard.",
  "list.explainChanges": "Explicar cambios en Whiteboard",
  "list.explainPrefix": "Explicar",
  "list.diagrams_one": "{count} diagrama",
  "list.diagrams_many": "{count} diagramas",
  "list.decisions_one": "{count} decisi\xF3n",
  "list.decisions_many": "{count} decisiones",
  "list.explainPlaceholder": "Explicar un flujo de datos\u2026",
  "list.explainButton": "Explicar",
  "tags.viewByProject": "Por proyecto",
  "tags.viewByTags": "Por etiquetas",
  "tags.viewToggleTitle": "Alternar entre la vista por proyecto y la vista por etiquetas",
  "tags.groupBy": "Agrupar por",
  "tags.groupAuto": "Autom\xE1tico",
  "tags.groupHint": 'Autom\xE1tico elige "task" si existe; si no, el tipo con m\xE1s revisiones etiquetadas. Las revisiones sin etiqueta del tipo seleccionado aparecen en Sin asignar.',
  "tags.currentOnly": "Solo {tag} actual",
  "tags.currentTitle": "Mostrar solo las revisiones etiquetadas con la etiqueta predeterminada del directorio actual",
  "tags.currentBadge": "\u25CF Actual",
  "tags.unassigned": "Sin asignar {kind} ({count})",
  "tags.unassignedNote": "Revisiones sin etiqueta {kind}",
  "tags.unassignedAll": "Sin asignar ({count})",
  "tags.unassignedAllNote": "A\xFAn no hay etiquetas. Agrega etiquetas con \uFF0B en una tarjeta y las revisiones se agrupar\xE1n por etiqueta autom\xE1ticamente.",
  "tags.groupStats": "{count} revisiones \xB7 en {projects} proyectos",
  "tags.groupStatsCount": "{count} revisiones",
  "tags.filtering": "Filtrando:",
  "tags.clearFilter": "Quitar filtro",
  "tags.clearAll": "Quitar filtros y b\xFAsqueda",
  "tags.emptyTitle": "No hay revisiones coincidentes",
  "tags.emptySub": "Ninguna revisi\xF3n coincide con el filtro de etiqueta actual, la b\xFAsqueda o el filtro de solo actual. Prueba a quitarlos.",
  "tags.emptyNoTags": "A\xFAn no hay revisiones etiquetadas",
  "tags.emptyNoTagsHint": "Crea una revisi\xF3n con etiquetas o agrega etiquetas desde la vista Por etiquetas despu\xE9s de crearla.",
  "tags.loadFailed": "No se pudieron cargar las revisiones: {error}",
  "tags.searchPlaceholder": "Buscar t\xEDtulos\u2026",
  "tags.addPlaceholder": "kind:value, pulsa Enter para agregar",
  "tags.addButton": "Agregar",
  "tags.addHint": "Tipo en min\xFAsculas + dos puntos + valor, p. ej. pr:12, repo:demo",
  "tags.invalidFormat": "Formato no v\xE1lido: se esperaba kind:value.",
  "tags.duplicate": "La etiqueta ya existe.",
  "tags.limit": "Una revisi\xF3n puede tener como m\xE1ximo {max} etiquetas.",
  "tags.saved": "Guardado",
  "tags.saveFailed": "No se pudieron guardar las etiquetas: {error}",
  "tags.removeTitle": "Quitar etiqueta {tag}",
  "tags.noTagsOnReview": "Sin etiquetas",
  "tags.reviewsPane": "Revisiones",
  "tags.collapseList": "Contraer lista",
  "tags.expandList": "Expandir lista",
  "tags.collapseGroup": "Contraer grupo",
  "tags.expandGroup": "Expandir grupo",
  "tags.loading": "Cargando revisiones\u2026",
  "tags.projectPill": "Proyecto:",
  "explain.placeholder": "\xBFQu\xE9 flujo de datos debe dibujar el agente? (p. ej., \xABflujo de traspaso de centros de coste\xBB)",
  "explain.draftPrompt": "Redactar solicitud",
  "explain.cancel": "Cancelar",
  "explain.explainFlow": "Explicar flujo",
  "explain.quickDraftTitle": "Generar un borrador de revisi\xF3n a partir de git diff con Small Model de OpenChamber (limitaci\xF3n conocida: solo lee git diff y no registra las decisiones del chat)",
  "explain.drafting": "Redactando\u2026",
  "explain.quickDraft": "Borrador r\xE1pido",
  "explain.reviewInChat": "Revisar en el chat",
  "explain.muteTitle": "Ocultar el resaltado del recordatorio para este commit",
  "explain.mute": "Silenciar",
  "canvas.noDiagrams": "Esta revisi\xF3n a\xFAn no tiene diagramas.",
  "canvas.noDiagramsTitle": "A\xFAn no hay diagramas de Whiteboard",
  "canvas.noDiagramsTitleFor": "A\xFAn no hay diagramas de Whiteboard para {project}",
  "canvas.emptyHint": "Pide al agente de OpenCode que explique c\xF3mo funciona un flujo de datos en cualquier rama o que revise los cambios de la rama con diagramas vinculados al c\xF3digo.",
  "canvas.openWorkspaceHint": "Abre el espacio de trabajo de un proyecto en OpenChamber para ver sus revisiones de Whiteboard.",
  "canvas.explainPlaceholder": "Explicar el flujo de datos de\u2026 (p. ej., \xABdi\xE1logo de traspaso\xBB)",
  "canvas.explainDataFlow": "Explicar flujo de datos",
  "canvas.quickDraftTitle": "Generar un borrador de revisi\xF3n directamente con Small Model de OpenChamber (limitaci\xF3n conocida: solo lee git diff y no registra las decisiones del chat)",
  "canvas.draftingReview": "Redactando la revisi\xF3n\u2026",
  "canvas.quickDraftSmallModel": "Borrador r\xE1pido (Small Model)",
  "canvas.reviewBranchDiffChat": "Revisar cambios de la rama (chat)",
  "canvas.resizeTitle": "Arrastra para ajustar el tama\xF1o del lienzo y del panel",
  "canvas.layoutFailed": "No se pudo distribuir el diagrama: {message}",
  "canvas.prev": "Anterior",
  "canvas.next": "Siguiente",
  "canvas.start": "Iniciar",
  "canvas.reset": "Restablecer",
  "canvas.walkthroughSteps": "Recorrido ({count} pasos)",
  "canvas.stepProgress": "Paso {index}/{total}",
  "canvas.stepProgressLabel": "Paso {index}/{total}: {label}",
  "canvas.stepLabel": "Paso {n}",
  "canvas.askAgent": "Preguntar al agente",
  "canvas.askAgentTitle": "Preguntar al agente de OpenCode sobre este nodo",
  "canvas.sequenceNoParticipants": "Este diagrama de secuencia a\xFAn no tiene participantes.",
  "canvas.sequenceNoMessages": "A\xFAn no se han registrado mensajes de secuencia en este diagrama.",
  "nodeKind.service": "Servicio",
  "nodeKind.component": "Componente",
  "nodeKind.database": "Base de datos",
  "nodeKind.actor": "Actor",
  "nodeKind.function": "Funci\xF3n",
  "nodeKind.entity": "Entidad",
  "changeStatus.added": "a\xF1adido",
  "changeStatus.modified": "modificado",
  "changeStatus.deleted": "eliminado",
  "changeStatus.unchanged": "sin cambios",
  "severity.security": "SEGURIDAD",
  "severity.breaking": "CAMBIO INCOMPATIBLE",
  "severity.warning": "ADVERTENCIA",
  "severity.info": "NOTA",
  "category.logic": "l\xF3gica",
  "category.test": "pruebas",
  "category.docs": "documentaci\xF3n",
  "category.config": "configuraci\xF3n",
  "category.generated": "generado",
  "importance.high": "alta",
  "importance.medium": "media",
  "importance.low": "baja",
  "autonomy.agent-autonomous": "por iniciativa del agente",
  "autonomy.user-directed": "por indicaci\xF3n del usuario",
  "diff.verifiedCount": "Archivos de l\xF3gica verificados: {verified}/{total}",
  "diff.foldedNonLogic": "Archivos sin l\xF3gica plegados: {count}",
  "diff.unexplainedCount": "{count} sin explicar",
  "diff.verifyLogic": "Verificar l\xF3gica",
  "diff.reset": "Restablecer",
  "diff.lensesLabel": "PERSPECTIVAS",
  "diff.lensAll": "Todas ({count})",
  "diff.filterAll": "Todos",
  "diff.filterLogic": "Solo l\xF3gica",
  "diff.filterUnexplained": "Sin explicar",
  "diff.filterTests": "Pruebas",
  "diff.filterDocs": "Documentaci\xF3n",
  "diff.filterOther": "Otros",
  "diff.searchPlaceholder": "Filtrar por archivo o s\xEDmbolo (/)",
  "diff.loading": "Cargando git diff...",
  "diff.emptyNoChanges": "No hay archivos con cambios en esta comparaci\xF3n de ramas.",
  "diff.emptyNoMatch": "Ning\xFAn archivo con cambios coincide con el filtro seleccionado.",
  "diff.verifiedTitleOn": "Marcado como verificado (haz clic para desmarcarlo)",
  "diff.verifiedTitleOff": "Marcar el archivo como verificado",
  "diff.highlightTitle": "Resaltar los nodos y las aristas del diagrama que hacen referencia a este archivo",
  "diff.canvas": "Lienzo",
  "diff.unexplainedTitle": "El archivo de l\xF3gica modificado no est\xE1 vinculado a ning\xFAn diagrama, decisi\xF3n ni resumen en pseudoc\xF3digo",
  "diff.unexplainedBadge": "sin explicar",
  "diff.overrides_one": "{count} resumen",
  "diff.overrides_many": "{count} res\xFAmenes",
  "diff.notReferenced": "Ning\xFAn nodo, arista o decisi\xF3n hace referencia a este archivo.",
  "diff.symbolTitle": "{kind} {symbol} (l\xEDneas {start}-{end}, {source})",
  "diff.pseudocodeSummary": "RESUMEN EN PSEUDOC\xD3DIGO",
  "diff.resummarizeTitle": "Volver a generar el resumen en pseudoc\xF3digo con Small Model de OpenChamber",
  "diff.summarizing": "Resumiendo\u2026",
  "diff.resummarize": "Volver a resumir",
  "diff.hideRawDiff": "Ocultar diferencias originales",
  "diff.showRawDiff": "Ver diferencias originales",
  "diff.noPseudocode": "A\xFAn no hay resumen en pseudoc\xF3digo.",
  "diff.summarizeTitle": "Resumir las funciones o los bloques modificados con Small Model de OpenChamber",
  "diff.summarizeSmallModel": "Resumir (Small Model)",
  "diff.binaryOrEmpty": "Diferencias binarias o vac\xEDas ({status})",
  "decisions.all": "Todas",
  "decisions.agentAutonomous": "Por iniciativa del agente",
  "decisions.userDirected": "Por indicaci\xF3n del usuario",
  "decisions.emptyHint": "A\xFAn no se han registrado decisiones en esta revisi\xF3n. Limitaci\xF3n conocida: el borrador r\xE1pido (Small Model) solo lee git diff y no registra decisiones. Usa \xABRevisar en el chat\xBB en la sesi\xF3n de programaci\xF3n o activa Settings \u2192 Decisions: Live Loop para que el agente registre mediante whiteboard_add_decision qu\xE9 decisiones tom\xF3 por iniciativa propia y cu\xE1les por indicaci\xF3n del usuario.",
  "decisions.emptyFilter": "Ninguna decisi\xF3n coincide con este filtro.",
  "decisions.alternatives": "Alternativas consideradas:",
  "decisions.askAgent": "Preguntar al agente sobre esto",
  "flow.overview": "VISTA GENERAL",
  "flow.steps": "PASOS DEL FLUJO ({count})",
  "flow.anchoredComponents": "COMPONENTES VINCULADOS AL C\xD3DIGO ({count})",
  "snippet.anchoredCode": "C\xF3digo vinculado",
  "snippet.viewInDiff": "Ver en las diferencias",
  "snippet.close": "Cerrar",
  "snippet.loading": "Cargando fragmento del archivo...",
  "callouts.title": "Anotaciones y riesgos ({n})",
  "md.title": "# Revisi\xF3n de Whiteboard: {summary}",
  "md.scope": "- **Alcance:** {scope}{shaNote}",
  "md.reviewId": "- **ID de revisi\xF3n:** `{id}`",
  "md.updated": "- **\xDAltima actualizaci\xF3n:** {updatedAt}",
  "md.parentReview": "- **Revisi\xF3n superior de la pila:** `{parentId}`",
  "md.calloutsHeading": "## Anotaciones y riesgos",
  "md.diagramsHeading": "## Diagramas",
  "md.decisionsHeading": "## Decisiones",
  "md.changedFilesHeading": "## Archivos con cambios",
  "md.otherChangedFilesHeading": "### Otros archivos con cambios",
  "md.tableHeader": "| Archivo | Categor\xEDa | Diferencias |",
  "md.rationale": "Justificaci\xF3n: {text}",
  "md.alternatives": "Alternativas consideradas: {text}",
  "md.explainFlow": "Explicar flujo",
  "md.step": "paso",
  "wb.untitled": "Revisi\xF3n de Whiteboard",
  "wb.explainFlow": "Explicar flujo",
  "wb.updated": "\xDAltima actualizaci\xF3n: {time} UTC",
  "wb.toggleTheme": "Cambiar tema",
  "wb.filesSummary": "Archivos: {files} ({logic} de l\xF3gica, +{add}/-{del})",
  "wb.calloutsCount": "Anotaciones: {count}",
  "wb.decisionsCount": "Decisiones: {count}",
  "wb.sessionReviewed": "Archivos de l\xF3gica revisados en la sesi\xF3n: {verified}/{total}",
  "wb.unexplainedFilter": "Sin explicar ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Alejar -",
  "wb.fit": "Ajustar ({percent}%)",
  "wb.zoomIn": "Acercar +",
  "wb.selectedAnchor": "Anclaje seleccionado: {anchor}",
  "wb.clear": "Limpiar",
  "wb.calloutsTitle": "Anotaciones y riesgos ({count})",
  "wb.severity.security": "SEGURIDAD",
  "wb.severity.breaking": "CAMBIO INCOMPATIBLE",
  "wb.severity.warning": "ADVERTENCIA",
  "wb.severity.info": "INFORMACI\xD3N",
  "wb.decisionsTitle": "Registro de decisiones ({count})",
  "wb.decisionsAll": "Todas ({count})",
  "wb.autonomyAgentTab": "Por iniciativa del agente",
  "wb.autonomyUserTab": "Por indicaci\xF3n del usuario",
  "wb.autonomy.agent-autonomous": "por iniciativa del agente",
  "wb.autonomy.user-directed": "por indicaci\xF3n del usuario",
  "wb.alternatives": "Alternativas consideradas:",
  "wb.changedFilesTitle": "Archivos con cambios ({count})",
  "wb.searchPlaceholder": "Filtrar por archivo o s\xEDmbolo (/)",
  "wb.lenses": "Perspectivas:",
  "wb.all": "Todas",
  "wb.filesAll": "Todos ({count})",
  "wb.filterLogic": "Solo l\xF3gica",
  "wb.filterTests": "Pruebas",
  "wb.filterDocs": "Documentaci\xF3n",
  "wb.noMatch": "Ning\xFAn archivo coincide con el filtro actual.",
  "wb.markReviewed": "Marcar como revisado en esta sesi\xF3n",
  "wb.unexplainedBadge": "sin explicar",
  "wb.showSummary": "Ver resumen",
  "wb.showRawDiff": "Ver diferencias originales",
  "wb.importance.high": "ALTA",
  "wb.importance.medium": "MEDIA",
  "wb.importance.low": "BAJA",
  "wb.nodeKind.service": "SERVICIO",
  "wb.nodeKind.component": "COMPONENTE",
  "wb.nodeKind.database": "BASE DE DATOS",
  "wb.nodeKind.actor": "ACTOR",
  "wb.nodeKind.function": "FUNCI\xD3N",
  "wb.nodeKind.entity": "ENTIDAD",
  "wb.changeStatus.added": "A\xD1ADIDO",
  "wb.changeStatus.modified": "MODIFICADO",
  "wb.changeStatus.deleted": "ELIMINADO",
  "wb.changeStatus.unchanged": "SIN CAMBIOS",
  "serviceClient.noService": "El servicio local de Whiteboard a\xFAn no est\xE1 autorizado. Act\xEDvalo en Settings \u2192 Extensions.",
  "serviceClient.disabled": "La extensi\xF3n Whiteboard est\xE1 desactivada en Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "El servicio devolvi\xF3 JSON no v\xE1lido ({status}).",
  "serviceClient.httpStatus": "El servicio devolvi\xF3 HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "El cuerpo de la solicitud es demasiado grande.",
  "serviceError.DIR_REQUIRED": 'Falta el par\xE1metro de consulta obligatorio "dir".',
  "serviceError.PROJECT_DIR_NOT_FOUND": "No se encontr\xF3 el directorio del proyecto: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'El par\xE1metro "{value}" no es un entero v\xE1lido.',
  "serviceError.BODY_INVALID_JSON": "El cuerpo de la solicitud debe contener JSON v\xE1lido.",
  "serviceError.BODY_NOT_OBJECT": "El cuerpo de la solicitud debe ser un objeto JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" debe ser un arreglo.',
  "serviceError.UNAUTHORIZED": "No autorizado",
  "serviceError.INVALID_SESSION_EVENT": "Los datos del evento de sesi\xF3n no son v\xE1lidos.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking debe ser "on-demand" o "live-loop".',
  "serviceError.INVALID_BASE_REF": 'El valor "{ref}" de baseRef no es v\xE1lido.',
  "serviceError.INVALID_HEAD_REF": 'El valor "{ref}" de headRef no es v\xE1lido.',
  "serviceError.SUMMARY_REQUIRED": 'El campo "summary" de la revisi\xF3n es obligatorio.',
  "serviceError.INVALID_REVIEW_ID": 'El valor "{reviewId}" de reviewId no es v\xE1lido.',
  "serviceError.REVIEW_NOT_FOUND": 'No se encontr\xF3 la revisi\xF3n "{reviewId}".',
  "serviceError.NO_VALID_OVERRIDES": "No se proporcionaron sustituciones v\xE1lidas para los bloques de diferencias.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format debe ser "html" o "markdown".',
  "serviceError.NOT_FOUND": "No encontrado",
  "serviceError.INTERNAL_ERROR": "Error interno del servidor",
  "serviceError.INVALID_FILE_PATH": "La ruta relativa del archivo no es v\xE1lida.",
  "serviceError.PATH_ESCAPES_PROJECT": "La ruta apunta fuera del directorio del proyecto.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "El destino del enlace simb\xF3lico est\xE1 fuera del directorio del proyecto.",
  "serviceError.FILE_NOT_FOUND": "No se encontr\xF3 el archivo: {path}",
  "serviceError.NOT_REGULAR_FILE": "El destino no es un archivo normal: {path}",
  "serviceError.INVALID_TAGS": "Etiquetas no v\xE1lidas."
};

// src/shared/locales/pt-BR.ts
var PT_BR = {
  "common.noProject": "Nenhum projeto",
  "common.refresh": "Atualizar",
  "common.close": "Fechar",
  "common.askAgent": "Perguntar ao agente",
  "time.justNow": "agora mesmo",
  "time.minutesAgo": "h\xE1 {n} min",
  "time.hoursAgo": "h\xE1 {n} h",
  "time.daysAgo": "h\xE1 {n} d",
  "status.nudging": "Altera\xE7\xF5es em {count} arquivo{s} de l\xF3gica (+{add}/-{del} em rela\xE7\xE3o a {base}) \u2014 este commit ainda n\xE3o tem revis\xE3o",
  "status.fresh": "Revisado \u2022 {head} em dia",
  "status.changedVsBase": "Altera\xE7\xF5es em {total} arquivo{s} em rela\xE7\xE3o a {base} ({logic} de l\xF3gica)",
  "status.ready": "Tudo pronto para criar um rascunho de revis\xE3o ou explicar um fluxo",
  "toast.promptDrafted": "O rascunho do prompt de revis\xE3o do Whiteboard est\xE1 na caixa de mensagem do chat.",
  "toast.smallModelFailed": "Falha no Small Model: {error}",
  "toast.quickDraftSaved": "Rascunho r\xE1pido da revis\xE3o salvo com o Small Model.",
  "toast.hunkSummarySaved": "Resumo do Small Model salvo para {filePath}.",
  "toast.contextSent": "Contexto inserido na caixa de mensagem do chat \u2014 revise e clique em Enviar.",
  "toast.verifyNode": "Verificar {label}",
  "toast.decisionTitle": "Decis\xE3o: {title}",
  "toast.promptInserted": "Prompt de revis\xE3o da branch inserido na caixa de mensagem do chat.",
  "toast.noChangedFiles": "Nenhum arquivo alterado entre {base} e {head}.",
  "toast.quickDraftCreatedTruncated": "Rascunho r\xE1pido criado ({included}/{total} arquivos dentro do limite do Small Model).",
  "toast.quickDraftCreated": "Rascunho r\xE1pido criado a partir de {base}...{head}.",
  "toast.liveLoopEnabled": "Registro cont\xEDnuo de decis\xF5es ativado para {project}.",
  "toast.liveLoopCleared": "Instru\xE7\xE3o de registro cont\xEDnuo removida de {project} (modo sob demanda).",
  "toast.instructionsRejected": 'N\xE3o foi poss\xEDvel aplicar a instru\xE7\xE3o: o aplicativo rejeitou a atualiza\xE7\xE3o das instru\xE7\xF5es do espa\xE7o de trabalho. Autorize "instructions" em Settings \u2192 Extensions.',
  "toast.instructionsWarning": 'N\xE3o foi poss\xEDvel aplicar a instru\xE7\xE3o do espa\xE7o de trabalho: {warning}. Autorize "instructions" em Settings \u2192 Extensions.',
  "toast.summarizeAdded": "Itens de resumo em pseudoc\xF3digo adicionados a {filePath}: {count}.",
  "toast.refreshPromptInserted": "Prompt de atualiza\xE7\xE3o da revis\xE3o inserido na caixa de mensagem do chat.",
  "toast.unexplainedFileTitle": "Arquivo sem explica\xE7\xE3o: {filePath}",
  "toast.explainFlowPromptInserted": "O prompt do passo a passo do fluxo de dados est\xE1 na caixa de mensagem do chat \u2014 clique em Enviar para acompanhar o desenho.",
  "toast.copiedMarkdown": "Revis\xE3o em Markdown + Mermaid copiada para a \xE1rea de transfer\xEAncia.",
  "toast.copyMarkdownFailed": "N\xE3o foi poss\xEDvel acessar a \xE1rea de transfer\xEAncia \u2014 use Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "{filename} ({sizeKb} KB) salvo em {outputPath}",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) salvo em ...{tail}",
  "settings.postTurn": "Ap\xF3s cada turno:",
  "settings.modeOff": "Desativado",
  "settings.modeNudge": "Lembrete",
  "settings.modeAutoDraft": "Rascunho autom\xE1tico",
  "settings.minLogicFiles": "M\xEDn. de arquivos de l\xF3gica:",
  "settings.decisions": "Decis\xF5es:",
  "settings.onDemand": "Sob demanda",
  "settings.liveLoop": "Registro cont\xEDnuo",
  "settings.decisionTrackingTitle": "Escolha se as decis\xF5es ser\xE3o registradas apenas ao usar Revisar no chat (sob demanda) ou durante a sess\xE3o por meio de instru\xE7\xF5es do espa\xE7o de trabalho (registro cont\xEDnuo)",
  "settings.decisionsHint": "Limita\xE7\xE3o conhecida: o rascunho r\xE1pido (Small Model) l\xEA apenas o git diff e n\xE3o registra decis\xF5es \u2014 use Revisar no chat ou ative o registro cont\xEDnuo.",
  "settings.done": "Concluir",
  "settings.language": "Idioma",
  "settings.localeAuto": "Autom\xE1tico",
  "settings.button": "Configura\xE7\xF5es",
  "settings.title": "Configurar a revis\xE3o autom\xE1tica ap\xF3s cada turno e o registro cont\xEDnuo de decis\xF5es",
  "export.title": "Exportar a revis\xE3o em Markdown ou HTML interativo independente",
  "export.button": "Exportar",
  "export.saving": "Salvando\u2026",
  "export.copyMarkdown": "Copiar Markdown",
  "export.copyMarkdownDesc": "Cole na descri\xE7\xE3o ou em um coment\xE1rio de PR / MR",
  "export.saveMarkdown": "Salvar Markdown (.md)",
  "export.saveMarkdownDesc": "Salva em exports/ do Whiteboard e permite copiar o caminho",
  "export.saveHtml": "Salvar HTML interativo (.html)",
  "export.saveHtmlDesc": "Salva o visualizador independente em exports/ para uso como artefato de PR / MR",
  "review.backToReviews": "\u2190 Revis\xF5es",
  "review.switchProjectTitle": "Alternar espa\xE7o de trabalho do projeto",
  "review.staleTitle": "HEAD registrado: {recorded} \u2192 atual: {current}. Clique para preparar um prompt de atualiza\xE7\xE3o.",
  "review.staleRefreshCount": "Desatualizada (+{count}) \u2022 Atualizar",
  "review.staleRefresh": "Desatualizada \u2022 Atualizar",
  "review.viewModeTitle": "Alternar entre as visualiza\xE7\xF5es em raias e em grafo",
  "review.viewSwimlane": "Raias",
  "review.viewGraph": "Grafo",
  "review.densityTitle": "Alterar o espa\xE7amento do diagrama",
  "review.densityCompact": "Compacto",
  "review.densityWide": "Amplo",
  "review.tabCanvas": "\xC1rea de desenho",
  "review.tabWalkthrough": "Passo a passo",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "Decis\xF5es ({count})",
  "review.autonomousCount": "Decis\xF5es aut\xF4nomas do agente: {count}",
  "review.drawerToggleTitleHide": "Expandir o diagrama para ocupar toda a largura",
  "review.drawerToggleTitleShow": "Mostrar painel lateral",
  "review.hideDrawer": "Ocultar painel",
  "review.showDrawer": "Mostrar painel",
  "list.openProjectHint": "Abra o espa\xE7o de trabalho de um projeto para ver as revis\xF5es do Whiteboard.",
  "list.emptyTitle": "Este projeto ainda n\xE3o tem revis\xF5es",
  "list.emptyHint": "Pe\xE7a ao agente para mapear as altera\xE7\xF5es da branch em uma revis\xE3o visual no Whiteboard.",
  "list.explainChanges": "Explicar altera\xE7\xF5es no Whiteboard",
  "list.explainPrefix": "Explicar",
  "list.diagrams_one": "{count} diagrama",
  "list.diagrams_many": "{count} diagramas",
  "list.decisions_one": "{count} decis\xE3o",
  "list.decisions_many": "{count} decis\xF5es",
  "list.explainPlaceholder": "Explicar um fluxo de dados\u2026",
  "list.explainButton": "Explicar",
  "tags.viewByProject": "Por projeto",
  "tags.viewByTags": "Por tags",
  "tags.viewToggleTitle": "Alternar entre a visualiza\xE7\xE3o por projeto e a visualiza\xE7\xE3o por tags",
  "tags.groupBy": "Agrupar por",
  "tags.groupAuto": "Autom\xE1tico",
  "tags.groupHint": 'Autom\xE1tico escolhe "task" quando presente; caso contr\xE1rio, o tipo com mais revis\xF5es marcadas com tags. Revis\xF5es sem tag do tipo selecionado aparecem em N\xE3o atribu\xEDdo.',
  "tags.currentOnly": "Somente {tag} atual",
  "tags.currentTitle": "Mostrar somente revis\xF5es marcadas com a tag padr\xE3o do diret\xF3rio atual",
  "tags.currentBadge": "\u25CF Atual",
  "tags.unassigned": "N\xE3o atribu\xEDdo {kind} ({count})",
  "tags.unassignedNote": "Revis\xF5es sem tag {kind}",
  "tags.unassignedAll": "N\xE3o atribu\xEDdo ({count})",
  "tags.unassignedAllNote": "Ainda n\xE3o h\xE1 tags. Adicione tags com \uFF0B em um cart\xE3o e as revis\xF5es ser\xE3o agrupadas por tag automaticamente.",
  "tags.groupStats": "{count} revis\xF5es \xB7 em {projects} projetos",
  "tags.groupStatsCount": "{count} revis\xF5es",
  "tags.filtering": "Filtrando:",
  "tags.clearFilter": "Limpar filtro",
  "tags.clearAll": "Limpar filtros e busca",
  "tags.emptyTitle": "Nenhuma revis\xE3o correspondente",
  "tags.emptySub": "Nenhuma revis\xE3o corresponde ao filtro de tag atual, \xE0 busca ou ao filtro somente atual. Tente limp\xE1-los.",
  "tags.emptyNoTags": "Ainda n\xE3o h\xE1 revis\xF5es com tags",
  "tags.emptyNoTagsHint": "Crie uma revis\xE3o com tags ou adicione tags pela visualiza\xE7\xE3o Por tags depois de cri\xE1-la.",
  "tags.loadFailed": "Falha ao carregar revis\xF5es: {error}",
  "tags.searchPlaceholder": "Buscar t\xEDtulos\u2026",
  "tags.addPlaceholder": "kind:value, pressione Enter para adicionar",
  "tags.addButton": "Adicionar",
  "tags.addHint": "Tipo em min\xFAsculas + dois-pontos + valor, ex.: pr:12, repo:demo",
  "tags.invalidFormat": "Formato inv\xE1lido: esperado kind:value.",
  "tags.duplicate": "A tag j\xE1 existe.",
  "tags.limit": "Uma revis\xE3o pode ter no m\xE1ximo {max} tags.",
  "tags.saved": "Salvo",
  "tags.saveFailed": "Falha ao salvar tags: {error}",
  "tags.removeTitle": "Remover tag {tag}",
  "tags.noTagsOnReview": "Sem tags",
  "tags.reviewsPane": "Revis\xF5es",
  "tags.collapseList": "Recolher lista",
  "tags.expandList": "Expandir lista",
  "tags.collapseGroup": "Recolher grupo",
  "tags.expandGroup": "Expandir grupo",
  "tags.loading": "Carregando revis\xF5es\u2026",
  "tags.projectPill": "Projeto:",
  "explain.placeholder": 'Qual fluxo de dados o agente deve desenhar? (Ex.: "transfer\xEAncia entre centros de custo")',
  "explain.draftPrompt": "Preparar prompt",
  "explain.cancel": "Cancelar",
  "explain.explainFlow": "Explicar fluxo",
  "explain.quickDraftTitle": "Gerar um rascunho de revis\xE3o a partir do git diff com o Small Model do OpenChamber (limita\xE7\xE3o conhecida: l\xEA apenas o git diff e n\xE3o registra decis\xF5es do chat)",
  "explain.drafting": "Criando rascunho\u2026",
  "explain.quickDraft": "Rascunho r\xE1pido",
  "explain.reviewInChat": "Revisar no chat",
  "explain.muteTitle": "Ocultar o destaque do lembrete para este commit",
  "explain.mute": "Silenciar",
  "canvas.noDiagrams": "Esta revis\xE3o ainda n\xE3o tem diagramas.",
  "canvas.noDiagramsTitle": "Ainda n\xE3o h\xE1 diagramas no Whiteboard",
  "canvas.noDiagramsTitleFor": "Ainda n\xE3o h\xE1 diagramas no Whiteboard para {project}",
  "canvas.emptyHint": "Pe\xE7a ao agente do OpenCode para explicar um fluxo de dados em qualquer branch ou revisar as altera\xE7\xF5es da branch com diagramas vinculados ao c\xF3digo.",
  "canvas.openWorkspaceHint": "Abra o espa\xE7o de trabalho de um projeto no OpenChamber para ver as revis\xF5es do Whiteboard.",
  "canvas.explainPlaceholder": 'Explicar o fluxo de dados de\u2026 (ex.: "janela de transfer\xEAncia")',
  "canvas.explainDataFlow": "Explicar fluxo de dados",
  "canvas.quickDraftTitle": "Gerar um rascunho de revis\xE3o diretamente com o Small Model do OpenChamber (limita\xE7\xE3o conhecida: l\xEA apenas o git diff e n\xE3o registra decis\xF5es do chat)",
  "canvas.draftingReview": "Criando rascunho de revis\xE3o\u2026",
  "canvas.quickDraftSmallModel": "Rascunho r\xE1pido (Small Model)",
  "canvas.reviewBranchDiffChat": "Revisar diff da branch (chat)",
  "canvas.resizeTitle": "Arraste para redimensionar a \xE1rea de desenho e o painel lateral",
  "canvas.layoutFailed": "Falha ao organizar o diagrama: {message}",
  "canvas.prev": "Anterior",
  "canvas.next": "Pr\xF3ximo",
  "canvas.start": "Iniciar",
  "canvas.reset": "Reiniciar",
  "canvas.walkthroughSteps": "Passo a passo ({count} etapas)",
  "canvas.stepProgress": "Etapa {index}/{total}",
  "canvas.stepProgressLabel": "Etapa {index}/{total}: {label}",
  "canvas.stepLabel": "Etapa {n}",
  "canvas.askAgent": "Perguntar ao agente",
  "canvas.askAgentTitle": "Perguntar ao agente do OpenCode sobre este n\xF3",
  "canvas.sequenceNoParticipants": "Este diagrama de sequ\xEAncia ainda n\xE3o tem participantes.",
  "canvas.sequenceNoMessages": "Ainda n\xE3o h\xE1 mensagens de sequ\xEAncia registradas neste diagrama.",
  "nodeKind.service": "Servi\xE7o",
  "nodeKind.component": "Componente",
  "nodeKind.database": "Banco de dados",
  "nodeKind.actor": "Ator",
  "nodeKind.function": "Fun\xE7\xE3o",
  "nodeKind.entity": "Entidade",
  "changeStatus.added": "adicionado",
  "changeStatus.modified": "modificado",
  "changeStatus.deleted": "exclu\xEDdo",
  "changeStatus.unchanged": "sem altera\xE7\xF5es",
  "severity.security": "SEGURAN\xC7A",
  "severity.breaking": "INCOMPATIBILIDADE",
  "severity.warning": "AVISO",
  "severity.info": "NOTA",
  "category.logic": "l\xF3gica",
  "category.test": "teste",
  "category.docs": "documenta\xE7\xE3o",
  "category.config": "configura\xE7\xE3o",
  "category.generated": "gerado",
  "importance.high": "alta",
  "importance.medium": "m\xE9dia",
  "importance.low": "baixa",
  "autonomy.agent-autonomous": "aut\xF4noma do agente",
  "autonomy.user-directed": "orientada pelo usu\xE1rio",
  "diff.verifiedCount": "Arquivos de l\xF3gica verificados: {verified}/{total}",
  "diff.foldedNonLogic": "Arquivos sem l\xF3gica recolhidos: {count}",
  "diff.unexplainedCount": "{count} sem explica\xE7\xE3o",
  "diff.verifyLogic": "Verificar l\xF3gica",
  "diff.reset": "Redefinir",
  "diff.lensesLabel": "PERSPECTIVAS",
  "diff.lensAll": "Todas ({count})",
  "diff.filterAll": "Todos",
  "diff.filterLogic": "S\xF3 l\xF3gica",
  "diff.filterUnexplained": "Sem explica\xE7\xE3o",
  "diff.filterTests": "Testes",
  "diff.filterDocs": "Documenta\xE7\xE3o",
  "diff.filterOther": "Outros",
  "diff.searchPlaceholder": "Filtrar por arquivo ou s\xEDmbolo (/)",
  "diff.loading": "Carregando git diff...",
  "diff.emptyNoChanges": "Nenhum arquivo alterado nesta compara\xE7\xE3o de branches.",
  "diff.emptyNoMatch": "Nenhum arquivo alterado corresponde ao filtro selecionado.",
  "diff.verifiedTitleOn": "Marcado como verificado (clique para desmarcar)",
  "diff.verifiedTitleOff": "Marcar arquivo como verificado",
  "diff.highlightTitle": "Destacar os n\xF3s e as arestas do diagrama que fazem refer\xEAncia a este arquivo",
  "diff.canvas": "\xC1rea de desenho",
  "diff.unexplainedTitle": "O arquivo de l\xF3gica foi modificado, mas n\xE3o h\xE1 refer\xEAncia a ele nos diagramas, nas decis\xF5es nem nos resumos em pseudoc\xF3digo",
  "diff.unexplainedBadge": "sem explica\xE7\xE3o",
  "diff.overrides_one": "{count} resumo",
  "diff.overrides_many": "{count} resumos",
  "diff.notReferenced": "Nenhum n\xF3, aresta ou decis\xE3o faz refer\xEAncia a este arquivo.",
  "diff.symbolTitle": "{kind} {symbol} (linhas {start}-{end}, {source})",
  "diff.pseudocodeSummary": "RESUMO EM PSEUDOC\xD3DIGO",
  "diff.resummarizeTitle": "Gerar novamente o resumo em pseudoc\xF3digo com o Small Model do OpenChamber",
  "diff.summarizing": "Resumindo\u2026",
  "diff.resummarize": "Refazer resumo",
  "diff.hideRawDiff": "Ocultar diff bruto",
  "diff.showRawDiff": "Mostrar diff bruto",
  "diff.noPseudocode": "Ainda n\xE3o h\xE1 resumo em pseudoc\xF3digo.",
  "diff.summarizeTitle": "Resumir fun\xE7\xF5es e trechos alterados com o Small Model do OpenChamber",
  "diff.summarizeSmallModel": "Resumir (Small Model)",
  "diff.binaryOrEmpty": "Diff bin\xE1rio ou vazio ({status})",
  "decisions.all": "Todas",
  "decisions.agentAutonomous": "Aut\xF4nomas do agente",
  "decisions.userDirected": "Orientadas pelo usu\xE1rio",
  "decisions.emptyHint": 'Ainda n\xE3o h\xE1 decis\xF5es registradas nesta revis\xE3o. Limita\xE7\xE3o conhecida: o rascunho r\xE1pido (Small Model) l\xEA apenas o git diff e n\xE3o registra decis\xF5es. Use "Revisar no chat" na sess\xE3o de programa\xE7\xE3o ou ative Settings \u2192 Decisions: Live Loop para que o agente registre tanto as decis\xF5es aut\xF4nomas quanto as orientadas pelo usu\xE1rio por meio de whiteboard_add_decision.',
  "decisions.emptyFilter": "Nenhuma decis\xE3o corresponde a este filtro.",
  "decisions.alternatives": "Alternativas consideradas:",
  "decisions.askAgent": "Perguntar ao agente sobre isso",
  "flow.overview": "VIS\xC3O GERAL",
  "flow.steps": "ETAPAS DO FLUXO ({count})",
  "flow.anchoredComponents": "COMPONENTES VINCULADOS AO C\xD3DIGO ({count})",
  "snippet.anchoredCode": "C\xF3digo vinculado",
  "snippet.viewInDiff": "Ver no diff",
  "snippet.close": "Fechar",
  "snippet.loading": "Carregando trecho do arquivo...",
  "callouts.title": "Observa\xE7\xF5es e riscos ({n})",
  "md.title": "# Revis\xE3o do Whiteboard: {summary}",
  "md.scope": "- **Escopo:** {scope}{shaNote}",
  "md.reviewId": "- **ID da revis\xE3o:** `{id}`",
  "md.updated": "- **Atualiza\xE7\xE3o:** {updatedAt}",
  "md.parentReview": "- **Revis\xE3o superior na pilha:** `{parentId}`",
  "md.calloutsHeading": "## Observa\xE7\xF5es e riscos",
  "md.diagramsHeading": "## Diagramas",
  "md.decisionsHeading": "## Decis\xF5es",
  "md.changedFilesHeading": "## Arquivos alterados",
  "md.otherChangedFilesHeading": "### Outros arquivos alterados",
  "md.tableHeader": "| Arquivo | Categoria | Diff |",
  "md.rationale": "Justificativa: {text}",
  "md.alternatives": "Alternativas consideradas: {text}",
  "md.explainFlow": "Explicar fluxo",
  "md.step": "etapa",
  "wb.untitled": "Revis\xE3o do Whiteboard",
  "wb.explainFlow": "Explicar fluxo",
  "wb.updated": "Atualiza\xE7\xE3o: {time} UTC",
  "wb.toggleTheme": "Alternar tema",
  "wb.filesSummary": "Arquivos: {files} ({logic} de l\xF3gica, +{add}/-{del})",
  "wb.calloutsCount": "Observa\xE7\xF5es: {count}",
  "wb.decisionsCount": "Decis\xF5es: {count}",
  "wb.sessionReviewed": "Arquivos de l\xF3gica revisados nesta sess\xE3o: {verified}/{total}",
  "wb.unexplainedFilter": "Sem explica\xE7\xE3o ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Ajustar ({percent}%)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "\xC2ncora selecionada: {anchor}",
  "wb.clear": "Limpar",
  "wb.calloutsTitle": "Observa\xE7\xF5es e riscos ({count})",
  "wb.severity.security": "SEGURAN\xC7A",
  "wb.severity.breaking": "INCOMPATIBILIDADE",
  "wb.severity.warning": "AVISO",
  "wb.severity.info": "INFORMA\xC7\xC3O",
  "wb.decisionsTitle": "Registro de decis\xF5es ({count})",
  "wb.decisionsAll": "Todas ({count})",
  "wb.autonomyAgentTab": "Aut\xF4nomas do agente",
  "wb.autonomyUserTab": "Orientadas pelo usu\xE1rio",
  "wb.autonomy.agent-autonomous": "aut\xF4noma do agente",
  "wb.autonomy.user-directed": "orientada pelo usu\xE1rio",
  "wb.alternatives": "Alternativas consideradas:",
  "wb.changedFilesTitle": "Arquivos alterados ({count})",
  "wb.searchPlaceholder": "Filtrar por arquivo ou s\xEDmbolo (/)",
  "wb.lenses": "Perspectivas:",
  "wb.all": "Todas",
  "wb.filesAll": "Todos ({count})",
  "wb.filterLogic": "S\xF3 l\xF3gica",
  "wb.filterTests": "Testes",
  "wb.filterDocs": "Documenta\xE7\xE3o",
  "wb.noMatch": "Nenhum arquivo corresponde ao filtro atual.",
  "wb.markReviewed": "Marcar como revisado nesta sess\xE3o",
  "wb.unexplainedBadge": "sem explica\xE7\xE3o",
  "wb.showSummary": "Mostrar resumo",
  "wb.showRawDiff": "Mostrar diff bruto",
  "wb.importance.high": "ALTA",
  "wb.importance.medium": "M\xC9DIA",
  "wb.importance.low": "BAIXA",
  "wb.nodeKind.service": "SERVI\xC7O",
  "wb.nodeKind.component": "COMPONENTE",
  "wb.nodeKind.database": "BANCO DE DADOS",
  "wb.nodeKind.actor": "ATOR",
  "wb.nodeKind.function": "FUN\xC7\xC3O",
  "wb.nodeKind.entity": "ENTIDADE",
  "wb.changeStatus.added": "ADICIONADO",
  "wb.changeStatus.modified": "MODIFICADO",
  "wb.changeStatus.deleted": "EXCLU\xCDDO",
  "wb.changeStatus.unchanged": "SEM ALTERA\xC7\xD5ES",
  "serviceClient.noService": "O servi\xE7o local do Whiteboard ainda n\xE3o foi autorizado. Ative-o em Settings \u2192 Extensions.",
  "serviceClient.disabled": "A extens\xE3o do Whiteboard est\xE1 desativada em Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "O servi\xE7o retornou JSON inv\xE1lido ({status}).",
  "serviceClient.httpStatus": "O servi\xE7o retornou HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "O corpo da requisi\xE7\xE3o excede o limite de tamanho.",
  "serviceError.DIR_REQUIRED": 'O par\xE2metro de consulta obrigat\xF3rio "dir" n\xE3o foi informado.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Diret\xF3rio do projeto n\xE3o encontrado: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Par\xE2metro inteiro inv\xE1lido: "{value}".',
  "serviceError.BODY_INVALID_JSON": "O corpo da requisi\xE7\xE3o deve conter JSON v\xE1lido.",
  "serviceError.BODY_NOT_OBJECT": "O corpo da requisi\xE7\xE3o deve ser um objeto JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" deve ser um array.',
  "serviceError.UNAUTHORIZED": "N\xE3o autorizado",
  "serviceError.INVALID_SESSION_EVENT": "Dados inv\xE1lidos no evento de sess\xE3o.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking deve ser "on-demand" ou "live-loop".',
  "serviceError.INVALID_BASE_REF": 'Valor inv\xE1lido para baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Valor inv\xE1lido para headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": 'O campo "summary" da revis\xE3o \xE9 obrigat\xF3rio.',
  "serviceError.INVALID_REVIEW_ID": 'Valor inv\xE1lido para reviewId: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": 'Revis\xE3o "{reviewId}" n\xE3o encontrada.',
  "serviceError.NO_VALID_OVERRIDES": "Nenhuma substitui\xE7\xE3o v\xE1lida foi fornecida para os trechos do diff.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format deve ser "html" ou "markdown".',
  "serviceError.NOT_FOUND": "N\xE3o encontrado",
  "serviceError.INTERNAL_ERROR": "Erro interno do servidor",
  "serviceError.INVALID_FILE_PATH": "Caminho relativo do arquivo inv\xE1lido.",
  "serviceError.PATH_ESCAPES_PROJECT": "O caminho aponta para fora do diret\xF3rio do projeto.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "O destino do link simb\xF3lico fica fora do diret\xF3rio do projeto.",
  "serviceError.FILE_NOT_FOUND": "Arquivo n\xE3o encontrado: {path}",
  "serviceError.NOT_REGULAR_FILE": "O destino n\xE3o \xE9 um arquivo regular: {path}",
  "serviceError.INVALID_TAGS": "Tags inv\xE1lidas."
};

// src/shared/locales/ko.ts
var KO = {
  "common.noProject": "\uD504\uB85C\uC81D\uD2B8 \uC5C6\uC74C",
  "common.refresh": "\uC0C8\uB85C \uACE0\uCE68",
  "common.close": "\uB2EB\uAE30",
  "common.askAgent": "\uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uC9C8\uBB38",
  "time.justNow": "\uBC29\uAE08",
  "time.minutesAgo": "{n}\uBD84 \uC804",
  "time.hoursAgo": "{n}\uC2DC\uAC04 \uC804",
  "time.daysAgo": "{n}\uC77C \uC804",
  "status.nudging": "\uB85C\uC9C1 \uD30C\uC77C {count}\uAC1C \uBCC0\uACBD({base} \uB300\uBE44 +{add}/-{del}) \u2014 \uC774 \uCEE4\uBC0B\uC5D0\uB294 \uC544\uC9C1 \uB9AC\uBDF0\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
  "status.fresh": "\uB9AC\uBDF0 \uC644\uB8CC \u2022 {head} \uAE30\uC900 \uCD5C\uC2E0 \uC0C1\uD0DC",
  "status.changedVsBase": "{base} \uB300\uBE44 \uD30C\uC77C {total}\uAC1C \uBCC0\uACBD(\uB85C\uC9C1 \uD30C\uC77C {logic}\uAC1C)",
  "status.ready": "\uB9AC\uBDF0 \uCD08\uC548\uC744 \uC791\uC131\uD558\uAC70\uB098 \uD750\uB984\uC744 \uC124\uBA85\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4",
  "toast.promptDrafted": "\uCC44\uD305 \uC785\uB825\uCC3D\uC5D0 Whiteboard \uB9AC\uBDF0 \uD504\uB86C\uD504\uD2B8 \uCD08\uC548\uC744 \uC791\uC131\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.smallModelFailed": "Small Model \uC624\uB958: {error}",
  "toast.quickDraftSaved": "Small Model\uB85C \uC791\uC131\uD55C \uBE60\uB978 \uCD08\uC548\uC744 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.hunkSummarySaved": "{filePath}\uC758 Small Model \uC694\uC57D\uC744 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.contextSent": "\uCC44\uD305 \uC785\uB825\uCC3D\uC5D0 \uB9E5\uB77D\uC744 \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4. \uB0B4\uC6A9\uC744 \uD655\uC778\uD55C \uD6C4 \uBCF4\uB0B4\uAE30\uB97C \uB204\uB974\uC138\uC694.",
  "toast.verifyNode": "{label} \uAC80\uC99D",
  "toast.decisionTitle": "\uACB0\uC815: {title}",
  "toast.promptInserted": "\uCC44\uD305 \uC785\uB825\uCC3D\uC5D0 \uBE0C\uB79C\uCE58 \uB9AC\uBDF0 \uD504\uB86C\uD504\uD2B8\uB97C \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.noChangedFiles": "{base}\uC640 {head} \uC0AC\uC774\uC5D0 \uBCC0\uACBD\uB41C \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "toast.quickDraftCreatedTruncated": "\uBE60\uB978 \uCD08\uC548\uC744 \uC791\uC131\uD588\uC2B5\uB2C8\uB2E4(Small Model \uC785\uB825 \uD55C\uB3C4 \uB0B4\uC5D0\uC11C \uC804\uCCB4 \uD30C\uC77C {total}\uAC1C \uC911 {included}\uAC1C \uD3EC\uD568).",
  "toast.quickDraftCreated": "{base}...{head}\uC758 \uBCC0\uACBD \uC0AC\uD56D\uC73C\uB85C \uBE60\uB978 \uCD08\uC548\uC744 \uC791\uC131\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.liveLoopEnabled": "{project}\uC5D0\uC11C \uC2E4\uC2DC\uAC04 \uCD94\uC801\uC73C\uB85C \uACB0\uC815\uC744 \uAE30\uB85D\uD569\uB2C8\uB2E4.",
  "toast.liveLoopCleared": "{project}\uC758 \uC2E4\uC2DC\uAC04 \uCD94\uC801 \uC9C0\uCE68\uC744 \uD574\uC81C\uD588\uC2B5\uB2C8\uB2E4(\uC694\uCCAD \uC2DC \uBAA8\uB4DC).",
  "toast.instructionsRejected": '\uD638\uC2A4\uD2B8\uAC00 \uC791\uC5C5 \uACF5\uAC04 \uC9C0\uCE68 \uBCC0\uACBD\uC744 \uAC70\uBD80\uD574 \uC9C0\uCE68\uC744 \uC801\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. Settings \u2192 Extensions\uC5D0\uC11C "instructions"\uB97C \uC2B9\uC778\uD558\uC138\uC694.',
  "toast.instructionsWarning": '\uC791\uC5C5 \uACF5\uAC04 \uC9C0\uCE68\uC744 \uC801\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: {warning}. Settings \u2192 Extensions\uC5D0\uC11C "instructions"\uB97C \uC2B9\uC778\uD558\uC138\uC694.',
  "toast.summarizeAdded": "{filePath}\uC5D0 \uC758\uC0AC \uCF54\uB4DC \uC694\uC57D {count}\uAC1C\uB97C \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.refreshPromptInserted": "\uCC44\uD305 \uC785\uB825\uCC3D\uC5D0 \uB9AC\uBDF0 \uAC31\uC2E0 \uD504\uB86C\uD504\uD2B8\uB97C \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.unexplainedFileTitle": "\uC124\uBA85 \uC5C6\uC74C: {filePath}",
  "toast.explainFlowPromptInserted": "\uCC44\uD305 \uC785\uB825\uCC3D\uC5D0 \uB370\uC774\uD130 \uD750\uB984 \uB2E8\uACC4\uBCC4 \uD574\uC124 \uD504\uB86C\uD504\uD2B8\uB97C \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4. \uBCF4\uB0B4\uAE30\uB97C \uB204\uB974\uBA74 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uADF8\uB824\uC9C0\uB294 \uACFC\uC815\uC744 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
  "toast.copiedMarkdown": "Markdown + Mermaid \uB9AC\uBDF0\uB97C \uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4.",
  "toast.copyMarkdownFailed": "\uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uC811\uADFC\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB300\uC2E0 Export \u2192 Save Markdown (.md)\uB97C \uC0AC\uC6A9\uD558\uC138\uC694.",
  "toast.exportSaved": "{outputPath}\uC5D0 {filename}({sizeKb} KB) \uC800\uC7A5 \uC644\uB8CC",
  "toast.exportSavedTruncated": "...{tail}\uC5D0 {filename}({sizeKb} KB) \uC800\uC7A5 \uC644\uB8CC",
  "settings.postTurn": "\uC751\uB2F5 \uC644\uB8CC \uD6C4:",
  "settings.modeOff": "\uB044\uAE30",
  "settings.modeNudge": "\uC54C\uB9BC",
  "settings.modeAutoDraft": "\uC790\uB3D9 \uCD08\uC548",
  "settings.minLogicFiles": "\uCD5C\uC18C \uB85C\uC9C1 \uD30C\uC77C \uC218:",
  "settings.decisions": "\uACB0\uC815:",
  "settings.onDemand": "\uC694\uCCAD \uC2DC",
  "settings.liveLoop": "\uC2E4\uC2DC\uAC04 \uCD94\uC801",
  "settings.decisionTrackingTitle": "\uCC44\uD305\uC5D0\uC11C \uB9AC\uBDF0\uD560 \uB54C\uB9CC \uACB0\uC815\uC744 \uAE30\uB85D\uD560\uC9C0(\uC694\uCCAD \uC2DC), \uC138\uC158 \uC911\uC5D0 \uC791\uC5C5 \uACF5\uAC04 \uC9C0\uCE68\uC5D0 \uB530\uB77C \uAE30\uB85D\uD560\uC9C0(\uC2E4\uC2DC\uAC04 \uCD94\uC801) \uC120\uD0DD\uD558\uC138\uC694",
  "settings.decisionsHint": "\uC54C\uB824\uC9C4 \uC81C\uD55C \uC0AC\uD56D: \uBE60\uB978 \uCD08\uC548(Small Model)\uC740 git diff\uB9CC \uC77D\uC73C\uBBC0\uB85C \uACB0\uC815\uC744 \uAE30\uB85D\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uCC44\uD305\uC5D0\uC11C \uB9AC\uBDF0 \uB610\uB294 \uC2E4\uC2DC\uAC04 \uCD94\uC801\uC744 \uC0AC\uC6A9\uD558\uC138\uC694.",
  "settings.done": "\uC644\uB8CC",
  "settings.language": "\uC5B8\uC5B4",
  "settings.localeAuto": "\uC790\uB3D9",
  "settings.button": "\uC124\uC815",
  "settings.title": "\uC751\uB2F5 \uC644\uB8CC \uD6C4 \uB9AC\uBDF0 \uC790\uB3D9\uD654 \uBC0F \uACB0\uC815 \uC2E4\uC2DC\uAC04 \uCD94\uC801 \uC124\uC815",
  "export.title": "\uB9AC\uBDF0\uB97C Markdown \uB610\uB294 \uB3C5\uB9BD \uC2E4\uD589\uD615 \uB300\uD654\uD615 HTML\uB85C \uB0B4\uBCF4\uB0B4\uAE30",
  "export.button": "\uB0B4\uBCF4\uB0B4\uAE30",
  "export.saving": "\uC800\uC7A5 \uC911\u2026",
  "export.copyMarkdown": "Markdown \uBCF5\uC0AC",
  "export.copyMarkdownDesc": "PR / MR \uC124\uBA85\uC774\uB098 \uB313\uAE00\uC5D0 \uBD99\uC5EC\uB123\uAE30",
  "export.saveMarkdown": "Markdown \uC800\uC7A5 (.md)",
  "export.saveMarkdownDesc": "Whiteboard\uC758 exports/\uC5D0 \uC800\uC7A5\uD55C \uD6C4 \uACBD\uB85C\uB97C \uBCF5\uC0AC\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4",
  "export.saveHtml": "\uB300\uD654\uD615 HTML \uC800\uC7A5 (.html)",
  "export.saveHtmlDesc": "PR / MR \uC544\uD2F0\uD329\uD2B8\uC6A9 \uB3C5\uB9BD \uC2E4\uD589\uD615 \uBDF0\uC5B4\uB97C exports/\uC5D0 \uC800\uC7A5\uD569\uB2C8\uB2E4",
  "review.backToReviews": "\u2190 \uB9AC\uBDF0 \uBAA9\uB85D",
  "review.switchProjectTitle": "\uD504\uB85C\uC81D\uD2B8 \uC791\uC5C5 \uACF5\uAC04 \uC804\uD658",
  "review.staleTitle": "\uAE30\uB85D\uB41C HEAD {recorded} \u2192 \uD604\uC7AC {current}. \uD074\uB9AD\uD558\uBA74 \uAC31\uC2E0 \uD504\uB86C\uD504\uD2B8 \uCD08\uC548\uC744 \uC791\uC131\uD569\uB2C8\uB2E4.",
  "review.staleRefreshCount": "\uAC31\uC2E0 \uD544\uC694 (+{count}) \u2022 \uC0C8\uB85C \uACE0\uCE68",
  "review.staleRefresh": "\uAC31\uC2E0 \uD544\uC694 \u2022 \uC0C8\uB85C \uACE0\uCE68",
  "review.viewModeTitle": "\uC2A4\uC714\uB808\uC778 \uBCF4\uAE30\uC640 \uADF8\uB798\uD504 \uBCF4\uAE30 \uAC04 \uC804\uD658",
  "review.viewSwimlane": "\uC2A4\uC714\uB808\uC778",
  "review.viewGraph": "\uADF8\uB798\uD504",
  "review.densityTitle": "\uB2E4\uC774\uC5B4\uADF8\uB7A8 \uAC04\uACA9 \uC804\uD658",
  "review.densityCompact": "\uC881\uAC8C",
  "review.densityWide": "\uB113\uAC8C",
  "review.tabCanvas": "\uCE94\uBC84\uC2A4",
  "review.tabWalkthrough": "\uB2E8\uACC4\uBCC4 \uD574\uC124",
  "review.tabDiff": "\uBCC0\uACBD \uB0B4\uC5ED ({count})",
  "review.tabDecisions": "\uACB0\uC815 ({count})",
  "review.autonomousCount": "\uC5D0\uC774\uC804\uD2B8 \uC790\uC728 \uACB0\uC815 {count}\uAC74",
  "review.drawerToggleTitleHide": "\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC744 \uC804\uCCB4 \uB108\uBE44\uB85C \uD655\uC7A5",
  "review.drawerToggleTitleShow": "\uCE21\uBA74 \uD328\uB110 \uD45C\uC2DC",
  "review.hideDrawer": "\uD328\uB110 \uC228\uAE30\uAE30",
  "review.showDrawer": "\uD328\uB110 \uD45C\uC2DC",
  "list.openProjectHint": "Whiteboard \uB9AC\uBDF0\uB97C \uBCF4\uB824\uBA74 \uD504\uB85C\uC81D\uD2B8 \uC791\uC5C5 \uACF5\uAC04\uC744 \uC5EC\uC138\uC694.",
  "list.emptyTitle": "\uC774 \uD504\uB85C\uC81D\uD2B8\uC5D0\uB294 \uC544\uC9C1 \uB9AC\uBDF0\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
  "list.emptyHint": "\uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uBE0C\uB79C\uCE58 \uBCC0\uACBD \uC0AC\uD56D\uC744 Whiteboard \uB9AC\uBDF0\uB85C \uC2DC\uAC01\uD654\uD574 \uB2EC\uB77C\uACE0 \uC694\uCCAD\uD558\uC138\uC694.",
  "list.explainChanges": "Whiteboard\uC5D0\uC11C \uBCC0\uACBD \uC0AC\uD56D \uC124\uBA85",
  "list.explainPrefix": "\uC124\uBA85",
  "list.diagrams_one": "\uB2E4\uC774\uC5B4\uADF8\uB7A8 {count}\uAC1C",
  "list.diagrams_many": "\uB2E4\uC774\uC5B4\uADF8\uB7A8 {count}\uAC1C",
  "list.decisions_one": "\uACB0\uC815 {count}\uAC74",
  "list.decisions_many": "\uACB0\uC815 {count}\uAC74",
  "list.explainPlaceholder": "\uB370\uC774\uD130 \uD750\uB984 \uC124\uBA85\u2026",
  "list.explainButton": "\uC124\uBA85",
  "tags.viewByProject": "\uD504\uB85C\uC81D\uD2B8\uBCC4",
  "tags.viewByTags": "\uD0DC\uADF8\uBCC4",
  "tags.viewToggleTitle": "\uD504\uB85C\uC81D\uD2B8 \uBCF4\uAE30\uC640 \uD0DC\uADF8 \uBCF4\uAE30 \uAC04 \uC804\uD658",
  "tags.groupBy": "\uADF8\uB8F9 \uAE30\uC900",
  "tags.groupAuto": "\uC790\uB3D9",
  "tags.groupHint": '\uC790\uB3D9\uC740 "task"\uAC00 \uC788\uC73C\uBA74 task\uB85C \uADF8\uB8F9\uD654\uD558\uACE0, \uC5C6\uC73C\uBA74 \uD0DC\uADF8\uB41C \uB9AC\uBDF0\uAC00 \uAC00\uC7A5 \uB9CE\uC740 \uC885\uB958\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC120\uD0DD\uD55C \uC885\uB958\uC758 \uD0DC\uADF8\uAC00 \uC5C6\uB294 \uB9AC\uBDF0\uB294 \uBBF8\uD560\uB2F9\uC5D0 \uD45C\uC2DC\uB429\uB2C8\uB2E4.',
  "tags.currentOnly": "\uD604\uC7AC {tag}\uB9CC",
  "tags.currentTitle": "\uD604\uC7AC \uB514\uB809\uD130\uB9AC \uAE30\uBCF8 \uD0DC\uADF8\uAC00 \uBD99\uC740 \uB9AC\uBDF0\uB9CC \uD45C\uC2DC",
  "tags.currentBadge": "\u25CF \uD604\uC7AC",
  "tags.unassigned": "\uBBF8\uD560\uB2F9 {kind} ({count})",
  "tags.unassignedNote": "{kind} \uD0DC\uADF8\uAC00 \uC5C6\uB294 \uB9AC\uBDF0",
  "tags.unassignedAll": "\uBBF8\uD560\uB2F9 ({count})",
  "tags.unassignedAllNote": "\uC544\uC9C1 \uD0DC\uADF8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. \uCE74\uB4DC\uC5D0\uC11C \uFF0B\uB85C \uD0DC\uADF8\uB97C \uCD94\uAC00\uD558\uBA74 \uB9AC\uBDF0\uAC00 \uD0DC\uADF8\uBCC4\uB85C \uC790\uB3D9 \uADF8\uB8F9\uD654\uB429\uB2C8\uB2E4.",
  "tags.groupStats": "\uB9AC\uBDF0 {count}\uAC1C \xB7 \uD504\uB85C\uC81D\uD2B8 {projects}\uAC1C",
  "tags.groupStatsCount": "\uB9AC\uBDF0 {count}\uAC1C",
  "tags.filtering": "\uD544\uD130\uB9C1:",
  "tags.clearFilter": "\uD544\uD130 \uC9C0\uC6B0\uAE30",
  "tags.clearAll": "\uD544\uD130 \uBC0F \uAC80\uC0C9 \uC9C0\uC6B0\uAE30",
  "tags.emptyTitle": "\uC77C\uCE58\uD558\uB294 \uB9AC\uBDF0 \uC5C6\uC74C",
  "tags.emptySub": "\uD604\uC7AC \uD0DC\uADF8 \uD544\uD130, \uAC80\uC0C9\uC5B4 \uB610\uB294 \uD604\uC7AC\uB9CC \uD544\uD130\uC640 \uC77C\uCE58\uD558\uB294 \uB9AC\uBDF0\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. \uC9C0\uC6CC \uBCF4\uC138\uC694.",
  "tags.emptyNoTags": "\uC544\uC9C1 \uD0DC\uADF8\uB41C \uB9AC\uBDF0\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
  "tags.emptyNoTagsHint": "\uD0DC\uADF8\uAC00 \uC788\uB294 \uB9AC\uBDF0\uB97C \uB9CC\uB4E4\uAC70\uB098, \uB9CC\uB4E0 \uD6C4 \uD0DC\uADF8\uBCC4 \uBCF4\uAE30\uC5D0\uC11C \uD0DC\uADF8\uB97C \uCD94\uAC00\uD558\uC138\uC694.",
  "tags.loadFailed": "\uB9AC\uBDF0\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: {error}",
  "tags.searchPlaceholder": "\uC81C\uBAA9 \uAC80\uC0C9\u2026",
  "tags.addPlaceholder": "kind:value, Enter\uB97C \uB20C\uB7EC \uCD94\uAC00",
  "tags.addButton": "\uCD94\uAC00",
  "tags.addHint": "\uC18C\uBB38\uC790 \uC885\uB958 + \uCF5C\uB860 + \uAC12, \uC608: pr:12, repo:demo",
  "tags.invalidFormat": "\uD615\uC2DD\uC774 \uC798\uBABB\uB418\uC5C8\uC2B5\uB2C8\uB2E4. kind:value\uC5EC\uC57C \uD569\uB2C8\uB2E4.",
  "tags.duplicate": "\uD0DC\uADF8\uAC00 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4.",
  "tags.limit": "\uB9AC\uBDF0\uB2F9 \uD0DC\uADF8\uB294 \uCD5C\uB300 {max}\uAC1C\uAE4C\uC9C0 \uAC00\uB2A5\uD569\uB2C8\uB2E4.",
  "tags.saved": "\uC800\uC7A5\uB428",
  "tags.saveFailed": "\uD0DC\uADF8\uB97C \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: {error}",
  "tags.removeTitle": "\uD0DC\uADF8 {tag} \uC81C\uAC70",
  "tags.noTagsOnReview": "\uD0DC\uADF8 \uC5C6\uC74C",
  "tags.reviewsPane": "\uB9AC\uBDF0",
  "tags.collapseList": "\uBAA9\uB85D \uC811\uAE30",
  "tags.expandList": "\uBAA9\uB85D \uD3BC\uCE58\uAE30",
  "tags.collapseGroup": "\uADF8\uB8F9 \uC811\uAE30",
  "tags.expandGroup": "\uADF8\uB8F9 \uD3BC\uCE58\uAE30",
  "tags.loading": "\uB9AC\uBDF0 \uBD88\uB7EC\uC624\uB294 \uC911\u2026",
  "tags.projectPill": "\uD504\uB85C\uC81D\uD2B8:",
  "explain.placeholder": '\uC5D0\uC774\uC804\uD2B8\uAC00 \uC5B4\uB5A4 \uB370\uC774\uD130 \uD750\uB984\uC744 \uADF8\uB9B4\uAE4C\uC694? (\uC608: "\uC6D0\uAC00 \uC13C\uD130 \uC778\uACC4 \uD750\uB984")',
  "explain.draftPrompt": "\uD504\uB86C\uD504\uD2B8 \uCD08\uC548 \uC791\uC131",
  "explain.cancel": "\uCDE8\uC18C",
  "explain.explainFlow": "\uD750\uB984 \uC124\uBA85",
  "explain.quickDraftTitle": "OpenChamber\uC758 Small Model\uB85C git diff\uC5D0\uC11C \uB9AC\uBDF0 \uCD08\uC548\uC744 \uC791\uC131\uD569\uB2C8\uB2E4(\uC54C\uB824\uC9C4 \uC81C\uD55C \uC0AC\uD56D: git diff\uB9CC \uC77D\uC73C\uBA70 \uCC44\uD305\uC5D0\uC11C \uB0B4\uB9B0 \uACB0\uC815\uC740 \uAE30\uB85D\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4)",
  "explain.drafting": "\uCD08\uC548 \uC791\uC131 \uC911\u2026",
  "explain.quickDraft": "\uBE60\uB978 \uCD08\uC548",
  "explain.reviewInChat": "\uCC44\uD305\uC5D0\uC11C \uB9AC\uBDF0",
  "explain.muteTitle": "\uC774 \uCEE4\uBC0B\uC758 \uC54C\uB9BC \uAC15\uC870 \uD45C\uC2DC \uB044\uAE30",
  "explain.mute": "\uC54C\uB9BC \uB044\uAE30",
  "canvas.noDiagrams": "\uC774 \uB9AC\uBDF0\uC5D0\uB294 \uC544\uC9C1 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "canvas.noDiagramsTitle": "\uC544\uC9C1 Whiteboard \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
  "canvas.noDiagramsTitleFor": "{project}\uC5D0\uB294 \uC544\uC9C1 Whiteboard \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
  "canvas.emptyHint": "OpenCode \uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uC6D0\uD558\uB294 \uBE0C\uB79C\uCE58\uC5D0\uC11C \uB370\uC774\uD130\uAC00 \uC5B4\uB5BB\uAC8C \uD750\uB974\uB294\uC9C0 \uC124\uBA85\uD558\uAC70\uB098, \uCF54\uB4DC\uC640 \uC5F0\uACB0\uB41C \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC73C\uB85C \uBE0C\uB79C\uCE58 \uBCC0\uACBD \uC0AC\uD56D\uC744 \uB9AC\uBDF0\uD574 \uB2EC\uB77C\uACE0 \uC694\uCCAD\uD558\uC138\uC694.",
  "canvas.openWorkspaceHint": "Whiteboard \uB9AC\uBDF0\uB97C \uBCF4\uB824\uBA74 OpenChamber\uC5D0\uC11C \uD504\uB85C\uC81D\uD2B8 \uC791\uC5C5 \uACF5\uAC04\uC744 \uC5EC\uC138\uC694.",
  "canvas.explainPlaceholder": '\uB370\uC774\uD130 \uD750\uB984\uC744 \uC124\uBA85\uD560 \uB300\uC0C1\u2026 (\uC608: "\uC778\uACC4 \uB300\uD654 \uC0C1\uC790")',
  "canvas.explainDataFlow": "\uB370\uC774\uD130 \uD750\uB984 \uC124\uBA85",
  "canvas.quickDraftTitle": "OpenChamber\uC758 Small Model\uB85C \uB9AC\uBDF0 \uCD08\uC548\uC744 \uBC14\uB85C \uC791\uC131\uD569\uB2C8\uB2E4(\uC54C\uB824\uC9C4 \uC81C\uD55C \uC0AC\uD56D: git diff\uB9CC \uC77D\uC73C\uBA70 \uCC44\uD305\uC5D0\uC11C \uB0B4\uB9B0 \uACB0\uC815\uC740 \uAE30\uB85D\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4)",
  "canvas.draftingReview": "\uB9AC\uBDF0 \uCD08\uC548 \uC791\uC131 \uC911\u2026",
  "canvas.quickDraftSmallModel": "\uBE60\uB978 \uCD08\uC548 (Small Model)",
  "canvas.reviewBranchDiffChat": "\uBE0C\uB79C\uCE58 \uBCC0\uACBD \uB0B4\uC5ED \uB9AC\uBDF0 (\uCC44\uD305)",
  "canvas.resizeTitle": "\uB4DC\uB798\uADF8\uD558\uC5EC \uCE94\uBC84\uC2A4\uC640 \uD328\uB110 \uD06C\uAE30 \uC870\uC808",
  "canvas.layoutFailed": "\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC744 \uBC30\uCE58\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: {message}",
  "canvas.prev": "\uC774\uC804",
  "canvas.next": "\uB2E4\uC74C",
  "canvas.start": "\uC2DC\uC791",
  "canvas.reset": "\uCD08\uAE30\uD654",
  "canvas.walkthroughSteps": "\uB2E8\uACC4\uBCC4 \uD574\uC124 ({count}\uB2E8\uACC4)",
  "canvas.stepProgress": "{index}/{total}\uB2E8\uACC4",
  "canvas.stepProgressLabel": "{index}/{total}\uB2E8\uACC4: {label}",
  "canvas.stepLabel": "{n}\uB2E8\uACC4",
  "canvas.askAgent": "\uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uC9C8\uBB38",
  "canvas.askAgentTitle": "\uC774 \uB178\uB4DC\uC5D0 \uB300\uD574 OpenCode \uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uC9C8\uBB38",
  "canvas.sequenceNoParticipants": "\uC774 \uC2DC\uD000\uC2A4 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC5D0\uB294 \uC544\uC9C1 \uCC38\uC5EC\uC790\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "canvas.sequenceNoMessages": "\uC774 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC5D0\uB294 \uC544\uC9C1 \uAE30\uB85D\uB41C \uC2DC\uD000\uC2A4 \uBA54\uC2DC\uC9C0\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "nodeKind.service": "\uC11C\uBE44\uC2A4",
  "nodeKind.component": "\uCEF4\uD3EC\uB10C\uD2B8",
  "nodeKind.database": "\uB370\uC774\uD130\uBCA0\uC774\uC2A4",
  "nodeKind.actor": "\uC561\uD130",
  "nodeKind.function": "\uD568\uC218",
  "nodeKind.entity": "\uC5D4\uD130\uD2F0",
  "changeStatus.added": "\uCD94\uAC00\uB428",
  "changeStatus.modified": "\uC218\uC815\uB428",
  "changeStatus.deleted": "\uC0AD\uC81C\uB428",
  "changeStatus.unchanged": "\uBCC0\uACBD \uC5C6\uC74C",
  "severity.security": "\uBCF4\uC548",
  "severity.breaking": "\uD638\uD658\uC131 \uC190\uC0C1",
  "severity.warning": "\uACBD\uACE0",
  "severity.info": "\uCC38\uACE0",
  "category.logic": "\uB85C\uC9C1",
  "category.test": "\uD14C\uC2A4\uD2B8",
  "category.docs": "\uBB38\uC11C",
  "category.config": "\uC124\uC815",
  "category.generated": "\uC790\uB3D9 \uC0DD\uC131",
  "importance.high": "\uB192\uC74C",
  "importance.medium": "\uC911\uAC04",
  "importance.low": "\uB0AE\uC74C",
  "autonomy.agent-autonomous": "\uC5D0\uC774\uC804\uD2B8 \uC790\uC728",
  "autonomy.user-directed": "\uC0AC\uC6A9\uC790 \uC9C0\uC2DC",
  "diff.verifiedCount": "\uB85C\uC9C1 \uD30C\uC77C {verified}/{total}\uAC1C \uAC80\uC99D \uC644\uB8CC",
  "diff.foldedNonLogic": "\uB85C\uC9C1 \uC678 \uD30C\uC77C {count}\uAC1C \uC811\uD798",
  "diff.unexplainedCount": "\uC124\uBA85 \uC5C6\uC74C {count}\uAC1C",
  "diff.verifyLogic": "\uB85C\uC9C1 \uAC80\uC99D",
  "diff.reset": "\uCD08\uAE30\uD654",
  "diff.lensesLabel": "\uAC80\uD1A0 \uAD00\uC810",
  "diff.lensAll": "\uC804\uCCB4 ({count})",
  "diff.filterAll": "\uC804\uCCB4",
  "diff.filterLogic": "\uB85C\uC9C1\uB9CC",
  "diff.filterUnexplained": "\uC124\uBA85 \uC5C6\uC74C",
  "diff.filterTests": "\uD14C\uC2A4\uD2B8",
  "diff.filterDocs": "\uBB38\uC11C",
  "diff.filterOther": "\uAE30\uD0C0",
  "diff.searchPlaceholder": "\uD30C\uC77C \uB610\uB294 \uC2EC\uBCFC\uB85C \uD544\uD130\uB9C1 (/)",
  "diff.loading": "git diff \uBD88\uB7EC\uC624\uB294 \uC911...",
  "diff.emptyNoChanges": "\uBE44\uAD50\uD55C \uBE0C\uB79C\uCE58 \uAC04\uC5D0 \uBCC0\uACBD\uB41C \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "diff.emptyNoMatch": "\uC120\uD0DD\uD55C \uD544\uD130\uC5D0 \uB9DE\uB294 \uBCC0\uACBD \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "diff.verifiedTitleOn": "\uAC80\uC99D \uC644\uB8CC\uB85C \uD45C\uC2DC\uB428(\uD074\uB9AD\uD558\uC5EC \uD574\uC81C)",
  "diff.verifiedTitleOff": "\uD30C\uC77C\uC744 \uAC80\uC99D \uC644\uB8CC\uB85C \uD45C\uC2DC",
  "diff.highlightTitle": "\uC774 \uD30C\uC77C\uC744 \uCC38\uC870\uD558\uB294 \uB2E4\uC774\uC5B4\uADF8\uB7A8 \uB178\uB4DC\uC640 \uC5F0\uACB0\uC120 \uAC15\uC870 \uD45C\uC2DC",
  "diff.canvas": "\uCE94\uBC84\uC2A4",
  "diff.unexplainedTitle": "\uBCC0\uACBD\uB41C \uB85C\uC9C1 \uD30C\uC77C\uC774 \uB2E4\uC774\uC5B4\uADF8\uB7A8, \uACB0\uC815 \uB610\uB294 \uC758\uC0AC \uCF54\uB4DC \uC694\uC57D \uC5B4\uB514\uC5D0\uB3C4 \uC5F0\uACB0\uB418\uC5B4 \uC788\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4",
  "diff.unexplainedBadge": "\uC124\uBA85 \uC5C6\uC74C",
  "diff.overrides_one": "\uC694\uC57D {count}\uAC1C",
  "diff.overrides_many": "\uC694\uC57D {count}\uAC1C",
  "diff.notReferenced": "\uC5B4\uB5A4 \uB2E4\uC774\uC5B4\uADF8\uB7A8 \uB178\uB4DC, \uC5F0\uACB0\uC120 \uB610\uB294 \uACB0\uC815\uC5D0\uC11C\uB3C4 \uCC38\uC870\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "diff.symbolTitle": "{kind} {symbol} ({start}-{end}\uD589, {source})",
  "diff.pseudocodeSummary": "\uC758\uC0AC \uCF54\uB4DC \uC694\uC57D",
  "diff.resummarizeTitle": "OpenChamber\uC758 Small Model\uB85C \uC758\uC0AC \uCF54\uB4DC \uC694\uC57D \uB2E4\uC2DC \uC0DD\uC131",
  "diff.summarizing": "\uC694\uC57D \uC911\u2026",
  "diff.resummarize": "\uB2E4\uC2DC \uC694\uC57D",
  "diff.hideRawDiff": "\uC6D0\uBCF8 \uBCC0\uACBD \uB0B4\uC5ED \uC228\uAE30\uAE30",
  "diff.showRawDiff": "\uC6D0\uBCF8 \uBCC0\uACBD \uB0B4\uC5ED \uD45C\uC2DC",
  "diff.noPseudocode": "\uC544\uC9C1 \uC758\uC0AC \uCF54\uB4DC \uC694\uC57D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "diff.summarizeTitle": "OpenChamber\uC758 Small Model\uB85C \uBCC0\uACBD\uB41C \uD568\uC218\uC640 \uCF54\uB4DC \uBE14\uB85D \uC694\uC57D",
  "diff.summarizeSmallModel": "\uC694\uC57D (Small Model)",
  "diff.binaryOrEmpty": "\uBC14\uC774\uB108\uB9AC \uB610\uB294 \uBE48 \uBCC0\uACBD \uB0B4\uC5ED ({status})",
  "decisions.all": "\uC804\uCCB4",
  "decisions.agentAutonomous": "\uC5D0\uC774\uC804\uD2B8 \uC790\uC728",
  "decisions.userDirected": "\uC0AC\uC6A9\uC790 \uC9C0\uC2DC",
  "decisions.emptyHint": '\uC774 \uB9AC\uBDF0\uC5D0\uB294 \uC544\uC9C1 \uAE30\uB85D\uB41C \uACB0\uC815\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC54C\uB824\uC9C4 \uC81C\uD55C \uC0AC\uD56D: \uBE60\uB978 \uCD08\uC548(Small Model)\uC740 git diff\uB9CC \uC77D\uC73C\uBBC0\uB85C \uACB0\uC815\uC744 \uAE30\uB85D\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uCF54\uB529 \uC138\uC158\uC5D0\uC11C "\uCC44\uD305\uC5D0\uC11C \uB9AC\uBDF0"\uB97C \uC2E4\uD589\uD558\uAC70\uB098 Settings \u2192 Decisions: Live Loop\uB97C \uCF1C\uC138\uC694. \uC5D0\uC774\uC804\uD2B8\uAC00 whiteboard_add_decision\uC744 \uC0AC\uC6A9\uD574 \uC790\uC728 \uACB0\uC815\uACFC \uC0AC\uC6A9\uC790 \uC9C0\uC2DC\uC5D0 \uB530\uB978 \uACB0\uC815\uC744 \uAD6C\uBD84\uD558\uC5EC \uAE30\uB85D\uD569\uB2C8\uB2E4.',
  "decisions.emptyFilter": "\uC774 \uD544\uD130\uC5D0 \uB9DE\uB294 \uACB0\uC815\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "decisions.alternatives": "\uAC80\uD1A0\uD55C \uB300\uC548:",
  "decisions.askAgent": "\uC774 \uACB0\uC815\uC5D0 \uB300\uD574 \uC5D0\uC774\uC804\uD2B8\uC5D0\uAC8C \uC9C8\uBB38",
  "flow.overview": "\uAC1C\uC694",
  "flow.steps": "\uD750\uB984 \uB2E8\uACC4 ({count})",
  "flow.anchoredComponents": "\uCF54\uB4DC\uC5D0 \uC5F0\uACB0\uB41C \uCEF4\uD3EC\uB10C\uD2B8 ({count})",
  "snippet.anchoredCode": "\uC5F0\uACB0\uB41C \uCF54\uB4DC",
  "snippet.viewInDiff": "\uBCC0\uACBD \uB0B4\uC5ED\uC5D0\uC11C \uBCF4\uAE30",
  "snippet.close": "\uB2EB\uAE30",
  "snippet.loading": "\uCF54\uB4DC \uC870\uAC01 \uBD88\uB7EC\uC624\uB294 \uC911...",
  "callouts.title": "\uC8FC\uC694 \uCC38\uACE0 \uC0AC\uD56D \uBC0F \uC704\uD5D8 ({n})",
  "md.title": "# Whiteboard \uB9AC\uBDF0: {summary}",
  "md.scope": "- **\uBC94\uC704:** {scope}{shaNote}",
  "md.reviewId": "- **\uB9AC\uBDF0 ID:** `{id}`",
  "md.updated": "- **\uAC31\uC2E0 \uC2DC\uAC01:** {updatedAt}",
  "md.parentReview": "- **\uC2A4\uD0DD\uC758 \uC0C1\uC704 \uB9AC\uBDF0:** `{parentId}`",
  "md.calloutsHeading": "## \uC8FC\uC694 \uCC38\uACE0 \uC0AC\uD56D \uBC0F \uC704\uD5D8",
  "md.diagramsHeading": "## \uB2E4\uC774\uC5B4\uADF8\uB7A8",
  "md.decisionsHeading": "## \uACB0\uC815",
  "md.changedFilesHeading": "## \uBCC0\uACBD\uB41C \uD30C\uC77C",
  "md.otherChangedFilesHeading": "### \uAE30\uD0C0 \uBCC0\uACBD\uB41C \uD30C\uC77C",
  "md.tableHeader": "| \uD30C\uC77C | \uBD84\uB958 | \uBCC0\uACBD \uB0B4\uC5ED |",
  "md.rationale": "\uACB0\uC815 \uADFC\uAC70: {text}",
  "md.alternatives": "\uAC80\uD1A0\uD55C \uB300\uC548: {text}",
  "md.explainFlow": "\uD750\uB984 \uC124\uBA85",
  "md.step": "\uB2E8\uACC4",
  "wb.untitled": "Whiteboard \uB9AC\uBDF0",
  "wb.explainFlow": "\uD750\uB984 \uC124\uBA85",
  "wb.updated": "\uAC31\uC2E0 \uC2DC\uAC01: {time} UTC",
  "wb.toggleTheme": "\uD14C\uB9C8 \uC804\uD658",
  "wb.filesSummary": "\uD30C\uC77C {files}\uAC1C(\uB85C\uC9C1 \uD30C\uC77C {logic}\uAC1C, +{add}/-{del})",
  "wb.calloutsCount": "\uC8FC\uC694 \uCC38\uACE0 \uC0AC\uD56D {count}\uAC74",
  "wb.decisionsCount": "\uACB0\uC815 {count}\uAC74",
  "wb.sessionReviewed": "\uC774\uBC88 \uC138\uC158\uC5D0\uC11C \uB85C\uC9C1 \uD30C\uC77C {verified}/{total}\uAC1C \uAC80\uD1A0 \uC644\uB8CC",
  "wb.unexplainedFilter": "\uC124\uBA85 \uC5C6\uC74C ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "\uCD95\uC18C -",
  "wb.fit": "\uD654\uBA74 \uB9DE\uCDA4 ({percent}%)",
  "wb.zoomIn": "\uD655\uB300 +",
  "wb.selectedAnchor": "\uC120\uD0DD\uD55C \uCF54\uB4DC \uC704\uCE58: {anchor}",
  "wb.clear": "\uD574\uC81C",
  "wb.calloutsTitle": "\uC8FC\uC694 \uCC38\uACE0 \uC0AC\uD56D \uBC0F \uC704\uD5D8 ({count})",
  "wb.severity.security": "\uBCF4\uC548",
  "wb.severity.breaking": "\uD638\uD658\uC131 \uC190\uC0C1",
  "wb.severity.warning": "\uACBD\uACE0",
  "wb.severity.info": "\uC815\uBCF4",
  "wb.decisionsTitle": "\uACB0\uC815 \uAE30\uB85D ({count})",
  "wb.decisionsAll": "\uC804\uCCB4 ({count})",
  "wb.autonomyAgentTab": "\uC5D0\uC774\uC804\uD2B8 \uC790\uC728",
  "wb.autonomyUserTab": "\uC0AC\uC6A9\uC790 \uC9C0\uC2DC",
  "wb.autonomy.agent-autonomous": "\uC5D0\uC774\uC804\uD2B8 \uC790\uC728",
  "wb.autonomy.user-directed": "\uC0AC\uC6A9\uC790 \uC9C0\uC2DC",
  "wb.alternatives": "\uAC80\uD1A0\uD55C \uB300\uC548:",
  "wb.changedFilesTitle": "\uBCC0\uACBD\uB41C \uD30C\uC77C ({count})",
  "wb.searchPlaceholder": "\uD30C\uC77C \uB610\uB294 \uC2EC\uBCFC\uB85C \uD544\uD130\uB9C1 (/)",
  "wb.lenses": "\uAC80\uD1A0 \uAD00\uC810:",
  "wb.all": "\uC804\uCCB4",
  "wb.filesAll": "\uC804\uCCB4 ({count})",
  "wb.filterLogic": "\uB85C\uC9C1\uB9CC",
  "wb.filterTests": "\uD14C\uC2A4\uD2B8",
  "wb.filterDocs": "\uBB38\uC11C",
  "wb.noMatch": "\uD604\uC7AC \uD544\uD130\uC5D0 \uB9DE\uB294 \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "wb.markReviewed": "\uC774\uBC88 \uC138\uC158\uC5D0\uC11C \uAC80\uD1A0 \uC644\uB8CC\uB85C \uD45C\uC2DC",
  "wb.unexplainedBadge": "\uC124\uBA85 \uC5C6\uC74C",
  "wb.showSummary": "\uC694\uC57D \uD45C\uC2DC",
  "wb.showRawDiff": "\uC6D0\uBCF8 \uBCC0\uACBD \uB0B4\uC5ED \uD45C\uC2DC",
  "wb.importance.high": "\uB192\uC74C",
  "wb.importance.medium": "\uC911\uAC04",
  "wb.importance.low": "\uB0AE\uC74C",
  "wb.nodeKind.service": "\uC11C\uBE44\uC2A4",
  "wb.nodeKind.component": "\uCEF4\uD3EC\uB10C\uD2B8",
  "wb.nodeKind.database": "\uB370\uC774\uD130\uBCA0\uC774\uC2A4",
  "wb.nodeKind.actor": "\uC561\uD130",
  "wb.nodeKind.function": "\uD568\uC218",
  "wb.nodeKind.entity": "\uC5D4\uD130\uD2F0",
  "wb.changeStatus.added": "\uCD94\uAC00\uB428",
  "wb.changeStatus.modified": "\uC218\uC815\uB428",
  "wb.changeStatus.deleted": "\uC0AD\uC81C\uB428",
  "wb.changeStatus.unchanged": "\uBCC0\uACBD \uC5C6\uC74C",
  "serviceClient.noService": "Whiteboard \uB85C\uCEEC \uC11C\uBE44\uC2A4\uAC00 \uC544\uC9C1 \uC2B9\uC778\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. Settings \u2192 Extensions\uC5D0\uC11C \uD65C\uC131\uD654\uD558\uC138\uC694.",
  "serviceClient.disabled": "Settings \u2192 Extensions\uC5D0\uC11C Whiteboard \uD655\uC7A5 \uAE30\uB2A5\uC774 \uBE44\uD65C\uC131\uD654\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4.",
  "serviceClient.invalidJson": "\uC11C\uBE44\uC2A4\uAC00 \uC798\uBABB\uB41C JSON\uC744 \uBC18\uD658\uD588\uC2B5\uB2C8\uB2E4({status}).",
  "serviceClient.httpStatus": "\uC11C\uBE44\uC2A4\uAC00 HTTP {status} \uC0C1\uD0DC \uCF54\uB4DC\uB97C \uBC18\uD658\uD588\uC2B5\uB2C8\uB2E4",
  "serviceError.BODY_TOO_LARGE": "\uC694\uCCAD \uBCF8\uBB38\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4.",
  "serviceError.DIR_REQUIRED": '\uD544\uC218 \uCFFC\uB9AC \uB9E4\uAC1C\uBCC0\uC218 "dir"\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\uD504\uB85C\uC81D\uD2B8 \uB514\uB809\uD130\uB9AC\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\uC798\uBABB\uB41C \uC815\uC218 \uB9E4\uAC1C\uBCC0\uC218: "{value}".',
  "serviceError.BODY_INVALID_JSON": "\uC694\uCCAD \uBCF8\uBB38\uC740 \uC720\uD6A8\uD55C JSON\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.",
  "serviceError.BODY_NOT_OBJECT": "\uC694\uCCAD \uBCF8\uBB38\uC740 JSON \uAC1D\uCCB4\uC5EC\uC57C \uD569\uB2C8\uB2E4.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides"\uB294 \uBC30\uC5F4\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.',
  "serviceError.UNAUTHORIZED": "\uC778\uC99D\uB418\uC9C0 \uC54A\uC74C",
  "serviceError.INVALID_SESSION_EVENT": "\uC138\uC158 \uC774\uBCA4\uD2B8 \uD398\uC774\uB85C\uB4DC\uAC00 \uC720\uD6A8\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking \uAC12\uC740 "on-demand" \uB610\uB294 "live-loop"\uC5EC\uC57C \uD569\uB2C8\uB2E4.',
  "serviceError.INVALID_BASE_REF": '\uC798\uBABB\uB41C baseRef \uAC12: "{ref}".',
  "serviceError.INVALID_HEAD_REF": '\uC798\uBABB\uB41C headRef \uAC12: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": '\uB9AC\uBDF0\uC5D0 "summary" \uD544\uB4DC\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.',
  "serviceError.INVALID_REVIEW_ID": '\uC798\uBABB\uB41C reviewId \uAC12: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": '\uB9AC\uBDF0 "{reviewId}"\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.',
  "serviceError.NO_VALID_OVERRIDES": "\uBCC0\uACBD \uBE14\uB85D\uC5D0 \uC801\uC6A9\uD560 \uC720\uD6A8\uD55C \uC7AC\uC815\uC758 \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format \uAC12\uC740 "html" \uB610\uB294 "markdown"\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.',
  "serviceError.NOT_FOUND": "\uCC3E\uC744 \uC218 \uC5C6\uC74C",
  "serviceError.INTERNAL_ERROR": "\uC11C\uBC84 \uB0B4\uBD80 \uC624\uB958",
  "serviceError.INVALID_FILE_PATH": "\uC0C1\uB300 \uD30C\uC77C \uACBD\uB85C\uAC00 \uC720\uD6A8\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "serviceError.PATH_ESCAPES_PROJECT": "\uACBD\uB85C\uAC00 \uD504\uB85C\uC81D\uD2B8 \uB514\uB809\uD130\uB9AC\uB97C \uBC97\uC5B4\uB0A9\uB2C8\uB2E4.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\uC2EC\uBCFC\uB9AD \uB9C1\uD06C\uC758 \uB300\uC0C1\uC774 \uD504\uB85C\uC81D\uD2B8 \uB514\uB809\uD130\uB9AC\uB97C \uBC97\uC5B4\uB0A9\uB2C8\uB2E4.",
  "serviceError.FILE_NOT_FOUND": "\uD30C\uC77C\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: {path}",
  "serviceError.NOT_REGULAR_FILE": "\uB300\uC0C1\uC774 \uC77C\uBC18 \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4: {path}",
  "serviceError.INVALID_TAGS": "\uC798\uBABB\uB41C \uD0DC\uADF8\uC785\uB2C8\uB2E4."
};

// src/shared/locales/pl.ts
var PL = {
  "common.noProject": "Brak projektu",
  "common.refresh": "Od\u015Bwie\u017C",
  "common.close": "Zamknij",
  "common.askAgent": "Zapytaj agenta",
  "time.justNow": "przed chwil\u0105",
  "time.minutesAgo": "{n} min temu",
  "time.hoursAgo": "{n} godz. temu",
  "time.daysAgo": "{n} dn. temu",
  "status.nudging": "Zmienione pliki logiki: {count} (+{add}/-{del} wzgl\u0119dem {base}) \u2014 ten commit nie ma jeszcze przegl\u0105du",
  "status.fresh": "Po przegl\u0105dzie \u2022 {head} bez nowych zmian",
  "status.changedVsBase": "Zmienione pliki wzgl\u0119dem {base}: {total}, w tym pliki logiki: {logic}",
  "status.ready": "Mo\u017Cna przygotowa\u0107 szkic przegl\u0105du lub obja\u015Bni\u0107 przep\u0142yw",
  "toast.promptDrafted": "Przygotowano w polu czatu polecenie przegl\u0105du w Whiteboard.",
  "toast.smallModelFailed": "B\u0142\u0105d Small Model: {error}",
  "toast.quickDraftSaved": "Zapisano szybki szkic przegl\u0105du z Small Model.",
  "toast.hunkSummarySaved": "Zapisano podsumowanie z Small Model dla {filePath}.",
  "toast.contextSent": "Wstawiono kontekst w polu czatu \u2014 sprawd\u017A tre\u015B\u0107 i kliknij Wy\u015Blij.",
  "toast.verifyNode": "Zweryfikuj: {label}",
  "toast.decisionTitle": "Decyzja: {title}",
  "toast.promptInserted": "Wstawiono w polu czatu polecenie przegl\u0105du ga\u0142\u0119zi.",
  "toast.noChangedFiles": "Nie znaleziono zmian w plikach mi\u0119dzy {base} a {head}.",
  "toast.quickDraftCreatedTruncated": "Utworzono szybki szkic (pliki mieszcz\u0105ce si\u0119 w limicie Small Model: {included}/{total}).",
  "toast.quickDraftCreated": "Utworzono szybki szkic na podstawie {base}...{head}.",
  "toast.liveLoopEnabled": "W\u0142\u0105czono \u015Bledzenie decyzji na bie\u017C\u0105co w projekcie {project}.",
  "toast.liveLoopCleared": "Usuni\u0119to instrukcj\u0119 \u015Bledzenia na bie\u017C\u0105co w projekcie {project} (tryb na \u017C\u0105danie).",
  "toast.instructionsRejected": "Nie zastosowano instrukcji obszaru roboczego: aplikacja nadrz\u0119dna odrzuci\u0142a aktualizacj\u0119 instrukcji. Zatwierd\u017A \u201Einstructions\u201D w Settings \u2192 Extensions.",
  "toast.instructionsWarning": "Nie zastosowano instrukcji obszaru roboczego: {warning}. Zatwierd\u017A \u201Einstructions\u201D w Settings \u2192 Extensions.",
  "toast.summarizeAdded": "Dodano pozycje podsumowania w pseudokodzie dla {filePath}: {count}.",
  "toast.refreshPromptInserted": "Wstawiono w polu czatu polecenie od\u015Bwie\u017Cenia przegl\u0105du.",
  "toast.unexplainedFileTitle": "Niewyja\u015Bniony plik: {filePath}",
  "toast.explainFlowPromptInserted": "Wstawiono w polu czatu polecenie om\xF3wienia przep\u0142ywu danych krok po kroku \u2014 kliknij Wy\u015Blij, aby zobaczy\u0107, jak powstaje diagram.",
  "toast.copiedMarkdown": "Skopiowano przegl\u0105d w formacie Markdown + Mermaid do schowka.",
  "toast.copyMarkdownFailed": "Brak dost\u0119pu do schowka \u2014 u\u017Cyj Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "Zapisano {filename} ({sizeKb} KB) w {outputPath}",
  "toast.exportSavedTruncated": "Zapisano {filename} ({sizeKb} KB) w ...{tail}",
  "settings.postTurn": "Po turze:",
  "settings.modeOff": "Wy\u0142\u0105czone",
  "settings.modeNudge": "Przypomnienie",
  "settings.modeAutoDraft": "Automatyczny szkic",
  "settings.minLogicFiles": "Min. liczba plik\xF3w logiki:",
  "settings.decisions": "Decyzje:",
  "settings.onDemand": "Na \u017C\u0105danie",
  "settings.liveLoop": "Na bie\u017C\u0105co",
  "settings.decisionTrackingTitle": "Wybierz, czy zapisywa\u0107 decyzje tylko przy przegl\u0105dzie na czacie (na \u017C\u0105danie), czy ju\u017C w trakcie sesji za pomoc\u0105 instrukcji obszaru roboczego (na bie\u017C\u0105co)",
  "settings.decisionsHint": "Znane ograniczenie: szybki szkic (Small Model) odczytuje tylko git diff i nie rejestruje decyzji. Wybierz \u201EPrzegl\u0105d na czacie\u201D lub tryb \u201ENa bie\u017C\u0105co\u201D.",
  "settings.done": "Gotowe",
  "settings.language": "J\u0119zyk",
  "settings.localeAuto": "Automatycznie",
  "settings.button": "Ustawienia",
  "settings.title": "Skonfiguruj automatyczny przegl\u0105d po turze i \u015Bledzenie decyzji na bie\u017C\u0105co",
  "export.title": "Eksportuj przegl\u0105d jako Markdown lub samodzielny interaktywny plik HTML",
  "export.button": "Eksportuj",
  "export.saving": "Zapisywanie\u2026",
  "export.copyMarkdown": "Kopiuj Markdown",
  "export.copyMarkdownDesc": "Wklej do opisu lub komentarza w PR / MR",
  "export.saveMarkdown": "Zapisz Markdown (.md)",
  "export.saveMarkdownDesc": "Zapisuje w katalogu exports/ aplikacji Whiteboard i umo\u017Cliwia skopiowanie \u015Bcie\u017Cki",
  "export.saveHtml": "Zapisz interaktywny HTML (.html)",
  "export.saveHtmlDesc": "Zapisuje w exports/ samodzieln\u0105 przegl\u0105dark\u0119 do do\u0142\u0105czenia jako artefakt PR / MR",
  "review.backToReviews": "\u2190 Przegl\u0105dy",
  "review.switchProjectTitle": "Zmie\u0144 obszar roboczy projektu",
  "review.staleTitle": "Zapisany HEAD: {recorded} \u2192 obecny: {current}. Kliknij, aby przygotowa\u0107 polecenie od\u015Bwie\u017Cenia.",
  "review.staleRefreshCount": "Nieaktualny (+{count}) \u2022 Od\u015Bwie\u017C",
  "review.staleRefresh": "Nieaktualny \u2022 Od\u015Bwie\u017C",
  "review.viewModeTitle": "Prze\u0142\u0105cz mi\u0119dzy widokiem tor\xF3w a grafem",
  "review.viewSwimlane": "Tory",
  "review.viewGraph": "Graf",
  "review.densityTitle": "Zmie\u0144 odst\u0119py na diagramie",
  "review.densityCompact": "Ma\u0142e",
  "review.densityWide": "Du\u017Ce",
  "review.tabCanvas": "P\u0142\xF3tno",
  "review.tabWalkthrough": "Krok po kroku",
  "review.tabDiff": "R\xF3\u017Cnice ({count})",
  "review.tabDecisions": "Decyzje ({count})",
  "review.autonomousCount": "Samodzielne decyzje agenta: {count}",
  "review.drawerToggleTitleHide": "Rozwi\u0144 diagram na ca\u0142\u0105 szeroko\u015B\u0107",
  "review.drawerToggleTitleShow": "Poka\u017C panel boczny",
  "review.hideDrawer": "Ukryj panel",
  "review.showDrawer": "Poka\u017C panel",
  "list.openProjectHint": "Otw\xF3rz obszar roboczy projektu, aby przegl\u0105da\u0107 przegl\u0105dy Whiteboard.",
  "list.emptyTitle": "W tym projekcie nie ma jeszcze przegl\u0105d\xF3w",
  "list.emptyHint": "Popro\u015B agenta o przedstawienie zmian w ga\u0142\u0119zi na diagramach przegl\u0105du w Whiteboard.",
  "list.explainChanges": "Obja\u015Bnij zmiany w Whiteboard",
  "list.explainPrefix": "Obja\u015Bnij",
  "list.diagrams_one": "{count} diagram",
  "list.diagrams_many": "Diagramy: {count}",
  "list.decisions_one": "{count} decyzja",
  "list.decisions_many": "Decyzje: {count}",
  "list.explainPlaceholder": "Obja\u015Bnij przep\u0142yw danych\u2026",
  "list.explainButton": "Obja\u015Bnij",
  "tags.viewByProject": "Wed\u0142ug projektu",
  "tags.viewByTags": "Wed\u0142ug tag\xF3w",
  "tags.viewToggleTitle": "Prze\u0142\u0105cz mi\u0119dzy widokiem wed\u0142ug projektu a widokiem wed\u0142ug tag\xF3w",
  "tags.groupBy": "Grupuj wed\u0142ug",
  "tags.groupAuto": "Automatycznie",
  "tags.groupHint": 'Automatycznie wybiera "task", je\u015Bli istnieje, w przeciwnym razie typ z najwi\u0119ksz\u0105 liczb\u0105 otagowanych przegl\u0105d\xF3w. Przegl\u0105dy bez tagu wybranego typu pojawiaj\u0105 si\u0119 w Nieprzypisane.',
  "tags.currentOnly": "Tylko bie\u017C\u0105cy {tag}",
  "tags.currentTitle": "Poka\u017C tylko przegl\u0105dy z domy\u015Blnym tagiem bie\u017C\u0105cego katalogu",
  "tags.currentBadge": "\u25CF Bie\u017C\u0105cy",
  "tags.unassigned": "Nieprzypisane {kind} ({count})",
  "tags.unassignedNote": "Przegl\u0105dy bez tagu {kind}",
  "tags.unassignedAll": "Nieprzypisane ({count})",
  "tags.unassignedAllNote": "Brak tag\xF3w. Dodaj tagi za pomoc\u0105 \uFF0B na karcie, a przegl\u0105dy zostan\u0105 automatycznie pogrupowane wed\u0142ug tag\xF3w.",
  "tags.groupStats": "{count} przegl\u0105d\xF3w \xB7 w {projects} projektach",
  "tags.groupStatsCount": "{count} przegl\u0105d\xF3w",
  "tags.filtering": "Filtrowanie:",
  "tags.clearFilter": "Wyczy\u015B\u0107 filtr",
  "tags.clearAll": "Wyczy\u015B\u0107 filtry i wyszukiwanie",
  "tags.emptyTitle": "Brak pasuj\u0105cych przegl\u0105d\xF3w",
  "tags.emptySub": "\u017Baden przegl\u0105d nie pasuje do bie\u017C\u0105cego filtra tag\xF3w, zapytania wyszukiwania ani filtra tylko bie\u017C\u0105cy. Spr\xF3buj je wyczy\u015Bci\u0107.",
  "tags.emptyNoTags": "Brak otagowanych przegl\u0105d\xF3w",
  "tags.emptyNoTagsHint": "Utw\xF3rz przegl\u0105d z tagami lub po utworzeniu dodaj tagi w widoku Wed\u0142ug tag\xF3w.",
  "tags.loadFailed": "Nie uda\u0142o si\u0119 wczyta\u0107 przegl\u0105d\xF3w: {error}",
  "tags.searchPlaceholder": "Szukaj tytu\u0142\xF3w\u2026",
  "tags.addPlaceholder": "kind:value, naci\u015Bnij Enter, aby doda\u0107",
  "tags.addButton": "Dodaj",
  "tags.addHint": "Typ ma\u0142ymi literami + dwukropek + warto\u015B\u0107, np. pr:12, repo:demo",
  "tags.invalidFormat": "Nieprawid\u0142owy format: oczekiwano kind:value.",
  "tags.duplicate": "Tag ju\u017C istnieje.",
  "tags.limit": "Przegl\u0105d mo\u017Ce mie\u0107 najwy\u017Cej {max} tag\xF3w.",
  "tags.saved": "Zapisano",
  "tags.saveFailed": "Nie uda\u0142o si\u0119 zapisa\u0107 tag\xF3w: {error}",
  "tags.removeTitle": "Usu\u0144 tag {tag}",
  "tags.noTagsOnReview": "Brak tag\xF3w",
  "tags.reviewsPane": "Przegl\u0105dy",
  "tags.collapseList": "Zwi\u0144 list\u0119",
  "tags.expandList": "Rozwi\u0144 list\u0119",
  "tags.collapseGroup": "Zwi\u0144 grup\u0119",
  "tags.expandGroup": "Rozwi\u0144 grup\u0119",
  "tags.loading": "Wczytywanie przegl\u0105d\xF3w\u2026",
  "tags.projectPill": "Projekt:",
  "explain.placeholder": "Jaki przep\u0142yw danych ma narysowa\u0107 agent? (np. \u201Eprzekazanie centrum koszt\xF3w\u201D)",
  "explain.draftPrompt": "Przygotuj polecenie",
  "explain.cancel": "Anuluj",
  "explain.explainFlow": "Obja\u015Bnij przep\u0142yw",
  "explain.quickDraftTitle": "Utw\xF3rz szkic przegl\u0105du na podstawie git diff za pomoc\u0105 Small Model w OpenChamber (znane ograniczenie: odczytuje tylko git diff i nie rejestruje decyzji z czatu)",
  "explain.drafting": "Tworzenie szkicu\u2026",
  "explain.quickDraft": "Szybki szkic",
  "explain.reviewInChat": "Przegl\u0105d na czacie",
  "explain.muteTitle": "Wy\u0142\u0105cz wyr\xF3\u017Cnienie przypomnienia dla tego commitu",
  "explain.mute": "Wycisz",
  "canvas.noDiagrams": "Ten przegl\u0105d nie ma jeszcze diagram\xF3w.",
  "canvas.noDiagramsTitle": "Brak diagram\xF3w Whiteboard",
  "canvas.noDiagramsTitleFor": "Brak diagram\xF3w Whiteboard dla projektu {project}",
  "canvas.emptyHint": "Popro\u015B agenta OpenCode o obja\u015Bnienie przep\u0142ywu danych w dowolnej ga\u0142\u0119zi lub o przegl\u0105d zmian w ga\u0142\u0119zi za pomoc\u0105 diagram\xF3w z odno\u015Bnikami do kodu.",
  "canvas.openWorkspaceHint": "Otw\xF3rz obszar roboczy projektu w OpenChamber, aby zobaczy\u0107 przegl\u0105dy Whiteboard.",
  "canvas.explainPlaceholder": "Obja\u015Bnij przep\u0142yw danych dla\u2026 (np. \u201Eokna przekazania\u201D)",
  "canvas.explainDataFlow": "Obja\u015Bnij przep\u0142yw danych",
  "canvas.quickDraftTitle": "Utw\xF3rz szkic przegl\u0105du bezpo\u015Brednio za pomoc\u0105 Small Model w OpenChamber (znane ograniczenie: odczytuje tylko git diff i nie rejestruje decyzji z czatu)",
  "canvas.draftingReview": "Tworzenie szkicu przegl\u0105du\u2026",
  "canvas.quickDraftSmallModel": "Szybki szkic (Small Model)",
  "canvas.reviewBranchDiffChat": "Przejrzyj zmiany w ga\u0142\u0119zi (czat)",
  "canvas.resizeTitle": "Przeci\u0105gnij, aby zmieni\u0107 rozmiar p\u0142\xF3tna i panelu",
  "canvas.layoutFailed": "Nie uda\u0142o si\u0119 rozmie\u015Bci\u0107 element\xF3w diagramu: {message}",
  "canvas.prev": "Wstecz",
  "canvas.next": "Dalej",
  "canvas.start": "Rozpocznij",
  "canvas.reset": "Resetuj",
  "canvas.walkthroughSteps": "Krok po kroku (liczba krok\xF3w: {count})",
  "canvas.stepProgress": "Krok {index}/{total}",
  "canvas.stepProgressLabel": "Krok {index}/{total}: {label}",
  "canvas.stepLabel": "Krok {n}",
  "canvas.askAgent": "Zapytaj agenta",
  "canvas.askAgentTitle": "Zapytaj agenta OpenCode o ten w\u0119ze\u0142",
  "canvas.sequenceNoParticipants": "Ten diagram sekwencji nie ma jeszcze uczestnik\xF3w.",
  "canvas.sequenceNoMessages": "Na tym diagramie nie zapisano jeszcze komunikat\xF3w sekwencji.",
  "nodeKind.service": "Us\u0142uga",
  "nodeKind.component": "Komponent",
  "nodeKind.database": "Baza danych",
  "nodeKind.actor": "Aktor",
  "nodeKind.function": "Funkcja",
  "nodeKind.entity": "Encja",
  "changeStatus.added": "dodano",
  "changeStatus.modified": "zmieniono",
  "changeStatus.deleted": "usuni\u0119to",
  "changeStatus.unchanged": "bez zmian",
  "severity.security": "BEZPIECZE\u0143STWO",
  "severity.breaking": "ZMIANA NIEZGODNA WSTECZNIE",
  "severity.warning": "OSTRZE\u017BENIE",
  "severity.info": "UWAGA",
  "category.logic": "logika",
  "category.test": "test",
  "category.docs": "dokumentacja",
  "category.config": "konfiguracja",
  "category.generated": "wygenerowane",
  "importance.high": "wysoka",
  "importance.medium": "\u015Brednia",
  "importance.low": "niska",
  "autonomy.agent-autonomous": "samodzielna decyzja agenta",
  "autonomy.user-directed": "na polecenie u\u017Cytkownika",
  "diff.verifiedCount": "Zweryfikowane pliki logiki: {verified}/{total}",
  "diff.foldedNonLogic": "Pozosta\u0142e zwini\u0119te pliki: {count}",
  "diff.unexplainedCount": "Niewyja\u015Bnione: {count}",
  "diff.verifyLogic": "Zweryfikuj logik\u0119",
  "diff.reset": "Resetuj",
  "diff.lensesLabel": "PERSPEKTYWY",
  "diff.lensAll": "Wszystkie ({count})",
  "diff.filterAll": "Wszystkie",
  "diff.filterLogic": "Tylko logika",
  "diff.filterUnexplained": "Niewyja\u015Bnione",
  "diff.filterTests": "Testy",
  "diff.filterDocs": "Dokumentacja",
  "diff.filterOther": "Pozosta\u0142e",
  "diff.searchPlaceholder": "Filtruj wed\u0142ug pliku lub symbolu (/)",
  "diff.loading": "Wczytywanie git diff\u2026",
  "diff.emptyNoChanges": "W por\xF3wnywanych ga\u0142\u0119ziach nie znaleziono zmian w plikach.",
  "diff.emptyNoMatch": "\u017Baden zmieniony plik nie pasuje do wybranego filtra.",
  "diff.verifiedTitleOn": "Oznaczono jako zweryfikowany (kliknij, aby cofn\u0105\u0107)",
  "diff.verifiedTitleOff": "Oznacz plik jako zweryfikowany",
  "diff.highlightTitle": "Wyr\xF3\u017Cnij w\u0119z\u0142y i kraw\u0119dzie diagramu odwo\u0142uj\u0105ce si\u0119 do tego pliku",
  "diff.canvas": "P\u0142\xF3tno",
  "diff.unexplainedTitle": "Brak odno\u015Bnika do zmienionego pliku logiki w diagramach, decyzjach i podsumowaniach w pseudokodzie",
  "diff.unexplainedBadge": "niewyja\u015Bniony",
  "diff.overrides_one": "{count} podsumowanie",
  "diff.overrides_many": "Podsumowania: {count}",
  "diff.notReferenced": "\u017Baden w\u0119ze\u0142, kraw\u0119d\u017A ani decyzja nie odwo\u0142uje si\u0119 do tego pliku.",
  "diff.symbolTitle": "{kind} {symbol} (wiersze {start}\u2013{end}, {source})",
  "diff.pseudocodeSummary": "PODSUMOWANIE W PSEUDOKODZIE",
  "diff.resummarizeTitle": "Utw\xF3rz ponownie podsumowanie w pseudokodzie za pomoc\u0105 Small Model w OpenChamber",
  "diff.summarizing": "Podsumowywanie\u2026",
  "diff.resummarize": "Podsumuj ponownie",
  "diff.hideRawDiff": "Ukryj surowe r\xF3\u017Cnice",
  "diff.showRawDiff": "Poka\u017C surowe r\xF3\u017Cnice",
  "diff.noPseudocode": "Nie ma jeszcze podsumowania w pseudokodzie.",
  "diff.summarizeTitle": "Podsumuj zmienione funkcje i fragmenty kodu za pomoc\u0105 Small Model w OpenChamber",
  "diff.summarizeSmallModel": "Podsumuj (Small Model)",
  "diff.binaryOrEmpty": "Por\xF3wnanie binarne lub puste ({status})",
  "decisions.all": "Wszystkie",
  "decisions.agentAutonomous": "Samodzielne decyzje agenta",
  "decisions.userDirected": "Na polecenie u\u017Cytkownika",
  "decisions.emptyHint": "W tym przegl\u0105dzie nie zapisano jeszcze decyzji. Znane ograniczenie: szybki szkic (Small Model) odczytuje tylko git diff i nie rejestruje decyzji. W sesji programowania wybierz \u201EPrzegl\u0105d na czacie\u201D lub w\u0142\u0105cz Settings \u2192 Decisions: Live Loop, aby agent za pomoc\u0105 whiteboard_add_decision zapisywa\u0142, kt\xF3re decyzje podj\u0105\u0142 samodzielnie, a kt\xF3re na polecenie u\u017Cytkownika.",
  "decisions.emptyFilter": "\u017Badna decyzja nie pasuje do tego filtra.",
  "decisions.alternatives": "Rozwa\u017Cane warianty:",
  "decisions.askAgent": "Zapytaj o to agenta",
  "flow.overview": "ZARYS",
  "flow.steps": "KROKI PRZEP\u0141YWU ({count})",
  "flow.anchoredComponents": "KOMPONENTY POWI\u0104ZANE Z KODEM ({count})",
  "snippet.anchoredCode": "Powi\u0105zany kod",
  "snippet.viewInDiff": "Poka\u017C w r\xF3\u017Cnicach",
  "snippet.close": "Zamknij",
  "snippet.loading": "Wczytywanie fragmentu pliku\u2026",
  "callouts.title": "Uwagi i ryzyka ({n})",
  "md.title": "# Przegl\u0105d Whiteboard: {summary}",
  "md.scope": "- **Zakres:** {scope}{shaNote}",
  "md.reviewId": "- **ID przegl\u0105du:** `{id}`",
  "md.updated": "- **Ostatnia aktualizacja:** {updatedAt}",
  "md.parentReview": "- **Przegl\u0105d nadrz\u0119dny w stosie:** `{parentId}`",
  "md.calloutsHeading": "## Uwagi i ryzyka",
  "md.diagramsHeading": "## Diagramy",
  "md.decisionsHeading": "## Decyzje",
  "md.changedFilesHeading": "## Zmienione pliki",
  "md.otherChangedFilesHeading": "### Pozosta\u0142e zmienione pliki",
  "md.tableHeader": "| Plik | Kategoria | R\xF3\u017Cnice |",
  "md.rationale": "Uzasadnienie: {text}",
  "md.alternatives": "Rozwa\u017Cane warianty: {text}",
  "md.explainFlow": "Obja\u015Bnienie przep\u0142ywu",
  "md.step": "krok",
  "wb.untitled": "Przegl\u0105d Whiteboard",
  "wb.explainFlow": "Obja\u015Bnienie przep\u0142ywu",
  "wb.updated": "Zaktualizowano: {time} UTC",
  "wb.toggleTheme": "Zmie\u0144 motyw",
  "wb.filesSummary": "Pliki: {files} (w tym pliki logiki: {logic}, +{add}/-{del})",
  "wb.calloutsCount": "Uwagi: {count}",
  "wb.decisionsCount": "Decyzje: {count}",
  "wb.sessionReviewed": "Zweryfikowane pliki logiki w tej sesji: {verified}/{total}",
  "wb.unexplainedFilter": "Niewyja\u015Bnione ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Pomniejsz",
  "wb.fit": "Dopasuj ({percent}%)",
  "wb.zoomIn": "Powi\u0119ksz",
  "wb.selectedAnchor": "Wybrany odno\u015Bnik: {anchor}",
  "wb.clear": "Wyczy\u015B\u0107",
  "wb.calloutsTitle": "Uwagi i ryzyka ({count})",
  "wb.severity.security": "BEZPIECZE\u0143STWO",
  "wb.severity.breaking": "ZMIANA NIEZGODNA WSTECZNIE",
  "wb.severity.warning": "OSTRZE\u017BENIE",
  "wb.severity.info": "INFORMACJA",
  "wb.decisionsTitle": "Rejestr decyzji ({count})",
  "wb.decisionsAll": "Wszystkie ({count})",
  "wb.autonomyAgentTab": "Samodzielne decyzje agenta",
  "wb.autonomyUserTab": "Na polecenie u\u017Cytkownika",
  "wb.autonomy.agent-autonomous": "samodzielna decyzja agenta",
  "wb.autonomy.user-directed": "na polecenie u\u017Cytkownika",
  "wb.alternatives": "Rozwa\u017Cane warianty:",
  "wb.changedFilesTitle": "Zmienione pliki ({count})",
  "wb.searchPlaceholder": "Filtruj wed\u0142ug pliku lub symbolu (/)",
  "wb.lenses": "Perspektywy:",
  "wb.all": "Wszystkie",
  "wb.filesAll": "Wszystkie ({count})",
  "wb.filterLogic": "Tylko logika",
  "wb.filterTests": "Testy",
  "wb.filterDocs": "Dokumentacja",
  "wb.noMatch": "\u017Baden plik nie pasuje do bie\u017C\u0105cego filtra.",
  "wb.markReviewed": "Oznacz jako zweryfikowany w tej sesji",
  "wb.unexplainedBadge": "niewyja\u015Bniony",
  "wb.showSummary": "Poka\u017C podsumowanie",
  "wb.showRawDiff": "Poka\u017C surowe r\xF3\u017Cnice",
  "wb.importance.high": "WYSOKA",
  "wb.importance.medium": "\u015AREDNIA",
  "wb.importance.low": "NISKA",
  "wb.nodeKind.service": "US\u0141UGA",
  "wb.nodeKind.component": "KOMPONENT",
  "wb.nodeKind.database": "BAZA DANYCH",
  "wb.nodeKind.actor": "AKTOR",
  "wb.nodeKind.function": "FUNKCJA",
  "wb.nodeKind.entity": "ENCJA",
  "wb.changeStatus.added": "DODANO",
  "wb.changeStatus.modified": "ZMIENIONO",
  "wb.changeStatus.deleted": "USUNI\u0118TO",
  "wb.changeStatus.unchanged": "BEZ ZMIAN",
  "serviceClient.noService": "Lokalna us\u0142uga Whiteboard nie zosta\u0142a jeszcze zatwierdzona. W\u0142\u0105cz j\u0105 w Settings \u2192 Extensions.",
  "serviceClient.disabled": "Rozszerzenie Whiteboard jest wy\u0142\u0105czone w Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "Us\u0142uga zwr\xF3ci\u0142a niepoprawny JSON ({status}).",
  "serviceClient.httpStatus": "Us\u0142uga zwr\xF3ci\u0142a kod HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "Tre\u015B\u0107 \u017C\u0105dania jest zbyt du\u017Ca.",
  "serviceError.DIR_REQUIRED": "Brakuje wymaganego parametru zapytania \u201Edir\u201D.",
  "serviceError.PROJECT_DIR_NOT_FOUND": "Nie znaleziono katalogu projektu: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": "Niepoprawny parametr ca\u0142kowitoliczbowy \u201E{value}\u201D.",
  "serviceError.BODY_INVALID_JSON": "Tre\u015B\u0107 \u017C\u0105dania musi by\u0107 w poprawnym formacie JSON.",
  "serviceError.BODY_NOT_OBJECT": "Tre\u015B\u0107 \u017C\u0105dania musi by\u0107 obiektem JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": "Pole \u201Eoverrides\u201D musi by\u0107 tablic\u0105.",
  "serviceError.UNAUTHORIZED": "Brak autoryzacji",
  "serviceError.INVALID_SESSION_EVENT": "Niepoprawne dane zdarzenia sesji.",
  "serviceError.INVALID_DECISION_TRACKING": "Pole decisionTracking musi mie\u0107 warto\u015B\u0107 \u201Eon-demand\u201D lub \u201Elive-loop\u201D.",
  "serviceError.INVALID_BASE_REF": "Niepoprawna warto\u015B\u0107 baseRef: \u201E{ref}\u201D.",
  "serviceError.INVALID_HEAD_REF": "Niepoprawna warto\u015B\u0107 headRef: \u201E{ref}\u201D.",
  "serviceError.SUMMARY_REQUIRED": "Pole \u201Esummary\u201D jest wymagane w przegl\u0105dzie.",
  "serviceError.INVALID_REVIEW_ID": "Niepoprawna warto\u015B\u0107 reviewId: \u201E{reviewId}\u201D.",
  "serviceError.REVIEW_NOT_FOUND": "Nie znaleziono przegl\u0105du \u201E{reviewId}\u201D.",
  "serviceError.NO_VALID_OVERRIDES": "Nie podano poprawnych wpis\xF3w nadpisuj\u0105cych opisy fragment\xF3w zmian.",
  "serviceError.INVALID_EXPORT_FORMAT": "Pole format musi mie\u0107 warto\u015B\u0107 \u201Ehtml\u201D lub \u201Emarkdown\u201D.",
  "serviceError.NOT_FOUND": "Nie znaleziono",
  "serviceError.INTERNAL_ERROR": "Wewn\u0119trzny b\u0142\u0105d serwera",
  "serviceError.INVALID_FILE_PATH": "Niepoprawna \u015Bcie\u017Cka wzgl\u0119dna pliku.",
  "serviceError.PATH_ESCAPES_PROJECT": "\u015Acie\u017Cka prowadzi poza katalog projektu.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "Cel dowi\u0105zania symbolicznego znajduje si\u0119 poza katalogiem projektu.",
  "serviceError.FILE_NOT_FOUND": "Nie znaleziono pliku: {path}",
  "serviceError.NOT_REGULAR_FILE": "Cel nie jest zwyk\u0142ym plikiem: {path}",
  "serviceError.INVALID_TAGS": "Nieprawid\u0142owe tagi."
};

// src/shared/locales/ja.ts
var JA = {
  "common.noProject": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306A\u3057",
  "common.refresh": "\u66F4\u65B0",
  "common.close": "\u9589\u3058\u308B",
  "common.askAgent": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u8CEA\u554F",
  "time.justNow": "\u305F\u3063\u305F\u4ECA",
  "time.minutesAgo": "{n}\u5206\u524D",
  "time.hoursAgo": "{n}\u6642\u9593\u524D",
  "time.daysAgo": "{n}\u65E5\u524D",
  "status.nudging": "\u30ED\u30B8\u30C3\u30AF\u30D5\u30A1\u30A4\u30EB{count}\u4EF6\u306B\u5909\u66F4\uFF08{base}\u6BD4 +{add}/-{del}\uFF09\u2014 \u3053\u306E\u30B3\u30DF\u30C3\u30C8\u306F\u672A\u30EC\u30D3\u30E5\u30FC\u3067\u3059",
  "status.fresh": "\u30EC\u30D3\u30E5\u30FC\u6E08\u307F \u2022 {head} \u306F\u6700\u65B0\u3067\u3059",
  "status.changedVsBase": "{base}\u304B\u3089\u306E\u5909\u66F4\uFF1A\u5168{total}\u30D5\u30A1\u30A4\u30EB\u306E\u3046\u3061\u30ED\u30B8\u30C3\u30AF\u306F{logic}\u4EF6",
  "status.ready": "\u30EC\u30D3\u30E5\u30FC\u306E\u4E0B\u66F8\u304D\u3084\u30D5\u30ED\u30FC\u306E\u8AAC\u660E\u3092\u4F5C\u6210\u3067\u304D\u307E\u3059",
  "toast.promptDrafted": "Whiteboard \u306E\u30EC\u30D3\u30E5\u30FC\u7528\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u30C1\u30E3\u30C3\u30C8\u5165\u529B\u6B04\u306B\u4F5C\u6210\u3057\u307E\u3057\u305F\u3002",
  "toast.smallModelFailed": "Small Model \u3067\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F\uFF1A{error}",
  "toast.quickDraftSaved": "Small Model \u3067\u4F5C\u6210\u3057\u305F\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002",
  "toast.hunkSummarySaved": "{filePath} \u306B\u3064\u3044\u3066 Small Model \u304C\u4F5C\u6210\u3057\u305F\u8981\u7D04\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002",
  "toast.contextSent": "\u30C1\u30E3\u30C3\u30C8\u5165\u529B\u6B04\u306B\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u3092\u633F\u5165\u3057\u307E\u3057\u305F\u3002\u5185\u5BB9\u3092\u78BA\u8A8D\u3057\u3066\u300C\u9001\u4FE1\u300D\u3092\u62BC\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "toast.verifyNode": "{label} \u3092\u78BA\u8A8D",
  "toast.decisionTitle": "\u6C7A\u5B9A\uFF1A{title}",
  "toast.promptInserted": "\u30C1\u30E3\u30C3\u30C8\u5165\u529B\u6B04\u306B\u30D6\u30E9\u30F3\u30C1\u306E\u30EC\u30D3\u30E5\u30FC\u7528\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u633F\u5165\u3057\u307E\u3057\u305F\u3002",
  "toast.noChangedFiles": "{base} \u3068 {head} \u306E\u9593\u306B\u5909\u66F4\u3055\u308C\u305F\u30D5\u30A1\u30A4\u30EB\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "toast.quickDraftCreatedTruncated": "\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\u3092\u4F5C\u6210\u3057\u307E\u3057\u305F\uFF08Small Model \u306E\u4E0A\u9650\u306B\u53CE\u307E\u308B {included}/{total} \u30D5\u30A1\u30A4\u30EB\u304C\u5BFE\u8C61\uFF09\u3002",
  "toast.quickDraftCreated": "{base}...{head} \u304B\u3089\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\u3092\u4F5C\u6210\u3057\u307E\u3057\u305F\u3002",
  "toast.liveLoopEnabled": "{project} \u3067\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7\u306B\u3088\u308B\u6C7A\u5B9A\u306E\u8A18\u9332\u3092\u6709\u52B9\u306B\u3057\u307E\u3057\u305F\u3002",
  "toast.liveLoopCleared": "{project} \u306E\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7\u306E\u6307\u793A\u3092\u89E3\u9664\u3057\u307E\u3057\u305F\uFF08\u30AA\u30F3\u30C7\u30DE\u30F3\u30C9\u30E2\u30FC\u30C9\uFF09\u3002",
  "toast.instructionsRejected": '\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u306E\u6307\u793A\u3092\u9069\u7528\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u30DB\u30B9\u30C8\u304C\u6307\u793A\u306E\u66F4\u65B0\u3092\u62D2\u5426\u3057\u307E\u3057\u305F\u3002Settings \u2192 Extensions \u3067 "instructions" \u3092\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044\u3002',
  "toast.instructionsWarning": '\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u306E\u6307\u793A\u3092\u9069\u7528\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\uFF1A{warning}\u3002Settings \u2192 Extensions \u3067 "instructions" \u3092\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044\u3002',
  "toast.summarizeAdded": "{filePath} \u306B\u7591\u4F3C\u30B3\u30FC\u30C9\u306E\u8981\u7D04\u3092{count}\u4EF6\u8FFD\u52A0\u3057\u307E\u3057\u305F\u3002",
  "toast.refreshPromptInserted": "\u30C1\u30E3\u30C3\u30C8\u5165\u529B\u6B04\u306B\u30EC\u30D3\u30E5\u30FC\u66F4\u65B0\u7528\u306E\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u633F\u5165\u3057\u307E\u3057\u305F\u3002",
  "toast.unexplainedFileTitle": "\u8AAC\u660E\u306A\u3057\u306E\u30D5\u30A1\u30A4\u30EB\uFF1A{filePath}",
  "toast.explainFlowPromptInserted": "\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u306E\u30B9\u30C6\u30C3\u30D7\u89E3\u8AAC\u7528\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u30C1\u30E3\u30C3\u30C8\u5165\u529B\u6B04\u306B\u633F\u5165\u3057\u307E\u3057\u305F\u3002\u300C\u9001\u4FE1\u300D\u3092\u62BC\u3059\u3068\u56F3\u304C\u63CF\u753B\u3055\u308C\u307E\u3059\u3002",
  "toast.copiedMarkdown": "Markdown + Mermaid \u5F62\u5F0F\u306E\u30EC\u30D3\u30E5\u30FC\u3092\u30AF\u30EA\u30C3\u30D7\u30DC\u30FC\u30C9\u306B\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F\u3002",
  "toast.copyMarkdownFailed": "\u30AF\u30EA\u30C3\u30D7\u30DC\u30FC\u30C9\u306B\u30A2\u30AF\u30BB\u30B9\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u4EE3\u308F\u308A\u306B Export \u2192 Save Markdown (.md) \u3092\u4F7F\u7528\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "toast.exportSaved": "{filename}\uFF08{sizeKb} KB\uFF09\u3092 {outputPath} \u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F",
  "toast.exportSavedTruncated": "{filename}\uFF08{sizeKb} KB\uFF09\u3092 ...{tail} \u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F",
  "settings.postTurn": "\u30BF\u30FC\u30F3\u7D42\u4E86\u6642\uFF1A",
  "settings.modeOff": "\u30AA\u30D5",
  "settings.modeNudge": "\u901A\u77E5",
  "settings.modeAutoDraft": "\u81EA\u52D5\u4E0B\u66F8\u304D",
  "settings.minLogicFiles": "\u30ED\u30B8\u30C3\u30AF\u30D5\u30A1\u30A4\u30EB\u306E\u6700\u5C0F\u6570\uFF1A",
  "settings.decisions": "\u6C7A\u5B9A\uFF1A",
  "settings.onDemand": "\u30AA\u30F3\u30C7\u30DE\u30F3\u30C9",
  "settings.liveLoop": "\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7",
  "settings.decisionTrackingTitle": "\u300C\u30C1\u30E3\u30C3\u30C8\u3067\u30EC\u30D3\u30E5\u30FC\u300D\u306E\u5B9F\u884C\u6642\u3060\u3051\u6C7A\u5B9A\u3092\u8A18\u9332\u3059\u308B\u304B\uFF08\u30AA\u30F3\u30C7\u30DE\u30F3\u30C9\uFF09\u3001\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u306E\u6307\u793A\u306B\u5F93\u3063\u3066\u30BB\u30C3\u30B7\u30E7\u30F3\u4E2D\u306B\u8A18\u9332\u3059\u308B\u304B\uFF08\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7\uFF09\u3092\u9078\u629E\u3057\u307E\u3059",
  "settings.decisionsHint": "\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\uFF08Small Model\uFF09\u306F git diff \u306E\u307F\u3092\u8AAD\u307F\u53D6\u308B\u305F\u3081\u3001\u6C7A\u5B9A\u3092\u8A18\u9332\u3067\u304D\u307E\u305B\u3093\u3002\u300C\u30C1\u30E3\u30C3\u30C8\u3067\u30EC\u30D3\u30E5\u30FC\u300D\u307E\u305F\u306F\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7\u3092\u4F7F\u7528\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "settings.done": "\u5B8C\u4E86",
  "settings.language": "\u8A00\u8A9E",
  "settings.localeAuto": "\u81EA\u52D5",
  "settings.button": "\u8A2D\u5B9A",
  "settings.title": "\u30BF\u30FC\u30F3\u7D42\u4E86\u6642\u306E\u30EC\u30D3\u30E5\u30FC\u81EA\u52D5\u5316\u3068\u30E9\u30A4\u30D6\u30EB\u30FC\u30D7\u306B\u3088\u308B\u6C7A\u5B9A\u306E\u8A18\u9332\u3092\u8A2D\u5B9A",
  "export.title": "\u30EC\u30D3\u30E5\u30FC\u3092 Markdown \u307E\u305F\u306F\u5358\u4F53\u3067\u52D5\u4F5C\u3059\u308B\u5BFE\u8A71\u578B HTML \u3068\u3057\u3066\u30A8\u30AF\u30B9\u30DD\u30FC\u30C8",
  "export.button": "\u30A8\u30AF\u30B9\u30DD\u30FC\u30C8",
  "export.saving": "\u4FDD\u5B58\u4E2D\u2026",
  "export.copyMarkdown": "Markdown \u3092\u30B3\u30D4\u30FC",
  "export.copyMarkdownDesc": "PR / MR \u306E\u8AAC\u660E\u3084\u30B3\u30E1\u30F3\u30C8\u306B\u8CBC\u308A\u4ED8\u3051\u3089\u308C\u307E\u3059",
  "export.saveMarkdown": "Markdown \u3092\u4FDD\u5B58 (.md)",
  "export.saveMarkdownDesc": "Whiteboard \u306E exports/ \u306B\u4FDD\u5B58\u3057\u307E\u3059\u3002\u4FDD\u5B58\u5148\u306E\u30D1\u30B9\u3092\u30B3\u30D4\u30FC\u3067\u304D\u307E\u3059",
  "export.saveHtml": "\u5BFE\u8A71\u578B HTML \u3092\u4FDD\u5B58 (.html)",
  "export.saveHtmlDesc": "PR / MR \u306E\u6210\u679C\u7269\u3068\u3057\u3066\u4F7F\u3048\u308B\u5358\u4F53\u30D3\u30E5\u30FC\u30A2\u30FC\u3092 exports/ \u306B\u4FDD\u5B58\u3057\u307E\u3059",
  "review.backToReviews": "\u2190 \u30EC\u30D3\u30E5\u30FC\u4E00\u89A7",
  "review.switchProjectTitle": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3092\u5207\u308A\u66FF\u3048",
  "review.staleTitle": "\u8A18\u9332\u6642\u306E HEAD {recorded} \u2192 \u73FE\u5728\u306E {current}\u3002\u30AF\u30EA\u30C3\u30AF\u3059\u308B\u3068\u66F4\u65B0\u7528\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u4F5C\u6210\u3057\u307E\u3059\u3002",
  "review.staleRefreshCount": "\u66F4\u65B0\u304C\u5FC5\u8981 (+{count}) \u2022 \u66F4\u65B0",
  "review.staleRefresh": "\u66F4\u65B0\u304C\u5FC5\u8981 \u2022 \u66F4\u65B0",
  "review.viewModeTitle": "\u30B9\u30A4\u30E0\u30EC\u30FC\u30F3\u8868\u793A\u3068\u30B0\u30E9\u30D5\u8868\u793A\u3092\u5207\u308A\u66FF\u3048",
  "review.viewSwimlane": "\u30B9\u30A4\u30E0\u30EC\u30FC\u30F3",
  "review.viewGraph": "\u30B0\u30E9\u30D5",
  "review.densityTitle": "\u56F3\u306E\u8981\u7D20\u9593\u306E\u4F59\u767D\u3092\u5207\u308A\u66FF\u3048",
  "review.densityCompact": "\u72ED\u3081",
  "review.densityWide": "\u5E83\u3081",
  "review.tabCanvas": "\u30AD\u30E3\u30F3\u30D0\u30B9",
  "review.tabWalkthrough": "\u30B9\u30C6\u30C3\u30D7\u89E3\u8AAC",
  "review.tabDiff": "\u5DEE\u5206\uFF08{count}\uFF09",
  "review.tabDecisions": "\u6C7A\u5B9A\uFF08{count}\uFF09",
  "review.autonomousCount": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u3088\u308B\u81EA\u4E3B\u6C7A\u5B9A\uFF1A{count}\u4EF6",
  "review.drawerToggleTitleHide": "\u56F3\u3092\u5168\u5E45\u306B\u62E1\u5927",
  "review.drawerToggleTitleShow": "\u30B5\u30A4\u30C9\u30D1\u30CD\u30EB\u3092\u8868\u793A",
  "review.hideDrawer": "\u30D1\u30CD\u30EB\u3092\u96A0\u3059",
  "review.showDrawer": "\u30D1\u30CD\u30EB\u3092\u8868\u793A",
  "list.openProjectHint": "Whiteboard \u306E\u30EC\u30D3\u30E5\u30FC\u3092\u898B\u308B\u306B\u306F\u3001\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3092\u958B\u3044\u3066\u304F\u3060\u3055\u3044\u3002",
  "list.emptyTitle": "\u3053\u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306B\u306F\u307E\u3060\u30EC\u30D3\u30E5\u30FC\u304C\u3042\u308A\u307E\u305B\u3093",
  "list.emptyHint": "\u30D6\u30E9\u30F3\u30C1\u306E\u5909\u66F4\u3092 Whiteboard \u306E\u30EC\u30D3\u30E5\u30FC\u3067\u56F3\u89E3\u3059\u308B\u3088\u3046\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u4F9D\u983C\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "list.explainChanges": "Whiteboard \u3067\u5909\u66F4\u3092\u8AAC\u660E",
  "list.explainPrefix": "\u8AAC\u660E",
  "list.diagrams_one": "\u56F3{count}\u4EF6",
  "list.diagrams_many": "\u56F3{count}\u4EF6",
  "list.decisions_one": "\u6C7A\u5B9A{count}\u4EF6",
  "list.decisions_many": "\u6C7A\u5B9A{count}\u4EF6",
  "list.explainPlaceholder": "\u8AAC\u660E\u3059\u308B\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u3092\u5165\u529B\u2026",
  "list.explainButton": "\u8AAC\u660E",
  "tags.viewByProject": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u5225",
  "tags.viewByTags": "\u30BF\u30B0\u5225",
  "tags.viewToggleTitle": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u8868\u793A\u3068\u30BF\u30B0\u8868\u793A\u3092\u5207\u308A\u66FF\u3048",
  "tags.groupBy": "\u30B0\u30EB\u30FC\u30D7\u5316",
  "tags.groupAuto": "\u81EA\u52D5",
  "tags.groupHint": '\u81EA\u52D5\u3067\u306F "task" \u304C\u3042\u308C\u3070 task \u3067\u30B0\u30EB\u30FC\u30D7\u5316\u3057\u3001\u306A\u3051\u308C\u3070\u30BF\u30B0\u4ED8\u304D\u30EC\u30D3\u30E5\u30FC\u304C\u6700\u3082\u591A\u3044\u7A2E\u985E\u3092\u9078\u3073\u307E\u3059\u3002\u9078\u629E\u3057\u305F\u7A2E\u985E\u306E\u30BF\u30B0\u304C\u306A\u3044\u30EC\u30D3\u30E5\u30FC\u306F\u300C\u672A\u5272\u308A\u5F53\u3066\u300D\u306B\u8868\u793A\u3055\u308C\u307E\u3059\u3002',
  "tags.currentOnly": "\u73FE\u5728\u306E {tag} \u306E\u307F",
  "tags.currentTitle": "\u73FE\u5728\u306E\u30C7\u30A3\u30EC\u30AF\u30C8\u30EA\u306E\u65E2\u5B9A\u30BF\u30B0\u304C\u4ED8\u3044\u305F\u30EC\u30D3\u30E5\u30FC\u306E\u307F\u8868\u793A",
  "tags.currentBadge": "\u25CF \u73FE\u5728",
  "tags.unassigned": "\u672A\u5272\u308A\u5F53\u3066 {kind}\uFF08{count}\uFF09",
  "tags.unassignedNote": "{kind} \u30BF\u30B0\u306E\u306A\u3044\u30EC\u30D3\u30E5\u30FC",
  "tags.unassignedAll": "\u672A\u5272\u308A\u5F53\u3066\uFF08{count}\uFF09",
  "tags.unassignedAllNote": "\u30BF\u30B0\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002\u30AB\u30FC\u30C9\u306E \uFF0B \u3067\u30BF\u30B0\u3092\u8FFD\u52A0\u3059\u308B\u3068\u3001\u30EC\u30D3\u30E5\u30FC\u304C\u81EA\u52D5\u7684\u306B\u30BF\u30B0\u5225\u306B\u30B0\u30EB\u30FC\u30D7\u5316\u3055\u308C\u307E\u3059\u3002",
  "tags.groupStats": "\u30EC\u30D3\u30E5\u30FC {count} \u4EF6 \xB7 {projects} \u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306B\u307E\u305F\u304C\u308B",
  "tags.groupStatsCount": "\u30EC\u30D3\u30E5\u30FC {count} \u4EF6",
  "tags.filtering": "\u7D5E\u308A\u8FBC\u307F:",
  "tags.clearFilter": "\u7D5E\u308A\u8FBC\u307F\u3092\u89E3\u9664",
  "tags.clearAll": "\u7D5E\u308A\u8FBC\u307F\u3068\u691C\u7D22\u3092\u30AF\u30EA\u30A2",
  "tags.emptyTitle": "\u4E00\u81F4\u3059\u308B\u30EC\u30D3\u30E5\u30FC\u304C\u3042\u308A\u307E\u305B\u3093",
  "tags.emptySub": "\u73FE\u5728\u306E\u30BF\u30B0\u7D5E\u308A\u8FBC\u307F\u3001\u691C\u7D22\u8A9E\u3001\u307E\u305F\u306F\u300C\u73FE\u5728\u306E\u307F\u300D\u7D5E\u308A\u8FBC\u307F\u306B\u4E00\u81F4\u3059\u308B\u30EC\u30D3\u30E5\u30FC\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u30AF\u30EA\u30A2\u3057\u3066\u307F\u3066\u304F\u3060\u3055\u3044\u3002",
  "tags.emptyNoTags": "\u30BF\u30B0\u4ED8\u304D\u30EC\u30D3\u30E5\u30FC\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093",
  "tags.emptyNoTagsHint": "\u30BF\u30B0\u4ED8\u304D\u306E\u30EC\u30D3\u30E5\u30FC\u3092\u4F5C\u6210\u3059\u308B\u304B\u3001\u4F5C\u6210\u5F8C\u306B\u30BF\u30B0\u5225\u8868\u793A\u304B\u3089\u30BF\u30B0\u3092\u8FFD\u52A0\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "tags.loadFailed": "\u30EC\u30D3\u30E5\u30FC\u306E\u8AAD\u307F\u8FBC\u307F\u306B\u5931\u6557\u3057\u307E\u3057\u305F\uFF1A{error}",
  "tags.searchPlaceholder": "\u30BF\u30A4\u30C8\u30EB\u3092\u691C\u7D22\u2026",
  "tags.addPlaceholder": "kind:value\u3001Enter \u3067\u8FFD\u52A0",
  "tags.addButton": "\u8FFD\u52A0",
  "tags.addHint": "\u5C0F\u6587\u5B57\u306E\u7A2E\u985E + \u30B3\u30ED\u30F3 + \u5024\u3001\u4F8B\uFF1Apr:12, repo:demo",
  "tags.invalidFormat": "\u5F62\u5F0F\u304C\u7121\u52B9\u3067\u3059\uFF1Akind:value \u306E\u5F62\u5F0F\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "tags.duplicate": "\u3053\u306E\u30BF\u30B0\u306F\u65E2\u306B\u5B58\u5728\u3057\u307E\u3059\u3002",
  "tags.limit": "1 \u3064\u306E\u30EC\u30D3\u30E5\u30FC\u306B\u4ED8\u3051\u3089\u308C\u308B\u30BF\u30B0\u306F\u6700\u5927 {max} \u500B\u3067\u3059\u3002",
  "tags.saved": "\u4FDD\u5B58\u6E08\u307F",
  "tags.saveFailed": "\u30BF\u30B0\u306E\u4FDD\u5B58\u306B\u5931\u6557\u3057\u307E\u3057\u305F\uFF1A{error}",
  "tags.removeTitle": "\u30BF\u30B0 {tag} \u3092\u524A\u9664",
  "tags.noTagsOnReview": "\u30BF\u30B0\u306A\u3057",
  "tags.reviewsPane": "\u30EC\u30D3\u30E5\u30FC\u4E00\u89A7",
  "tags.collapseList": "\u30EA\u30B9\u30C8\u3092\u6298\u308A\u305F\u305F\u3080",
  "tags.expandList": "\u30EA\u30B9\u30C8\u3092\u5C55\u958B",
  "tags.collapseGroup": "\u30B0\u30EB\u30FC\u30D7\u3092\u6298\u308A\u305F\u305F\u3080",
  "tags.expandGroup": "\u30B0\u30EB\u30FC\u30D7\u3092\u5C55\u958B",
  "tags.loading": "\u30EC\u30D3\u30E5\u30FC\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
  "tags.projectPill": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8:",
  "explain.placeholder": "\u3069\u306E\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u3092\u56F3\u306B\u3057\u307E\u3059\u304B\uFF1F\uFF08\u4F8B\uFF1A\u300C\u30B3\u30B9\u30C8\u30BB\u30F3\u30BF\u30FC\u306E\u5F15\u304D\u7D99\u304E\u30D5\u30ED\u30FC\u300D\uFF09",
  "explain.draftPrompt": "\u30D7\u30ED\u30F3\u30D7\u30C8\u3092\u4F5C\u6210",
  "explain.cancel": "\u30AD\u30E3\u30F3\u30BB\u30EB",
  "explain.explainFlow": "\u30D5\u30ED\u30FC\u3092\u8AAC\u660E",
  "explain.quickDraftTitle": "OpenChamber \u306E Small Model \u3067 git diff \u304B\u3089\u30EC\u30D3\u30E5\u30FC\u306E\u4E0B\u66F8\u304D\u3092\u4F5C\u6210\u3057\u307E\u3059\uFF08git diff \u306E\u307F\u304C\u5BFE\u8C61\u306E\u305F\u3081\u3001\u30C1\u30E3\u30C3\u30C8\u3067\u306E\u6C7A\u5B9A\u306F\u8A18\u9332\u3055\u308C\u307E\u305B\u3093\uFF09",
  "explain.drafting": "\u4E0B\u66F8\u304D\u4E2D\u2026",
  "explain.quickDraft": "\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D",
  "explain.reviewInChat": "\u30C1\u30E3\u30C3\u30C8\u3067\u30EC\u30D3\u30E5\u30FC",
  "explain.muteTitle": "\u3053\u306E\u30B3\u30DF\u30C3\u30C8\u306E\u901A\u77E5\u306E\u5F37\u8ABF\u8868\u793A\u3092\u30AA\u30D5\u306B\u3059\u308B",
  "explain.mute": "\u30DF\u30E5\u30FC\u30C8",
  "canvas.noDiagrams": "\u3053\u306E\u30EC\u30D3\u30E5\u30FC\u306B\u306F\u307E\u3060\u56F3\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
  "canvas.noDiagramsTitle": "Whiteboard \u306B\u306F\u307E\u3060\u56F3\u304C\u3042\u308A\u307E\u305B\u3093",
  "canvas.noDiagramsTitleFor": "{project} \u306B\u306F\u307E\u3060 Whiteboard \u306E\u56F3\u304C\u3042\u308A\u307E\u305B\u3093",
  "canvas.emptyHint": "OpenCode \u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u3001\u4EFB\u610F\u306E\u30D6\u30E9\u30F3\u30C1\u306E\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u306E\u8AAC\u660E\u3084\u3001\u30B3\u30FC\u30C9\u306B\u7D10\u3065\u3044\u305F\u56F3\u3092\u4F7F\u3063\u305F\u30D6\u30E9\u30F3\u30C1\u306E\u5909\u66F4\u30EC\u30D3\u30E5\u30FC\u3092\u4F9D\u983C\u3067\u304D\u307E\u3059\u3002",
  "canvas.openWorkspaceHint": "Whiteboard \u306E\u30EC\u30D3\u30E5\u30FC\u3092\u898B\u308B\u306B\u306F\u3001OpenChamber \u3067\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u30EF\u30FC\u30AF\u30B9\u30DA\u30FC\u30B9\u3092\u958B\u3044\u3066\u304F\u3060\u3055\u3044\u3002",
  "canvas.explainPlaceholder": "\u8AAC\u660E\u3059\u308B\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u3092\u5165\u529B\u2026\uFF08\u4F8B\uFF1A\u300C\u5F15\u304D\u7D99\u304E\u30C0\u30A4\u30A2\u30ED\u30B0\u300D\uFF09",
  "canvas.explainDataFlow": "\u30C7\u30FC\u30BF\u30D5\u30ED\u30FC\u3092\u8AAC\u660E",
  "canvas.quickDraftTitle": "OpenChamber \u306E Small Model \u3067\u30EC\u30D3\u30E5\u30FC\u306E\u4E0B\u66F8\u304D\u3092\u76F4\u63A5\u4F5C\u6210\u3057\u307E\u3059\uFF08git diff \u306E\u307F\u304C\u5BFE\u8C61\u306E\u305F\u3081\u3001\u30C1\u30E3\u30C3\u30C8\u3067\u306E\u6C7A\u5B9A\u306F\u8A18\u9332\u3055\u308C\u307E\u305B\u3093\uFF09",
  "canvas.draftingReview": "\u30EC\u30D3\u30E5\u30FC\u306E\u4E0B\u66F8\u304D\u4E2D\u2026",
  "canvas.quickDraftSmallModel": "\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\uFF08Small Model\uFF09",
  "canvas.reviewBranchDiffChat": "\u30D6\u30E9\u30F3\u30C1\u5DEE\u5206\u3092\u30EC\u30D3\u30E5\u30FC\uFF08\u30C1\u30E3\u30C3\u30C8\uFF09",
  "canvas.resizeTitle": "\u30C9\u30E9\u30C3\u30B0\u3057\u3066\u30AD\u30E3\u30F3\u30D0\u30B9\u3068\u30D1\u30CD\u30EB\u306E\u30B5\u30A4\u30BA\u3092\u8ABF\u6574",
  "canvas.layoutFailed": "\u56F3\u3092\u914D\u7F6E\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\uFF1A{message}",
  "canvas.prev": "\u524D\u3078",
  "canvas.next": "\u6B21\u3078",
  "canvas.start": "\u958B\u59CB",
  "canvas.reset": "\u30EA\u30BB\u30C3\u30C8",
  "canvas.walkthroughSteps": "\u30B9\u30C6\u30C3\u30D7\u89E3\u8AAC\uFF08\u5168{count}\u30B9\u30C6\u30C3\u30D7\uFF09",
  "canvas.stepProgress": "\u30B9\u30C6\u30C3\u30D7 {index}/{total}",
  "canvas.stepProgressLabel": "\u30B9\u30C6\u30C3\u30D7 {index}/{total}\uFF1A{label}",
  "canvas.stepLabel": "\u30B9\u30C6\u30C3\u30D7 {n}",
  "canvas.askAgent": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u8CEA\u554F",
  "canvas.askAgentTitle": "\u3053\u306E\u30CE\u30FC\u30C9\u306B\u3064\u3044\u3066 OpenCode \u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u8CEA\u554F",
  "canvas.sequenceNoParticipants": "\u3053\u306E\u30B7\u30FC\u30B1\u30F3\u30B9\u56F3\u306B\u306F\u307E\u3060\u53C2\u52A0\u8005\u304C\u3044\u307E\u305B\u3093\u3002",
  "canvas.sequenceNoMessages": "\u3053\u306E\u30B7\u30FC\u30B1\u30F3\u30B9\u56F3\u306B\u306F\u307E\u3060\u30E1\u30C3\u30BB\u30FC\u30B8\u304C\u8A18\u9332\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002",
  "nodeKind.service": "\u30B5\u30FC\u30D3\u30B9",
  "nodeKind.component": "\u30B3\u30F3\u30DD\u30FC\u30CD\u30F3\u30C8",
  "nodeKind.database": "\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9",
  "nodeKind.actor": "\u30A2\u30AF\u30BF\u30FC",
  "nodeKind.function": "\u95A2\u6570",
  "nodeKind.entity": "\u30A8\u30F3\u30C6\u30A3\u30C6\u30A3",
  "changeStatus.added": "\u8FFD\u52A0",
  "changeStatus.modified": "\u5909\u66F4",
  "changeStatus.deleted": "\u524A\u9664",
  "changeStatus.unchanged": "\u5909\u66F4\u306A\u3057",
  "severity.security": "\u30BB\u30AD\u30E5\u30EA\u30C6\u30A3",
  "severity.breaking": "\u7834\u58CA\u7684\u5909\u66F4",
  "severity.warning": "\u8B66\u544A",
  "severity.info": "\u6CE8\u8A18",
  "category.logic": "\u30ED\u30B8\u30C3\u30AF",
  "category.test": "\u30C6\u30B9\u30C8",
  "category.docs": "\u30C9\u30AD\u30E5\u30E1\u30F3\u30C8",
  "category.config": "\u8A2D\u5B9A",
  "category.generated": "\u81EA\u52D5\u751F\u6210",
  "importance.high": "\u9AD8",
  "importance.medium": "\u4E2D",
  "importance.low": "\u4F4E",
  "autonomy.agent-autonomous": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u81EA\u4E3B\u6C7A\u5B9A",
  "autonomy.user-directed": "\u30E6\u30FC\u30B6\u30FC\u306E\u6307\u793A",
  "diff.verifiedCount": "\u78BA\u8A8D\u6E08\u307F\u306E\u30ED\u30B8\u30C3\u30AF\u30D5\u30A1\u30A4\u30EB\uFF1A{verified}/{total}",
  "diff.foldedNonLogic": "\u30ED\u30B8\u30C3\u30AF\u4EE5\u5916\u306E{count}\u4EF6\u3092\u6298\u308A\u305F\u305F\u307F",
  "diff.unexplainedCount": "\u8AAC\u660E\u306A\u3057\uFF1A{count}\u4EF6",
  "diff.verifyLogic": "\u30ED\u30B8\u30C3\u30AF\u3092\u78BA\u8A8D",
  "diff.reset": "\u30EA\u30BB\u30C3\u30C8",
  "diff.lensesLabel": "\u89B3\u70B9",
  "diff.lensAll": "\u3059\u3079\u3066\uFF08{count}\uFF09",
  "diff.filterAll": "\u3059\u3079\u3066",
  "diff.filterLogic": "\u30ED\u30B8\u30C3\u30AF\u306E\u307F",
  "diff.filterUnexplained": "\u8AAC\u660E\u306A\u3057",
  "diff.filterTests": "\u30C6\u30B9\u30C8",
  "diff.filterDocs": "\u30C9\u30AD\u30E5\u30E1\u30F3\u30C8",
  "diff.filterOther": "\u305D\u306E\u4ED6",
  "diff.searchPlaceholder": "\u30D5\u30A1\u30A4\u30EB\u307E\u305F\u306F\u30B7\u30F3\u30DC\u30EB\u3067\u7D5E\u308A\u8FBC\u307F (/)",
  "diff.loading": "git diff \u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
  "diff.emptyNoChanges": "\u6BD4\u8F03\u3057\u305F\u30D6\u30E9\u30F3\u30C1\u9593\u306B\u30D5\u30A1\u30A4\u30EB\u306E\u5909\u66F4\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "diff.emptyNoMatch": "\u9078\u629E\u3057\u305F\u6761\u4EF6\u306B\u4E00\u81F4\u3059\u308B\u5909\u66F4\u30D5\u30A1\u30A4\u30EB\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "diff.verifiedTitleOn": "\u78BA\u8A8D\u6E08\u307F\uFF08\u30AF\u30EA\u30C3\u30AF\u3067\u89E3\u9664\uFF09",
  "diff.verifiedTitleOff": "\u30D5\u30A1\u30A4\u30EB\u3092\u78BA\u8A8D\u6E08\u307F\u306B\u3059\u308B",
  "diff.highlightTitle": "\u3053\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u53C2\u7167\u3059\u308B\u56F3\u306E\u30CE\u30FC\u30C9\u3068\u30A8\u30C3\u30B8\u3092\u5F37\u8ABF\u8868\u793A",
  "diff.canvas": "\u30AD\u30E3\u30F3\u30D0\u30B9",
  "diff.unexplainedTitle": "\u5909\u66F4\u3055\u308C\u305F\u30ED\u30B8\u30C3\u30AF\u30D5\u30A1\u30A4\u30EB\u3078\u306E\u53C2\u7167\u304C\u3001\u56F3\u3001\u6C7A\u5B9A\u3001\u7591\u4F3C\u30B3\u30FC\u30C9\u306E\u8981\u7D04\u306E\u3044\u305A\u308C\u306B\u3082\u3042\u308A\u307E\u305B\u3093",
  "diff.unexplainedBadge": "\u8AAC\u660E\u306A\u3057",
  "diff.overrides_one": "\u8981\u7D04{count}\u4EF6",
  "diff.overrides_many": "\u8981\u7D04{count}\u4EF6",
  "diff.notReferenced": "\u56F3\u306E\u30CE\u30FC\u30C9\u3001\u30A8\u30C3\u30B8\u3001\u6C7A\u5B9A\u306E\u3044\u305A\u308C\u304B\u3089\u3082\u53C2\u7167\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002",
  "diff.symbolTitle": "{kind} {symbol}\uFF08{start}\uFF5E{end}\u884C\u3001{source}\uFF09",
  "diff.pseudocodeSummary": "\u7591\u4F3C\u30B3\u30FC\u30C9\u306E\u8981\u7D04",
  "diff.resummarizeTitle": "OpenChamber \u306E Small Model \u3067\u7591\u4F3C\u30B3\u30FC\u30C9\u306E\u8981\u7D04\u3092\u518D\u4F5C\u6210",
  "diff.summarizing": "\u8981\u7D04\u4E2D\u2026",
  "diff.resummarize": "\u518D\u8981\u7D04",
  "diff.hideRawDiff": "\u5143\u306E\u5DEE\u5206\u3092\u96A0\u3059",
  "diff.showRawDiff": "\u5143\u306E\u5DEE\u5206\u3092\u8868\u793A",
  "diff.noPseudocode": "\u7591\u4F3C\u30B3\u30FC\u30C9\u306E\u8981\u7D04\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",
  "diff.summarizeTitle": "OpenChamber \u306E Small Model \u3067\u5909\u66F4\u3055\u308C\u305F\u95A2\u6570\u3084\u5DEE\u5206\u30D6\u30ED\u30C3\u30AF\u3092\u8981\u7D04",
  "diff.summarizeSmallModel": "\u8981\u7D04\uFF08Small Model\uFF09",
  "diff.binaryOrEmpty": "\u30D0\u30A4\u30CA\u30EA\u307E\u305F\u306F\u7A7A\u306E\u5DEE\u5206\uFF08{status}\uFF09",
  "decisions.all": "\u3059\u3079\u3066",
  "decisions.agentAutonomous": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u81EA\u4E3B\u6C7A\u5B9A",
  "decisions.userDirected": "\u30E6\u30FC\u30B6\u30FC\u306E\u6307\u793A",
  "decisions.emptyHint": "\u3053\u306E\u30EC\u30D3\u30E5\u30FC\u306B\u306F\u307E\u3060\u6C7A\u5B9A\u304C\u8A18\u9332\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u30AF\u30A4\u30C3\u30AF\u4E0B\u66F8\u304D\uFF08Small Model\uFF09\u306F git diff \u306E\u307F\u3092\u8AAD\u307F\u53D6\u308B\u305F\u3081\u3001\u6C7A\u5B9A\u3092\u8A18\u9332\u3067\u304D\u307E\u305B\u3093\u3002\u30B3\u30FC\u30C7\u30A3\u30F3\u30B0\u30BB\u30C3\u30B7\u30E7\u30F3\u3067\u300C\u30C1\u30E3\u30C3\u30C8\u3067\u30EC\u30D3\u30E5\u30FC\u300D\u3092\u5B9F\u884C\u3059\u308B\u304B\u3001Settings \u2192 Decisions: Live Loop \u3092\u6709\u52B9\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C whiteboard_add_decision \u3092\u4F7F\u3044\u3001\u81EA\u4E3B\u6C7A\u5B9A\u3068\u30E6\u30FC\u30B6\u30FC\u306E\u6307\u793A\u306B\u3088\u308B\u6C7A\u5B9A\u3092\u533A\u5225\u3057\u3066\u8A18\u9332\u3057\u307E\u3059\u3002",
  "decisions.emptyFilter": "\u3053\u306E\u6761\u4EF6\u306B\u4E00\u81F4\u3059\u308B\u6C7A\u5B9A\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "decisions.alternatives": "\u691C\u8A0E\u3057\u305F\u4EE3\u66FF\u6848\uFF1A",
  "decisions.askAgent": "\u3053\u306E\u6C7A\u5B9A\u306B\u3064\u3044\u3066\u8CEA\u554F",
  "flow.overview": "\u6982\u8981",
  "flow.steps": "\u30D5\u30ED\u30FC\u306E\u30B9\u30C6\u30C3\u30D7\uFF08{count}\uFF09",
  "flow.anchoredComponents": "\u30B3\u30FC\u30C9\u306B\u7D10\u3065\u304F\u30B3\u30F3\u30DD\u30FC\u30CD\u30F3\u30C8\uFF08{count}\uFF09",
  "snippet.anchoredCode": "\u53C2\u7167\u5148\u306E\u30B3\u30FC\u30C9",
  "snippet.viewInDiff": "\u5DEE\u5206\u3067\u8868\u793A",
  "snippet.close": "\u9589\u3058\u308B",
  "snippet.loading": "\u30B3\u30FC\u30C9\u306E\u629C\u7C8B\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
  "callouts.title": "\u6CE8\u76EE\u70B9\u3068\u30EA\u30B9\u30AF\uFF08{n}\uFF09",
  "md.title": "# Whiteboard \u30EC\u30D3\u30E5\u30FC\uFF1A{summary}",
  "md.scope": "- **\u5BFE\u8C61\u7BC4\u56F2\uFF1A** {scope}{shaNote}",
  "md.reviewId": "- **\u30EC\u30D3\u30E5\u30FC ID\uFF1A** `{id}`",
  "md.updated": "- **\u66F4\u65B0\u65E5\u6642\uFF1A** {updatedAt}",
  "md.parentReview": "- **\u30B9\u30BF\u30C3\u30AF\u306E\u89AA\u30EC\u30D3\u30E5\u30FC\uFF1A** `{parentId}`",
  "md.calloutsHeading": "## \u6CE8\u76EE\u70B9\u3068\u30EA\u30B9\u30AF",
  "md.diagramsHeading": "## \u56F3",
  "md.decisionsHeading": "## \u6C7A\u5B9A",
  "md.changedFilesHeading": "## \u5909\u66F4\u30D5\u30A1\u30A4\u30EB",
  "md.otherChangedFilesHeading": "### \u305D\u306E\u4ED6\u306E\u5909\u66F4\u30D5\u30A1\u30A4\u30EB",
  "md.tableHeader": "| \u30D5\u30A1\u30A4\u30EB | \u5206\u985E | \u5DEE\u5206 |",
  "md.rationale": "\u7406\u7531\uFF1A{text}",
  "md.alternatives": "\u691C\u8A0E\u3057\u305F\u4EE3\u66FF\u6848\uFF1A{text}",
  "md.explainFlow": "\u30D5\u30ED\u30FC\u3092\u8AAC\u660E",
  "md.step": "\u30B9\u30C6\u30C3\u30D7",
  "wb.untitled": "Whiteboard \u30EC\u30D3\u30E5\u30FC",
  "wb.explainFlow": "\u30D5\u30ED\u30FC\u3092\u8AAC\u660E",
  "wb.updated": "\u66F4\u65B0\uFF1A{time} UTC",
  "wb.toggleTheme": "\u30C6\u30FC\u30DE\u5207\u66FF",
  "wb.filesSummary": "{files}\u30D5\u30A1\u30A4\u30EB\uFF08\u3046\u3061\u30ED\u30B8\u30C3\u30AF{logic}\u4EF6\u3001+{add}/-{del}\uFF09",
  "wb.calloutsCount": "\u6CE8\u76EE\u70B9{count}\u4EF6",
  "wb.decisionsCount": "\u6C7A\u5B9A{count}\u4EF6",
  "wb.sessionReviewed": "\u3053\u306E\u30BB\u30C3\u30B7\u30E7\u30F3\u3067\u78BA\u8A8D\u6E08\u307F\uFF1A\u30ED\u30B8\u30C3\u30AF {verified}/{total}\u4EF6",
  "wb.unexplainedFilter": "\u8AAC\u660E\u306A\u3057\uFF08{count}\uFF09",
  "wb.diagramTab": "{title}\uFF08{type}\uFF09",
  "wb.zoomOut": "\u7E2E\u5C0F -",
  "wb.fit": "\u5168\u4F53\u8868\u793A\uFF08{percent}%\uFF09",
  "wb.zoomIn": "\u62E1\u5927 +",
  "wb.selectedAnchor": "\u9078\u629E\u4E2D\u306E\u30A2\u30F3\u30AB\u30FC\uFF1A{anchor}",
  "wb.clear": "\u30AF\u30EA\u30A2",
  "wb.calloutsTitle": "\u6CE8\u76EE\u70B9\u3068\u30EA\u30B9\u30AF\uFF08{count}\uFF09",
  "wb.severity.security": "\u30BB\u30AD\u30E5\u30EA\u30C6\u30A3",
  "wb.severity.breaking": "\u7834\u58CA\u7684\u5909\u66F4",
  "wb.severity.warning": "\u8B66\u544A",
  "wb.severity.info": "\u60C5\u5831",
  "wb.decisionsTitle": "\u6C7A\u5B9A\u30ED\u30B0\uFF08{count}\uFF09",
  "wb.decisionsAll": "\u3059\u3079\u3066\uFF08{count}\uFF09",
  "wb.autonomyAgentTab": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u81EA\u4E3B\u6C7A\u5B9A",
  "wb.autonomyUserTab": "\u30E6\u30FC\u30B6\u30FC\u306E\u6307\u793A",
  "wb.autonomy.agent-autonomous": "\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u81EA\u4E3B\u6C7A\u5B9A",
  "wb.autonomy.user-directed": "\u30E6\u30FC\u30B6\u30FC\u306E\u6307\u793A",
  "wb.alternatives": "\u691C\u8A0E\u3057\u305F\u4EE3\u66FF\u6848\uFF1A",
  "wb.changedFilesTitle": "\u5909\u66F4\u30D5\u30A1\u30A4\u30EB\uFF08{count}\uFF09",
  "wb.searchPlaceholder": "\u30D5\u30A1\u30A4\u30EB\u307E\u305F\u306F\u30B7\u30F3\u30DC\u30EB\u3067\u7D5E\u308A\u8FBC\u307F (/)",
  "wb.lenses": "\u89B3\u70B9\uFF1A",
  "wb.all": "\u3059\u3079\u3066",
  "wb.filesAll": "\u3059\u3079\u3066\uFF08{count}\uFF09",
  "wb.filterLogic": "\u30ED\u30B8\u30C3\u30AF\u306E\u307F",
  "wb.filterTests": "\u30C6\u30B9\u30C8",
  "wb.filterDocs": "\u30C9\u30AD\u30E5\u30E1\u30F3\u30C8",
  "wb.noMatch": "\u73FE\u5728\u306E\u6761\u4EF6\u306B\u4E00\u81F4\u3059\u308B\u30D5\u30A1\u30A4\u30EB\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  "wb.markReviewed": "\u3053\u306E\u30BB\u30C3\u30B7\u30E7\u30F3\u3067\u78BA\u8A8D\u6E08\u307F\u306B\u3059\u308B",
  "wb.unexplainedBadge": "\u8AAC\u660E\u306A\u3057",
  "wb.showSummary": "\u8981\u7D04\u3092\u8868\u793A",
  "wb.showRawDiff": "\u5143\u306E\u5DEE\u5206\u3092\u8868\u793A",
  "wb.importance.high": "\u9AD8",
  "wb.importance.medium": "\u4E2D",
  "wb.importance.low": "\u4F4E",
  "wb.nodeKind.service": "\u30B5\u30FC\u30D3\u30B9",
  "wb.nodeKind.component": "\u30B3\u30F3\u30DD\u30FC\u30CD\u30F3\u30C8",
  "wb.nodeKind.database": "\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9",
  "wb.nodeKind.actor": "\u30A2\u30AF\u30BF\u30FC",
  "wb.nodeKind.function": "\u95A2\u6570",
  "wb.nodeKind.entity": "\u30A8\u30F3\u30C6\u30A3\u30C6\u30A3",
  "wb.changeStatus.added": "\u8FFD\u52A0",
  "wb.changeStatus.modified": "\u5909\u66F4",
  "wb.changeStatus.deleted": "\u524A\u9664",
  "wb.changeStatus.unchanged": "\u5909\u66F4\u306A\u3057",
  "serviceClient.noService": "Whiteboard \u306E\u30ED\u30FC\u30AB\u30EB\u30B5\u30FC\u30D3\u30B9\u306F\u307E\u3060\u8A31\u53EF\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002Settings \u2192 Extensions \u3067\u6709\u52B9\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "serviceClient.disabled": "Whiteboard \u62E1\u5F35\u6A5F\u80FD\u306F Settings \u2192 Extensions \u3067\u7121\u52B9\u306B\u306A\u3063\u3066\u3044\u307E\u3059\u3002",
  "serviceClient.invalidJson": "\u30B5\u30FC\u30D3\u30B9\u304B\u3089\u7121\u52B9\u306A JSON \u304C\u8FD4\u3055\u308C\u307E\u3057\u305F\uFF08{status}\uFF09\u3002",
  "serviceClient.httpStatus": "\u30B5\u30FC\u30D3\u30B9\u304B\u3089 HTTP {status} \u304C\u8FD4\u3055\u308C\u307E\u3057\u305F",
  "serviceError.BODY_TOO_LARGE": "\u30EA\u30AF\u30A8\u30B9\u30C8\u672C\u6587\u304C\u5927\u304D\u3059\u304E\u307E\u3059\u3002",
  "serviceError.DIR_REQUIRED": '\u5FC5\u9808\u306E\u30AF\u30A8\u30EA\u30D1\u30E9\u30E1\u30FC\u30BF\u30FC "dir" \u304C\u3042\u308A\u307E\u305B\u3093\u3002',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30C7\u30A3\u30EC\u30AF\u30C8\u30EA\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\uFF1A{projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u6574\u6570\u30D1\u30E9\u30E1\u30FC\u30BF\u30FC "{value}" \u304C\u7121\u52B9\u3067\u3059\u3002',
  "serviceError.BODY_INVALID_JSON": "\u30EA\u30AF\u30A8\u30B9\u30C8\u672C\u6587\u306B\u306F\u6709\u52B9\u306A JSON \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "serviceError.BODY_NOT_OBJECT": "\u30EA\u30AF\u30A8\u30B9\u30C8\u672C\u6587\u306B\u306F JSON \u30AA\u30D6\u30B8\u30A7\u30AF\u30C8\u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" \u306B\u306F\u914D\u5217\u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002',
  "serviceError.UNAUTHORIZED": "\u8A8D\u8A3C\u3055\u308C\u3066\u3044\u307E\u305B\u3093",
  "serviceError.INVALID_SESSION_EVENT": "\u30BB\u30C3\u30B7\u30E7\u30F3\u30A4\u30D9\u30F3\u30C8\u306E\u30DA\u30A4\u30ED\u30FC\u30C9\u304C\u7121\u52B9\u3067\u3059\u3002",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking \u306B\u306F "on-demand" \u307E\u305F\u306F "live-loop" \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002',
  "serviceError.INVALID_BASE_REF": 'baseRef "{ref}" \u304C\u7121\u52B9\u3067\u3059\u3002',
  "serviceError.INVALID_HEAD_REF": 'headRef "{ref}" \u304C\u7121\u52B9\u3067\u3059\u3002',
  "serviceError.SUMMARY_REQUIRED": '\u30EC\u30D3\u30E5\u30FC\u306E "summary" \u306F\u5FC5\u9808\u3067\u3059\u3002',
  "serviceError.INVALID_REVIEW_ID": 'reviewId "{reviewId}" \u304C\u7121\u52B9\u3067\u3059\u3002',
  "serviceError.REVIEW_NOT_FOUND": '\u30EC\u30D3\u30E5\u30FC "{reviewId}" \u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3002',
  "serviceError.NO_VALID_OVERRIDES": "\u5DEE\u5206\u30D6\u30ED\u30C3\u30AF\u306B\u5BFE\u3059\u308B\u6709\u52B9\u306A\u4E0A\u66F8\u304D\u6307\u5B9A\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
  "serviceError.INVALID_EXPORT_FORMAT": 'format \u306B\u306F "html" \u307E\u305F\u306F "markdown" \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002',
  "serviceError.NOT_FOUND": "\u898B\u3064\u304B\u308A\u307E\u305B\u3093",
  "serviceError.INTERNAL_ERROR": "\u30B5\u30FC\u30D0\u30FC\u5185\u90E8\u30A8\u30E9\u30FC",
  "serviceError.INVALID_FILE_PATH": "\u30D5\u30A1\u30A4\u30EB\u306E\u76F8\u5BFE\u30D1\u30B9\u304C\u7121\u52B9\u3067\u3059\u3002",
  "serviceError.PATH_ESCAPES_PROJECT": "\u30D1\u30B9\u304C\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30C7\u30A3\u30EC\u30AF\u30C8\u30EA\u306E\u5916\u3092\u6307\u3057\u3066\u3044\u307E\u3059\u3002",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u30B7\u30F3\u30DC\u30EA\u30C3\u30AF\u30EA\u30F3\u30AF\u306E\u53C2\u7167\u5148\u304C\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u30C7\u30A3\u30EC\u30AF\u30C8\u30EA\u306E\u5916\u306B\u3042\u308A\u307E\u3059\u3002",
  "serviceError.FILE_NOT_FOUND": "\u30D5\u30A1\u30A4\u30EB\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\uFF1A{path}",
  "serviceError.NOT_REGULAR_FILE": "\u5BFE\u8C61\u306F\u901A\u5E38\u306E\u30D5\u30A1\u30A4\u30EB\u3067\u306F\u3042\u308A\u307E\u305B\u3093\uFF1A{path}",
  "serviceError.INVALID_TAGS": "\u7121\u52B9\u306A\u30BF\u30B0\u3067\u3059\u3002"
};

// src/shared/locales/tr.ts
var TR = {
  "common.noProject": "Proje yok",
  "common.refresh": "Yenile",
  "common.close": "Kapat",
  "common.askAgent": "Ajana sor",
  "time.justNow": "az \xF6nce",
  "time.minutesAgo": "{n} dk \xF6nce",
  "time.hoursAgo": "{n} sa \xF6nce",
  "time.daysAgo": "{n} g\xFCn \xF6nce",
  "status.nudging": "{base} ile kar\u015F\u0131la\u015Ft\u0131r\u0131ld\u0131\u011F\u0131nda {count} mant\u0131k dosyas\u0131 de\u011Fi\u015Fti (+{add}/-{del}) \u2014 bu commit hen\xFCz incelenmedi",
  "status.fresh": "\u0130ncelendi \u2022 {head} g\xFCncel",
  "status.changedVsBase": "{base} ile kar\u015F\u0131la\u015Ft\u0131r\u0131ld\u0131\u011F\u0131nda de\u011Fi\u015Fen dosya: {logic} mant\u0131k dosyas\u0131 / toplam {total} dosya",
  "status.ready": "\u0130nceleme tasla\u011F\u0131 haz\u0131rlamaya veya bir ak\u0131\u015F\u0131 a\xE7\u0131klamaya haz\u0131r",
  "toast.promptDrafted": "Whiteboard inceleme isteminin tasla\u011F\u0131 sohbet kutusunda haz\u0131rland\u0131.",
  "toast.smallModelFailed": "Small Model ba\u015Far\u0131s\u0131z oldu: {error}",
  "toast.quickDraftSaved": "Small Model ile olu\u015Fturulan H\u0131zl\u0131 Taslak incelemesi kaydedildi.",
  "toast.hunkSummarySaved": "{filePath} i\xE7in Small Model \xF6zeti kaydedildi.",
  "toast.contextSent": "Ba\u011Flam sohbet kutusuna eklendi \u2014 kontrol edip G\xF6nder d\xFC\u011Fmesine bas\u0131n.",
  "toast.verifyNode": "Do\u011Frula: {label}",
  "toast.decisionTitle": "Karar: {title}",
  "toast.promptInserted": "Dal inceleme istemi sohbet kutusuna eklendi.",
  "toast.noChangedFiles": "{base} ile {head} aras\u0131nda de\u011Fi\u015Fen dosya bulunamad\u0131.",
  "toast.quickDraftCreatedTruncated": "H\u0131zl\u0131 Taslak olu\u015Fturuldu ({included}/{total} dosya Small Model s\u0131n\u0131r\u0131na s\u0131\u011Fd\u0131).",
  "toast.quickDraftCreated": "{base}...{head} kar\u015F\u0131la\u015Ft\u0131rmas\u0131ndan H\u0131zl\u0131 Taslak olu\u015Fturuldu.",
  "toast.liveLoopEnabled": "{project} i\xE7in Canl\u0131 D\xF6ng\xFC ile karar takibi etkinle\u015Ftirildi.",
  "toast.liveLoopCleared": "{project} i\xE7in Canl\u0131 D\xF6ng\xFC talimat\u0131 kald\u0131r\u0131ld\u0131 (\u0130stek \xDCzerine modu).",
  "toast.instructionsRejected": '\xC7al\u0131\u015Fma alan\u0131 talimat\u0131 uygulanamad\u0131: ana uygulama talimat g\xFCncellemesini reddetti. Settings \u2192 Extensions alt\u0131nda "instructions" iznini onaylay\u0131n.',
  "toast.instructionsWarning": '\xC7al\u0131\u015Fma alan\u0131 talimat\u0131 uygulanamad\u0131: {warning}. Settings \u2192 Extensions alt\u0131nda "instructions" iznini onaylay\u0131n.',
  "toast.summarizeAdded": "{filePath} i\xE7in {count} s\xF6zde kod \xF6zeti eklendi.",
  "toast.refreshPromptInserted": "\u0130ncelemeyi yenileme istemi sohbet kutusuna eklendi.",
  "toast.unexplainedFileTitle": "A\xE7\u0131klanmam\u0131\u015F dosya: {filePath}",
  "toast.explainFlowPromptInserted": "Veri ak\u0131\u015F\u0131n\u0131n ad\u0131m ad\u0131m anlat\u0131m\u0131 i\xE7in istem sohbet kutusuna eklendi \u2014 \xE7izimi izlemek i\xE7in G\xF6nder d\xFC\u011Fmesine bas\u0131n.",
  "toast.copiedMarkdown": "Markdown + Mermaid incelemesi panoya kopyaland\u0131.",
  "toast.copyMarkdownFailed": "Panoya eri\u015Filemedi \u2014 bunun yerine Export \u2192 Save Markdown (.md) se\xE7ene\u011Fini kullan\u0131n.",
  "toast.exportSaved": "{filename} ({sizeKb} KB) kaydedildi: {outputPath}",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) kaydedildi: ...{tail}",
  "settings.postTurn": "Tur sonu:",
  "settings.modeOff": "Kapal\u0131",
  "settings.modeNudge": "Hat\u0131rlatma",
  "settings.modeAutoDraft": "Otomatik taslak",
  "settings.minLogicFiles": "En az mant\u0131k dosyas\u0131:",
  "settings.decisions": "Kararlar:",
  "settings.onDemand": "\u0130stek \xDCzerine",
  "settings.liveLoop": "Canl\u0131 D\xF6ng\xFC",
  "settings.decisionTrackingTitle": "Kararlar\u0131n yaln\u0131zca Sohbette incele se\xE7ildi\u011Finde mi (\u0130stek \xDCzerine), yoksa oturum s\u0131ras\u0131nda \xE7al\u0131\u015Fma alan\u0131 talimatlar\u0131yla m\u0131 (Canl\u0131 D\xF6ng\xFC) kaydedilece\u011Fini se\xE7in",
  "settings.decisionsHint": "Bilinen s\u0131n\u0131rlama: H\u0131zl\u0131 Taslak (Small Model) yaln\u0131zca git diff \xE7\u0131kt\u0131s\u0131n\u0131 okur ve kararlar\u0131 kaydedemez. Sohbette incele veya Canl\u0131 D\xF6ng\xFC se\xE7ene\u011Fini kullan\u0131n.",
  "settings.done": "Tamam",
  "settings.language": "Dil",
  "settings.localeAuto": "Otomatik",
  "settings.button": "Ayarlar",
  "settings.title": "Tur sonu inceleme otomasyonunu ve Canl\u0131 D\xF6ng\xFC ile karar takibini yap\u0131land\u0131r",
  "export.title": "\u0130ncelemeyi Markdown veya ba\u011F\u0131ms\u0131z etkile\u015Fimli HTML olarak d\u0131\u015Fa aktar",
  "export.button": "D\u0131\u015Fa aktar",
  "export.saving": "Kaydediliyor\u2026",
  "export.copyMarkdown": "Markdown olarak kopyala",
  "export.copyMarkdownDesc": "PR / MR a\xE7\u0131klamas\u0131na veya yorumuna yap\u0131\u015Ft\u0131r\u0131n",
  "export.saveMarkdown": "Markdown olarak kaydet (.md)",
  "export.saveMarkdownDesc": "Whiteboard exports/ dizinine kaydeder ve yolu kopyalama se\xE7ene\u011Fi sunar",
  "export.saveHtml": "Etkile\u015Fimli HTML olarak kaydet (.html)",
  "export.saveHtmlDesc": "Ba\u011F\u0131ms\u0131z g\xF6r\xFCnt\xFCleyiciyi PR / MR \xE7\u0131kt\u0131s\u0131 olarak kullanmak \xFCzere exports/ dizinine kaydeder",
  "review.backToReviews": "\u2190 \u0130ncelemeler",
  "review.switchProjectTitle": "Proje \xE7al\u0131\u015Fma alan\u0131n\u0131 de\u011Fi\u015Ftir",
  "review.staleTitle": "Kay\u0131tl\u0131 HEAD: {recorded} \u2192 g\xFCncel: {current}. Yenileme isteminin tasla\u011F\u0131n\u0131 haz\u0131rlamak i\xE7in t\u0131klay\u0131n.",
  "review.staleRefreshCount": "G\xFCncel de\u011Fil (+{count}) \u2022 Yenile",
  "review.staleRefresh": "G\xFCncel de\u011Fil \u2022 Yenile",
  "review.viewModeTitle": "Kulvar ve Graf g\xF6r\xFCn\xFCmleri aras\u0131nda ge\xE7i\u015F yap",
  "review.viewSwimlane": "Kulvar",
  "review.viewGraph": "Graf",
  "review.densityTitle": "Diyagramdaki \xF6\u011Feler aras\u0131ndaki bo\u015Flu\u011Fu de\u011Fi\u015Ftir",
  "review.densityCompact": "S\u0131k\u0131\u015F\u0131k",
  "review.densityWide": "Geni\u015F",
  "review.tabCanvas": "Tuval",
  "review.tabWalkthrough": "Ad\u0131m ad\u0131m anlat\u0131m",
  "review.tabDiff": "Farklar ({count})",
  "review.tabDecisions": "Kararlar ({count})",
  "review.autonomousCount": "Ajan\u0131n ba\u011F\u0131ms\u0131z ald\u0131\u011F\u0131 karar say\u0131s\u0131: {count}",
  "review.drawerToggleTitleHide": "Diyagram\u0131 tam geni\u015Fli\u011Fe yay",
  "review.drawerToggleTitleShow": "Yan paneli g\xF6ster",
  "review.hideDrawer": "Paneli gizle",
  "review.showDrawer": "Paneli g\xF6ster",
  "list.openProjectHint": "Whiteboard incelemelerine g\xF6z atmak i\xE7in bir proje \xE7al\u0131\u015Fma alan\u0131 a\xE7\u0131n.",
  "list.emptyTitle": "Bu projede hen\xFCz inceleme yok",
  "list.emptyHint": "Ajan\u0131n\u0131zdan dal de\u011Fi\u015Fikliklerini g\xF6rsel bir Whiteboard incelemesinde g\xF6stermesini isteyin.",
  "list.explainChanges": "De\u011Fi\u015Fiklikleri Whiteboard \xFCzerinde a\xE7\u0131kla",
  "list.explainPrefix": "A\xE7\u0131kla",
  "list.diagrams_one": "{count} diyagram",
  "list.diagrams_many": "{count} diyagram",
  "list.decisions_one": "{count} karar",
  "list.decisions_many": "{count} karar",
  "list.explainPlaceholder": "Bir veri ak\u0131\u015F\u0131n\u0131 a\xE7\u0131kla\u2026",
  "list.explainButton": "A\xE7\u0131kla",
  "tags.viewByProject": "Projeye g\xF6re",
  "tags.viewByTags": "Etikete g\xF6re",
  "tags.viewToggleTitle": "Proje g\xF6r\xFCn\xFCm\xFC ile etiket g\xF6r\xFCn\xFCm\xFC aras\u0131nda ge\xE7i\u015F yap",
  "tags.groupBy": "Gruplama \xF6l\xE7\xFCt\xFC",
  "tags.groupAuto": "Otomatik",
  "tags.groupHint": 'Otomatik, varsa "task" \xF6l\xE7\xFCt\xFCn\xFC, yoksa en \xE7ok etiketli incelemesi olan t\xFCr\xFC se\xE7er. Se\xE7ilen t\xFCrde etiketi olmayan incelemeler Atanmam\u0131\u015F alt\u0131nda g\xF6r\xFCn\xFCr.',
  "tags.currentOnly": "Yaln\u0131zca ge\xE7erli {tag}",
  "tags.currentTitle": "Yaln\u0131zca ge\xE7erli dizinin varsay\u0131lan etiketiyle etiketlenmi\u015F incelemeleri g\xF6ster",
  "tags.currentBadge": "\u25CF Ge\xE7erli",
  "tags.unassigned": "Atanmam\u0131\u015F {kind} ({count})",
  "tags.unassignedNote": "{kind} etiketi olmayan incelemeler",
  "tags.unassignedAll": "Atanmam\u0131\u015F ({count})",
  "tags.unassignedAllNote": "Hen\xFCz etiket yok. Bir kartta \uFF0B ile etiket ekleyin; incelemeler otomatik olarak etikete g\xF6re gruplan\u0131r.",
  "tags.groupStats": "{count} inceleme \xB7 {projects} proje genelinde",
  "tags.groupStatsCount": "{count} inceleme",
  "tags.filtering": "Filtreleme:",
  "tags.clearFilter": "Filtreyi temizle",
  "tags.clearAll": "Filtreleri ve aramay\u0131 temizle",
  "tags.emptyTitle": "E\u015Fle\u015Fen inceleme yok",
  "tags.emptySub": "Ge\xE7erli etiket filtresi, arama sorgusu veya yaln\u0131zca ge\xE7erli filtresiyle e\u015Fle\u015Fen inceleme yok. Temizlemeyi deneyin.",
  "tags.emptyNoTags": "Hen\xFCz etiketli inceleme yok",
  "tags.emptyNoTagsHint": "Etiketli bir inceleme olu\u015Fturun veya olu\u015Fturduktan sonra Etikete g\xF6re g\xF6r\xFCn\xFCm\xFCnden etiket ekleyin.",
  "tags.loadFailed": "\u0130ncelemeler y\xFCklenemedi: {error}",
  "tags.searchPlaceholder": "Ba\u015Fl\u0131klarda ara\u2026",
  "tags.addPlaceholder": "kind:value, eklemek i\xE7in Enter\u2019a bas\u0131n",
  "tags.addButton": "Ekle",
  "tags.addHint": "K\xFC\xE7\xFCk harfli t\xFCr + iki nokta + de\u011Fer, \xF6r. pr:12, repo:demo",
  "tags.invalidFormat": "Ge\xE7ersiz bi\xE7im: kind:value bekleniyordu.",
  "tags.duplicate": "Etiket zaten var.",
  "tags.limit": "Bir incelemede en fazla {max} etiket olabilir.",
  "tags.saved": "Kaydedildi",
  "tags.saveFailed": "Etiketler kaydedilemedi: {error}",
  "tags.removeTitle": "{tag} etiketini kald\u0131r",
  "tags.noTagsOnReview": "Etiket yok",
  "tags.reviewsPane": "\u0130ncelemeler",
  "tags.collapseList": "Listeyi daralt",
  "tags.expandList": "Listeyi geni\u015Flet",
  "tags.collapseGroup": "Grubu daralt",
  "tags.expandGroup": "Grubu geni\u015Flet",
  "tags.loading": "\u0130ncelemeler y\xFCkleniyor\u2026",
  "tags.projectPill": "Proje:",
  "explain.placeholder": 'Ajan hangi veri ak\u0131\u015F\u0131n\u0131 \xE7izsin? (\xF6r. "maliyet merkezi devir s\xFCreci")',
  "explain.draftPrompt": "\u0130stem tasla\u011F\u0131 haz\u0131rla",
  "explain.cancel": "\u0130ptal",
  "explain.explainFlow": "Ak\u0131\u015F\u0131 a\xE7\u0131kla",
  "explain.quickDraftTitle": "OpenChamber i\xE7indeki Small Model ile git diff \xE7\u0131kt\u0131s\u0131ndan inceleme tasla\u011F\u0131 olu\u015Ftur (bilinen s\u0131n\u0131rlama: yaln\u0131zca git diff okunur; sohbetteki kararlar kaydedilmez)",
  "explain.drafting": "Taslak haz\u0131rlan\u0131yor\u2026",
  "explain.quickDraft": "H\u0131zl\u0131 Taslak",
  "explain.reviewInChat": "Sohbette incele",
  "explain.muteTitle": "Bu commit i\xE7in hat\u0131rlatma vurgusunu kapat",
  "explain.mute": "Sessize al",
  "canvas.noDiagrams": "Bu incelemede hen\xFCz diyagram yok.",
  "canvas.noDiagramsTitle": "Hen\xFCz Whiteboard diyagram\u0131 yok",
  "canvas.noDiagramsTitleFor": "{project} i\xE7in hen\xFCz Whiteboard diyagram\u0131 yok",
  "canvas.emptyHint": "OpenCode ajan\u0131n\u0131zdan herhangi bir daldaki veri ak\u0131\u015F\u0131n\u0131 a\xE7\u0131klamas\u0131n\u0131 isteyin veya dal de\u011Fi\u015Fikliklerini kodla ba\u011Flant\u0131l\u0131 diyagramlar \xFCzerinden inceleyin.",
  "canvas.openWorkspaceHint": "Whiteboard incelemelerini g\xF6rmek i\xE7in OpenChamber i\xE7inde bir proje \xE7al\u0131\u015Fma alan\u0131 a\xE7\u0131n.",
  "canvas.explainPlaceholder": 'Hangi veri ak\u0131\u015F\u0131 a\xE7\u0131klans\u0131n? (\xF6r. "devir ileti\u015Fim kutusu")',
  "canvas.explainDataFlow": "Veri ak\u0131\u015F\u0131n\u0131 a\xE7\u0131kla",
  "canvas.quickDraftTitle": "Do\u011Frudan OpenChamber i\xE7indeki Small Model ile inceleme tasla\u011F\u0131 olu\u015Ftur (bilinen s\u0131n\u0131rlama: yaln\u0131zca git diff okunur; sohbetteki kararlar kaydedilmez)",
  "canvas.draftingReview": "\u0130nceleme tasla\u011F\u0131 haz\u0131rlan\u0131yor\u2026",
  "canvas.quickDraftSmallModel": "H\u0131zl\u0131 Taslak (Small Model)",
  "canvas.reviewBranchDiffChat": "Dal farklar\u0131n\u0131 incele (sohbet)",
  "canvas.resizeTitle": "Tuvali ve yan paneli yeniden boyutland\u0131rmak i\xE7in s\xFCr\xFCkleyin",
  "canvas.layoutFailed": "Diyagram yerle\u015Fimi olu\u015Fturulamad\u0131: {message}",
  "canvas.prev": "\xD6nceki",
  "canvas.next": "Sonraki",
  "canvas.start": "Ba\u015Flat",
  "canvas.reset": "S\u0131f\u0131rla",
  "canvas.walkthroughSteps": "Ad\u0131m ad\u0131m anlat\u0131m ({count} ad\u0131m)",
  "canvas.stepProgress": "Ad\u0131m {index}/{total}",
  "canvas.stepProgressLabel": "Ad\u0131m {index}/{total}: {label}",
  "canvas.stepLabel": "Ad\u0131m {n}",
  "canvas.askAgent": "Ajana sor",
  "canvas.askAgentTitle": "Bu d\xFC\u011F\xFCm\xFC OpenCode ajan\u0131na sor",
  "canvas.sequenceNoParticipants": "Bu s\u0131ra diyagram\u0131nda hen\xFCz kat\u0131l\u0131mc\u0131 yok.",
  "canvas.sequenceNoMessages": "Bu s\u0131ra diyagram\u0131nda hen\xFCz mesaj kaydedilmedi.",
  "nodeKind.service": "Servis",
  "nodeKind.component": "Bile\u015Fen",
  "nodeKind.database": "Veritaban\u0131",
  "nodeKind.actor": "Akt\xF6r",
  "nodeKind.function": "Fonksiyon",
  "nodeKind.entity": "Varl\u0131k",
  "changeStatus.added": "eklendi",
  "changeStatus.modified": "de\u011Fi\u015Ftirildi",
  "changeStatus.deleted": "silindi",
  "changeStatus.unchanged": "de\u011Fi\u015Fmedi",
  "severity.security": "G\xDCVENL\u0130K",
  "severity.breaking": "UYUMLULU\u011EU BOZAN DE\u011E\u0130\u015E\u0130KL\u0130K",
  "severity.warning": "UYARI",
  "severity.info": "NOT",
  "category.logic": "mant\u0131k",
  "category.test": "test",
  "category.docs": "belgeler",
  "category.config": "yap\u0131land\u0131rma",
  "category.generated": "otomatik \xFCretilen",
  "importance.high": "y\xFCksek",
  "importance.medium": "orta",
  "importance.low": "d\xFC\u015F\xFCk",
  "autonomy.agent-autonomous": "ajan\u0131n kendi karar\u0131",
  "autonomy.user-directed": "kullan\u0131c\u0131 y\xF6nlendirmesi",
  "diff.verifiedCount": "Do\u011Frulanm\u0131\u015F mant\u0131k dosyas\u0131: {verified}/{total}",
  "diff.foldedNonLogic": "Mant\u0131k d\u0131\u015F\u0131ndaki {count} dosya daralt\u0131ld\u0131",
  "diff.unexplainedCount": "{count} a\xE7\u0131klanmam\u0131\u015F",
  "diff.verifyLogic": "Mant\u0131k dosyalar\u0131n\u0131 do\u011Frula",
  "diff.reset": "S\u0131f\u0131rla",
  "diff.lensesLabel": "BAKI\u015E A\xC7ILARI",
  "diff.lensAll": "T\xFCm\xFC ({count})",
  "diff.filterAll": "T\xFCm\xFC",
  "diff.filterLogic": "Yaln\u0131zca mant\u0131k",
  "diff.filterUnexplained": "A\xE7\u0131klanmam\u0131\u015F",
  "diff.filterTests": "Testler",
  "diff.filterDocs": "Belgeler",
  "diff.filterOther": "Di\u011Fer",
  "diff.searchPlaceholder": "Dosya veya simgeye g\xF6re filtrele (/)",
  "diff.loading": "git diff y\xFCkleniyor...",
  "diff.emptyNoChanges": "Bu dal kar\u015F\u0131la\u015Ft\u0131rmas\u0131nda dosya de\u011Fi\u015Fikli\u011Fi bulunamad\u0131.",
  "diff.emptyNoMatch": "De\u011Fi\u015Fen dosyalar\u0131n hi\xE7biri se\xE7ili filtreyle e\u015Fle\u015Fmiyor.",
  "diff.verifiedTitleOn": "Do\u011Frulanm\u0131\u015F olarak i\u015Faretlendi (i\u015Fareti kald\u0131rmak i\xE7in t\u0131klay\u0131n)",
  "diff.verifiedTitleOff": "Dosyay\u0131 do\u011Frulanm\u0131\u015F olarak i\u015Faretle",
  "diff.highlightTitle": "Bu dosyaya ba\u015Fvuran diyagram d\xFC\u011F\xFCmlerini ve kenarlar\u0131n\u0131 vurgula",
  "diff.canvas": "Tuval",
  "diff.unexplainedTitle": "Diyagramlarda, kararlarda veya s\xF6zde kod \xF6zetlerinde de\u011Fi\u015Fen mant\u0131k dosyas\u0131na ba\u011Flant\u0131 yok",
  "diff.unexplainedBadge": "a\xE7\u0131klanmam\u0131\u015F",
  "diff.overrides_one": "{count} \xF6zet",
  "diff.overrides_many": "{count} \xF6zet",
  "diff.notReferenced": "Hi\xE7bir diyagram d\xFC\u011F\xFCm\xFC, kenar veya karar bu dosyaya ba\u015Fvurmuyor.",
  "diff.symbolTitle": "{kind} {symbol} (sat\u0131r {start}-{end}, {source})",
  "diff.pseudocodeSummary": "S\xD6ZDE KOD \xD6ZET\u0130",
  "diff.resummarizeTitle": "OpenChamber i\xE7indeki Small Model ile s\xF6zde kod \xF6zetini yeniden olu\u015Ftur",
  "diff.summarizing": "\xD6zetleniyor\u2026",
  "diff.resummarize": "Yeniden \xF6zetle",
  "diff.hideRawDiff": "Ham farklar\u0131 gizle",
  "diff.showRawDiff": "Ham farklar\u0131 g\xF6ster",
  "diff.noPseudocode": "Hen\xFCz s\xF6zde kod \xF6zeti yok.",
  "diff.summarizeTitle": "OpenChamber i\xE7indeki Small Model ile de\u011Fi\u015Fen fonksiyonlar\u0131 ve fark bloklar\u0131n\u0131 \xF6zetle",
  "diff.summarizeSmallModel": "\xD6zetle (Small Model)",
  "diff.binaryOrEmpty": "\u0130kili dosya veya bo\u015F fark ({status})",
  "decisions.all": "T\xFCm\xFC",
  "decisions.agentAutonomous": "Ajan\u0131n kendi karar\u0131",
  "decisions.userDirected": "Kullan\u0131c\u0131 y\xF6nlendirmesi",
  "decisions.emptyHint": 'Bu inceleme i\xE7in hen\xFCz karar kaydedilmedi. Bilinen s\u0131n\u0131rlama: H\u0131zl\u0131 Taslak (Small Model) yaln\u0131zca git diff \xE7\u0131kt\u0131s\u0131n\u0131 okur ve kararlar\u0131 kaydedemez. Kodlama oturumunda "Sohbette incele" se\xE7ene\u011Fini kullan\u0131n veya Settings \u2192 Decisions: Live Loop se\xE7ene\u011Fini etkinle\u015Ftirin. B\xF6ylece ajan, kendi kararlar\u0131n\u0131 ve kullan\u0131c\u0131 y\xF6nlendirmesiyle al\u0131nan kararlar\u0131 whiteboard_add_decision ile kaydeder.',
  "decisions.emptyFilter": "Bu filtreyle e\u015Fle\u015Fen karar yok.",
  "decisions.alternatives": "De\u011Ferlendirilen se\xE7enekler:",
  "decisions.askAgent": "Bunu ajana sor",
  "flow.overview": "GENEL BAKI\u015E",
  "flow.steps": "AKI\u015E ADIMLARI ({count})",
  "flow.anchoredComponents": "KODLA BA\u011ELANTILI B\u0130LE\u015EENLER ({count})",
  "snippet.anchoredCode": "Ba\u011Flant\u0131l\u0131 kod",
  "snippet.viewInDiff": "Farklarda g\xF6ster",
  "snippet.close": "Kapat",
  "snippet.loading": "Dosya kesiti y\xFCkleniyor...",
  "callouts.title": "Notlar ve riskler ({n})",
  "md.title": "# Whiteboard incelemesi: {summary}",
  "md.scope": "- **Kapsam:** {scope}{shaNote}",
  "md.reviewId": "- **\u0130nceleme kimli\u011Fi:** `{id}`",
  "md.updated": "- **Son g\xFCncelleme:** {updatedAt}",
  "md.parentReview": "- **Dizideki \xFCst inceleme:** `{parentId}`",
  "md.calloutsHeading": "## Notlar ve riskler",
  "md.diagramsHeading": "## Diyagramlar",
  "md.decisionsHeading": "## Kararlar",
  "md.changedFilesHeading": "## De\u011Fi\u015Fen dosyalar",
  "md.otherChangedFilesHeading": "### De\u011Fi\u015Fen di\u011Fer dosyalar",
  "md.tableHeader": "| Dosya | Kategori | Fark |",
  "md.rationale": "Gerek\xE7e: {text}",
  "md.alternatives": "De\u011Ferlendirilen se\xE7enekler: {text}",
  "md.explainFlow": "Ak\u0131\u015F\u0131 a\xE7\u0131kla",
  "md.step": "ad\u0131m",
  "wb.untitled": "Whiteboard incelemesi",
  "wb.explainFlow": "Ak\u0131\u015F\u0131 a\xE7\u0131kla",
  "wb.updated": "Son g\xFCncelleme: {time} UTC",
  "wb.toggleTheme": "Temay\u0131 de\u011Fi\u015Ftir",
  "wb.filesSummary": "{files} dosya ({logic} mant\u0131k dosyas\u0131, +{add}/-{del})",
  "wb.calloutsCount": "{count} not",
  "wb.decisionsCount": "{count} karar",
  "wb.sessionReviewed": "Bu oturumda incelenen mant\u0131k dosyas\u0131: {verified}/{total}",
  "wb.unexplainedFilter": "A\xE7\u0131klanmam\u0131\u015F ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Uzakla\u015Ft\u0131r -",
  "wb.fit": "S\u0131\u011Fd\u0131r (%{percent})",
  "wb.zoomIn": "Yak\u0131nla\u015Ft\u0131r +",
  "wb.selectedAnchor": "Se\xE7ili kod konumu: {anchor}",
  "wb.clear": "Temizle",
  "wb.calloutsTitle": "Notlar ve riskler ({count})",
  "wb.severity.security": "G\xDCVENL\u0130K",
  "wb.severity.breaking": "UYUMLULU\u011EU BOZAN DE\u011E\u0130\u015E\u0130KL\u0130K",
  "wb.severity.warning": "UYARI",
  "wb.severity.info": "B\u0130LG\u0130",
  "wb.decisionsTitle": "Karar g\xFCnl\xFC\u011F\xFC ({count})",
  "wb.decisionsAll": "T\xFCm\xFC ({count})",
  "wb.autonomyAgentTab": "Ajan\u0131n kendi karar\u0131",
  "wb.autonomyUserTab": "Kullan\u0131c\u0131 y\xF6nlendirmesi",
  "wb.autonomy.agent-autonomous": "ajan\u0131n kendi karar\u0131",
  "wb.autonomy.user-directed": "kullan\u0131c\u0131 y\xF6nlendirmesi",
  "wb.alternatives": "De\u011Ferlendirilen se\xE7enekler:",
  "wb.changedFilesTitle": "De\u011Fi\u015Fen dosyalar ({count})",
  "wb.searchPlaceholder": "Dosya veya simgeye g\xF6re filtrele (/)",
  "wb.lenses": "Bak\u0131\u015F a\xE7\u0131lar\u0131:",
  "wb.all": "T\xFCm\xFC",
  "wb.filesAll": "T\xFCm\xFC ({count})",
  "wb.filterLogic": "Yaln\u0131zca mant\u0131k",
  "wb.filterTests": "Testler",
  "wb.filterDocs": "Belgeler",
  "wb.noMatch": "Ge\xE7erli filtreyle e\u015Fle\u015Fen dosya yok.",
  "wb.markReviewed": "Bu oturumda incelendi olarak i\u015Faretle",
  "wb.unexplainedBadge": "a\xE7\u0131klanmam\u0131\u015F",
  "wb.showSummary": "\xD6zeti g\xF6ster",
  "wb.showRawDiff": "Ham farklar\u0131 g\xF6ster",
  "wb.importance.high": "Y\xDCKSEK",
  "wb.importance.medium": "ORTA",
  "wb.importance.low": "D\xDC\u015E\xDCK",
  "wb.nodeKind.service": "SERV\u0130S",
  "wb.nodeKind.component": "B\u0130LE\u015EEN",
  "wb.nodeKind.database": "VER\u0130TABANI",
  "wb.nodeKind.actor": "AKT\xD6R",
  "wb.nodeKind.function": "FONKS\u0130YON",
  "wb.nodeKind.entity": "VARLIK",
  "wb.changeStatus.added": "EKLEND\u0130",
  "wb.changeStatus.modified": "DE\u011E\u0130\u015ET\u0130R\u0130LD\u0130",
  "wb.changeStatus.deleted": "S\u0130L\u0130ND\u0130",
  "wb.changeStatus.unchanged": "DE\u011E\u0130\u015EMED\u0130",
  "serviceClient.noService": "Whiteboard yerel servisi hen\xFCz onaylanmad\u0131. Settings \u2192 Extensions alt\u0131nda etkinle\u015Ftirin.",
  "serviceClient.disabled": "Whiteboard uzant\u0131s\u0131 Settings \u2192 Extensions alt\u0131nda devre d\u0131\u015F\u0131 b\u0131rak\u0131ld\u0131.",
  "serviceClient.invalidJson": "Servisten ge\xE7ersiz JSON al\u0131nd\u0131 ({status}).",
  "serviceClient.httpStatus": "Servis HTTP {status} d\xF6nd\xFCrd\xFC",
  "serviceError.BODY_TOO_LARGE": "\u0130stek g\xF6vdesi \xE7ok b\xFCy\xFCk.",
  "serviceError.DIR_REQUIRED": 'Zorunlu "dir" sorgu parametresi eksik.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Proje dizini bulunamad\u0131: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Ge\xE7ersiz tamsay\u0131 parametresi: "{value}".',
  "serviceError.BODY_INVALID_JSON": "\u0130stek g\xF6vdesi ge\xE7erli bir JSON de\u011Feri olmal\u0131d\u0131r.",
  "serviceError.BODY_NOT_OBJECT": "\u0130stek g\xF6vdesi bir JSON nesnesi olmal\u0131d\u0131r.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" bir dizi olmal\u0131d\u0131r.',
  "serviceError.UNAUTHORIZED": "Yetkisiz eri\u015Fim",
  "serviceError.INVALID_SESSION_EVENT": "Oturum olay\u0131n\u0131n verileri ge\xE7ersiz.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking de\u011Feri "on-demand" veya "live-loop" olmal\u0131d\u0131r.',
  "serviceError.INVALID_BASE_REF": 'Ge\xE7ersiz baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Ge\xE7ersiz headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": '\u0130nceleme i\xE7in "summary" alan\u0131 zorunludur.',
  "serviceError.INVALID_REVIEW_ID": 'Ge\xE7ersiz reviewId: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": '"{reviewId}" kimlikli inceleme bulunamad\u0131.',
  "serviceError.NO_VALID_OVERRIDES": "Fark bloklar\u0131 i\xE7in ge\xE7erli bir ge\xE7ersiz k\u0131lma girdisi sa\u011Flanmad\u0131.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format de\u011Feri "html" veya "markdown" olmal\u0131d\u0131r.',
  "serviceError.NOT_FOUND": "Bulunamad\u0131",
  "serviceError.INTERNAL_ERROR": "Sunucuda i\xE7 hata",
  "serviceError.INVALID_FILE_PATH": "Ge\xE7ersiz g\xF6reli dosya yolu.",
  "serviceError.PATH_ESCAPES_PROJECT": "Yol, proje dizininin d\u0131\u015F\u0131na \xE7\u0131k\u0131yor.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "Sembolik ba\u011Flant\u0131n\u0131n hedefi proje dizininin d\u0131\u015F\u0131nda.",
  "serviceError.FILE_NOT_FOUND": "Dosya bulunamad\u0131: {path}",
  "serviceError.NOT_REGULAR_FILE": "Hedef normal bir dosya de\u011Fil: {path}",
  "serviceError.INVALID_TAGS": "Ge\xE7ersiz etiketler."
};

// src/shared/locales/ar.ts
var AR = {
  "common.noProject": "\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0631\u0648\u0639",
  "common.refresh": "\u062A\u062D\u062F\u064A\u062B",
  "common.close": "\u0625\u063A\u0644\u0627\u0642",
  "common.askAgent": "\u0627\u0633\u0623\u0644 \u0627\u0644\u0648\u0643\u064A\u0644",
  "time.justNow": "\u0627\u0644\u0622\u0646",
  "time.minutesAgo": "\u0645\u0646\u0630 {n} \u062F",
  "time.hoursAgo": "\u0645\u0646\u0630 {n} \u0633",
  "time.daysAgo": "\u0645\u0646\u0630 {n} \u064A\u0648\u0645",
  "status.nudging": "\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0646\u0637\u0642 \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629: {count} (+{add}/-{del} \u0645\u0642\u0627\u0631\u0646\u0629\u064B \u0628\u0640 {base}) \u2014 \u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0631\u0627\u062C\u0639\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u0625\u064A\u062F\u0627\u0639 \u0628\u0639\u062F",
  "status.fresh": "\u062A\u0645\u062A \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u2022 {head} \u0645\u062D\u062F\u0651\u062B",
  "status.changedVsBase": "\u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629 \u0645\u0642\u0627\u0631\u0646\u0629\u064B \u0628\u0640 {base}: {total}\u060C \u0645\u0646\u0647\u0627 {logic} \u0644\u0644\u0645\u0646\u0637\u0642",
  "status.ready": "\u062C\u0627\u0647\u0632 \u0644\u0625\u0639\u062F\u0627\u062F \u0645\u0633\u0648\u062F\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0623\u0648 \u0634\u0631\u062D \u062A\u062F\u0641\u0642",
  "toast.promptDrafted": "\u0623\u064F\u0639\u062F\u0651\u062A \u0645\u0637\u0627\u0644\u0628\u0629 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 Whiteboard \u0641\u064A \u0645\u0631\u0628\u0639 \u0627\u0644\u062F\u0631\u062F\u0634\u0629.",
  "toast.smallModelFailed": "\u0641\u0634\u0644 Small Model: {error}",
  "toast.quickDraftSaved": "\u062D\u064F\u0641\u0638\u062A \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062A\u064A \u0623\u0639\u062F\u0651\u0647\u0627 Small Model.",
  "toast.hunkSummarySaved": "\u062D\u064F\u0641\u0638 \u0645\u0644\u062E\u0635 Small Model \u0644\u0644\u0645\u0644\u0641 {filePath}.",
  "toast.contextSent": "\u0623\u064F\u0636\u064A\u0641 \u0627\u0644\u0633\u064A\u0627\u0642 \u0625\u0644\u0649 \u0645\u0631\u0628\u0639 \u0627\u0644\u062F\u0631\u062F\u0634\u0629 \u2014 \u0631\u0627\u062C\u0639\u0647 \u0648\u0627\u0636\u063A\u0637 \u0639\u0644\u0649 \xAB\u0625\u0631\u0633\u0627\u0644\xBB.",
  "toast.verifyNode": "\u062A\u062D\u0642\u0642 \u0645\u0646 {label}",
  "toast.decisionTitle": "\u0627\u0644\u0642\u0631\u0627\u0631: {title}",
  "toast.promptInserted": "\u0623\u064F\u0636\u064A\u0641\u062A \u0645\u0637\u0627\u0644\u0628\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0641\u0631\u0639 \u0625\u0644\u0649 \u0645\u0631\u0628\u0639 \u0627\u0644\u062F\u0631\u062F\u0634\u0629.",
  "toast.noChangedFiles": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0644\u0641\u0627\u062A \u0645\u062A\u063A\u064A\u0631\u0629 \u0628\u064A\u0646 {base} \u0648{head}.",
  "toast.quickDraftCreatedTruncated": "\u0623\u064F\u0646\u0634\u0626\u062A \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 (\u0627\u0633\u062A\u0648\u0639\u0628 Small Model \u0639\u062F\u062F {included} \u0645\u0646 \u0623\u0635\u0644 {total} \u0645\u0646 \u0627\u0644\u0645\u0644\u0641\u0627\u062A).",
  "toast.quickDraftCreated": "\u0623\u064F\u0646\u0634\u0626\u062A \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 \u0645\u0646 {base}...{head}.",
  "toast.liveLoopEnabled": "\u0641\u064F\u0639\u0651\u0644 \u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0641\u064A {project}.",
  "toast.liveLoopCleared": "\u0623\u064F\u0632\u064A\u0644\u062A \u062A\u0639\u0644\u064A\u0645\u0629 \u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0645\u0646 {project} (\u0648\u0636\u0639 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628).",
  "toast.instructionsRejected": '\u062A\u0639\u0630\u0631 \u062A\u0637\u0628\u064A\u0642 \u062A\u0639\u0644\u064A\u0645\u0629 \u0645\u0633\u0627\u062D\u0629 \u0627\u0644\u0639\u0645\u0644: \u0631\u0641\u0636 \u0627\u0644\u0645\u0636\u064A\u0641 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u0627\u062A. \u0648\u0627\u0641\u0642 \u0639\u0644\u0649 "instructions" \u0641\u064A Settings \u2192 Extensions.',
  "toast.instructionsWarning": '\u062A\u0639\u0630\u0631 \u062A\u0637\u0628\u064A\u0642 \u062A\u0639\u0644\u064A\u0645\u0629 \u0645\u0633\u0627\u062D\u0629 \u0627\u0644\u0639\u0645\u0644: {warning}. \u0648\u0627\u0641\u0642 \u0639\u0644\u0649 "instructions" \u0641\u064A Settings \u2192 Extensions.',
  "toast.summarizeAdded": "\u0623\u064F\u0636\u064A\u0641\u062A \u0645\u0644\u062E\u0635\u0627\u062A \u0628\u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u064A\u0629 \u0644\u0644\u0645\u0644\u0641 {filePath}\u060C \u0648\u0639\u062F\u062F\u0647\u0627 {count}.",
  "toast.refreshPromptInserted": "\u0623\u064F\u0636\u064A\u0641\u062A \u0645\u0637\u0627\u0644\u0628\u0629 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0625\u0644\u0649 \u0645\u0631\u0628\u0639 \u0627\u0644\u062F\u0631\u062F\u0634\u0629.",
  "toast.unexplainedFileTitle": "\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D: {filePath}",
  "toast.explainFlowPromptInserted": "\u0623\u064F\u0636\u064A\u0641\u062A \u0645\u0637\u0627\u0644\u0628\u0629 \u0644\u0639\u0631\u0636 \u062A\u062F\u0641\u0642 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 \u0625\u0644\u0649 \u0645\u0631\u0628\u0639 \u0627\u0644\u062F\u0631\u062F\u0634\u0629 \u2014 \u0627\u0636\u063A\u0637 \u0639\u0644\u0649 \xAB\u0625\u0631\u0633\u0627\u0644\xBB \u0644\u0645\u0634\u0627\u0647\u062F\u0629 \u0627\u0644\u0631\u0633\u0645.",
  "toast.copiedMarkdown": "\u0646\u064F\u0633\u062E\u062A \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0635\u064A\u063A\u0629 Markdown + Mermaid \u0625\u0644\u0649 \u0627\u0644\u062D\u0627\u0641\u0638\u0629.",
  "toast.copyMarkdownFailed": "\u062A\u0639\u0630\u0631 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0627\u0644\u062D\u0627\u0641\u0638\u0629 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 Export \u2192 Save Markdown (.md) \u0628\u062F\u0644\u0627\u064B \u0645\u0646 \u0630\u0644\u0643.",
  "toast.exportSaved": "\u062D\u064F\u0641\u0638 {filename} ({sizeKb} KB) \u0641\u064A {outputPath}",
  "toast.exportSavedTruncated": "\u062D\u064F\u0641\u0638 {filename} ({sizeKb} KB) \u0641\u064A ...{tail}",
  "settings.postTurn": "\u0628\u0639\u062F \u0643\u0644 \u0631\u062F:",
  "settings.modeOff": "\u0645\u0639\u0637\u0651\u0644",
  "settings.modeNudge": "\u062A\u0630\u0643\u064A\u0631",
  "settings.modeAutoDraft": "\u0645\u0633\u0648\u062F\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u0629",
  "settings.minLogicFiles": "\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0639\u062F\u062F \u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0646\u0637\u0642:",
  "settings.decisions": "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A:",
  "settings.onDemand": "\u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628",
  "settings.liveLoop": "\u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631",
  "settings.decisionTrackingTitle": "\u0627\u062E\u062A\u0631 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0641\u0642\u0637 \u0639\u0646\u062F \u0627\u062E\u062A\u064A\u0627\u0631 \xAB\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u064A \u0627\u0644\u062F\u0631\u062F\u0634\u0629\xBB (\u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628)\u060C \u0623\u0648 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u062C\u0644\u0633\u0629 \u0639\u0628\u0631 \u062A\u0639\u0644\u064A\u0645\u0627\u062A \u0645\u0633\u0627\u062D\u0629 \u0627\u0644\u0639\u0645\u0644 (\u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631)",
  "settings.decisionsHint": "\u0642\u064A\u062F \u0645\u0639\u0631\u0648\u0641: \u062A\u0639\u062A\u0645\u062F \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 (Small Model) \u0639\u0644\u0649 git diff \u0648\u062D\u062F\u0647 \u0648\u0644\u0627 \u062A\u0633\u062C\u0651\u0644 \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A. \u0627\u0633\u062A\u062E\u062F\u0645 \xAB\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u064A \u0627\u0644\u062F\u0631\u062F\u0634\u0629\xBB \u0623\u0648 \xAB\u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631\xBB.",
  "settings.done": "\u062A\u0645",
  "settings.language": "\u0627\u0644\u0644\u063A\u0629",
  "settings.localeAuto": "\u062A\u0644\u0642\u0627\u0626\u064A",
  "settings.button": "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
  "settings.title": "\u0636\u0628\u0637 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A\u0629 \u0628\u0639\u062F \u0643\u0644 \u0631\u062F \u0648\u0627\u0644\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0644\u0644\u0642\u0631\u0627\u0631\u0627\u062A",
  "export.title": "\u062A\u0635\u062F\u064A\u0631 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0635\u064A\u063A\u0629 Markdown \u0623\u0648 \u0643\u0645\u0644\u0641 HTML \u062A\u0641\u0627\u0639\u0644\u064A \u0645\u0633\u062A\u0642\u0644",
  "export.button": "\u062A\u0635\u062F\u064A\u0631",
  "export.saving": "\u062C\u0627\u0631\u064D \u0627\u0644\u062D\u0641\u0638\u2026",
  "export.copyMarkdown": "\u0646\u0633\u062E Markdown",
  "export.copyMarkdownDesc": "\u0644\u0644\u0635\u0642 \u0641\u064A \u0648\u0635\u0641 \u0637\u0644\u0628 \u0633\u062D\u0628 \u0623\u0648 \u062F\u0645\u062C \u0623\u0648 \u0641\u064A \u062A\u0639\u0644\u064A\u0642 \u0639\u0644\u064A\u0647",
  "export.saveMarkdown": "\u062D\u0641\u0638 Markdown (.md)",
  "export.saveMarkdownDesc": "\u064A\u062D\u0641\u0638 \u0627\u0644\u0645\u0644\u0641 \u0641\u064A \u0645\u062C\u0644\u062F exports/ \u0627\u0644\u062E\u0627\u0635 \u0628\u0640 Whiteboard \u0648\u064A\u062A\u064A\u062D \u0646\u0633\u062E \u0645\u0633\u0627\u0631\u0647",
  "export.saveHtml": "\u062D\u0641\u0638 HTML \u062A\u0641\u0627\u0639\u0644\u064A (.html)",
  "export.saveHtmlDesc": "\u064A\u062D\u0641\u0638 \u0627\u0644\u0639\u0627\u0631\u0636 \u0627\u0644\u0645\u0633\u062A\u0642\u0644 \u0641\u064A exports/ \u0644\u0625\u0631\u0641\u0627\u0642\u0647 \u0628\u0637\u0644\u0628 \u0633\u062D\u0628 \u0623\u0648 \u062F\u0645\u062C",
  "review.backToReviews": "\u2190 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A",
  "review.switchProjectTitle": "\u062A\u0628\u062F\u064A\u0644 \u0645\u0633\u0627\u062D\u0629 \u0639\u0645\u0644 \u0627\u0644\u0645\u0634\u0631\u0648\u0639",
  "review.staleTitle": "\u0642\u064A\u0645\u0629 HEAD \u0627\u0644\u0645\u0633\u062C\u0644\u0629: {recorded} \u2192 \u0627\u0644\u062D\u0627\u0644\u064A\u0629: {current}. \u0627\u0646\u0642\u0631 \u0644\u0625\u0639\u062F\u0627\u062F \u0645\u0637\u0627\u0644\u0628\u0629 \u0628\u0627\u0644\u062A\u062D\u062F\u064A\u062B.",
  "review.staleRefreshCount": "\u0642\u062F\u064A\u0645\u0629 (+{count}) \u2022 \u062A\u062D\u062F\u064A\u062B",
  "review.staleRefresh": "\u0642\u062F\u064A\u0645\u0629 \u2022 \u062A\u062D\u062F\u064A\u062B",
  "review.viewModeTitle": "\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0628\u064A\u0646 \u0639\u0631\u0636 \u0627\u0644\u0645\u0633\u0627\u0631\u0627\u062A \u0648\u0639\u0631\u0636 \u0627\u0644\u0631\u0633\u0645 \u0627\u0644\u0628\u064A\u0627\u0646\u064A",
  "review.viewSwimlane": "\u0627\u0644\u0645\u0633\u0627\u0631\u0627\u062A",
  "review.viewGraph": "\u0627\u0644\u0631\u0633\u0645 \u0627\u0644\u0628\u064A\u0627\u0646\u064A",
  "review.densityTitle": "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u062A\u0628\u0627\u0639\u062F \u0628\u064A\u0646 \u0639\u0646\u0627\u0635\u0631 \u0627\u0644\u0645\u062E\u0637\u0637",
  "review.densityCompact": "\u0645\u062A\u0642\u0627\u0631\u0628",
  "review.densityWide": "\u0645\u062A\u0628\u0627\u0639\u062F",
  "review.tabCanvas": "\u0644\u0648\u062D\u0629 \u0627\u0644\u0631\u0633\u0645",
  "review.tabWalkthrough": "\u0639\u0631\u0636 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629",
  "review.tabDiff": "\u0627\u0644\u0641\u0631\u0648\u0642 ({count})",
  "review.tabDecisions": "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A ({count})",
  "review.autonomousCount": "\u0642\u0631\u0627\u0631\u0627\u062A \u0627\u062A\u062E\u0630\u0647\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0628\u0627\u0633\u062A\u0642\u0644\u0627\u0644\u064A\u0629: {count}",
  "review.drawerToggleTitleHide": "\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0645\u062E\u0637\u0637 \u0644\u064A\u0634\u063A\u0644 \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0643\u0627\u0645\u0644",
  "review.drawerToggleTitleShow": "\u0625\u0638\u0647\u0627\u0631 \u0627\u0644\u0644\u0648\u062D\u0629 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u0629",
  "review.hideDrawer": "\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u0644\u0648\u062D\u0629 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u0629",
  "review.showDrawer": "\u0625\u0638\u0647\u0627\u0631 \u0627\u0644\u0644\u0648\u062D\u0629 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u0629",
  "list.openProjectHint": "\u0627\u0641\u062A\u062D \u0645\u0633\u0627\u062D\u0629 \u0639\u0645\u0644 \u0645\u0634\u0631\u0648\u0639 \u0644\u062A\u0635\u0641\u062D \u0645\u0631\u0627\u062C\u0639\u0627\u062A Whiteboard.",
  "list.emptyTitle": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0631\u0648\u0639 \u0628\u0639\u062F",
  "list.emptyHint": "\u0627\u0637\u0644\u0628 \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644 \u062A\u0648\u0636\u064A\u062D \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0627\u0644\u0641\u0631\u0639 \u0641\u064A \u0645\u0631\u0627\u062C\u0639\u0629 \u0645\u0631\u0626\u064A\u0629 \u0639\u0644\u0649 Whiteboard.",
  "list.explainChanges": "\u0634\u0631\u062D \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0641\u064A Whiteboard",
  "list.explainPrefix": "\u0634\u0631\u062D",
  "list.diagrams_one": "\u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A: {count}",
  "list.diagrams_many": "\u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A: {count}",
  "list.decisions_one": "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A: {count}",
  "list.decisions_many": "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A: {count}",
  "list.explainPlaceholder": "\u0627\u0634\u0631\u062D \u062A\u062F\u0641\u0642 \u0628\u064A\u0627\u0646\u0627\u062A\u2026",
  "list.explainButton": "\u0634\u0631\u062D",
  "tags.viewByProject": "\u062D\u0633\u0628 \u0627\u0644\u0645\u0634\u0631\u0648\u0639",
  "tags.viewByTags": "\u062D\u0633\u0628 \u0627\u0644\u0648\u0633\u0648\u0645",
  "tags.viewToggleTitle": "\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0628\u064A\u0646 \u0639\u0631\u0636 \u0627\u0644\u0645\u0634\u0631\u0648\u0639 \u0648\u0639\u0631\u0636 \u0627\u0644\u0648\u0633\u0648\u0645",
  "tags.groupBy": "\u062A\u062C\u0645\u064A\u0639 \u062D\u0633\u0628",
  "tags.groupAuto": "\u062A\u0644\u0642\u0627\u0626\u064A",
  "tags.groupHint": '\u064A\u062E\u062A\u0627\u0631 \xAB\u062A\u0644\u0642\u0627\u0626\u064A\xBB "task" \u0639\u0646\u062F \u062A\u0648\u0641\u0631\u0647\u060C \u0648\u0625\u0644\u0627 \u0627\u0644\u0646\u0648\u0639 \u0627\u0644\u0630\u064A \u0644\u062F\u064A\u0647 \u0623\u0643\u062B\u0631 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0627\u0644\u0645\u0648\u0633\u0648\u0645\u0629. \u062A\u0638\u0647\u0631 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0627\u0644\u062A\u064A \u0628\u062F\u0648\u0646 \u0648\u0633\u0645 \u0645\u0646 \u0627\u0644\u0646\u0648\u0639 \u0627\u0644\u0645\u062D\u062F\u062F \u0636\u0645\u0646 \xAB\u063A\u064A\u0631 \u0645\u0639\u064A\u0651\u0646\xBB.',
  "tags.currentOnly": "\u0641\u0642\u0637 {tag} \u0627\u0644\u062D\u0627\u0644\u064A",
  "tags.currentTitle": "\u0625\u0638\u0647\u0627\u0631 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0627\u0644\u0645\u0648\u0633\u0648\u0645\u0629 \u0641\u0642\u0637 \u0628\u0627\u0644\u0648\u0633\u0645 \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A \u0644\u0644\u0645\u062C\u0644\u062F \u0627\u0644\u062D\u0627\u0644\u064A",
  "tags.currentBadge": "\u25CF \u0627\u0644\u062D\u0627\u0644\u064A",
  "tags.unassigned": "\u063A\u064A\u0631 \u0645\u0639\u064A\u0651\u0646 {kind} ({count})",
  "tags.unassignedNote": "\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0628\u062F\u0648\u0646 \u0648\u0633\u0645 {kind}",
  "tags.unassignedAll": "\u063A\u064A\u0631 \u0645\u0639\u064A\u0651\u0646 ({count})",
  "tags.unassignedAllNote": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0648\u0633\u0648\u0645 \u0628\u0639\u062F. \u0623\u0636\u0641 \u0648\u0633\u0648\u0645\u064B\u0627 \u0628\u0627\u0644\u0636\u063A\u0637 \u0639\u0644\u0649 \uFF0B \u0639\u0644\u0649 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0648\u0633\u062A\u064F\u062C\u0645\u064E\u0651\u0639 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u062D\u0633\u0628 \u0627\u0644\u0648\u0633\u0645 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627.",
  "tags.groupStats": "{count} \u0645\u0631\u0627\u062C\u0639\u0627\u062A \xB7 \u0639\u0628\u0631 {projects} \u0645\u0634\u0627\u0631\u064A\u0639",
  "tags.groupStatsCount": "{count} \u0645\u0631\u0627\u062C\u0639\u0627\u062A",
  "tags.filtering": "\u0627\u0644\u062A\u0635\u0641\u064A\u0629:",
  "tags.clearFilter": "\u0645\u0633\u062D \u0639\u0627\u0645\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0629",
  "tags.clearAll": "\u0645\u0633\u062D \u0639\u0648\u0627\u0645\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0629 \u0648\u0627\u0644\u0628\u062D\u062B",
  "tags.emptyTitle": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0645\u0637\u0627\u0628\u0642\u0629",
  "tags.emptySub": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0631\u0627\u062C\u0639\u0627\u062A \u062A\u0637\u0627\u0628\u0642 \u0639\u0627\u0645\u0644 \u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u0648\u0633\u0645 \u0627\u0644\u062D\u0627\u0644\u064A \u0623\u0648 \u0639\u0628\u0627\u0631\u0629 \u0627\u0644\u0628\u062D\u062B \u0623\u0648 \u0639\u0627\u0645\u0644 \u062A\u0635\u0641\u064A\u0629 \xAB\u0627\u0644\u062D\u0627\u0644\u064A \u0641\u0642\u0637\xBB. \u062C\u0631\u0651\u0628 \u0645\u0633\u062D\u0647\u0627.",
  "tags.emptyNoTags": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0645\u0648\u0633\u0648\u0645\u0629 \u0628\u0639\u062F",
  "tags.emptyNoTagsHint": "\u0623\u0646\u0634\u0626 \u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0648\u0633\u0648\u0645\u060C \u0623\u0648 \u0623\u0636\u0641 \u0648\u0633\u0648\u0645\u064B\u0627 \u0645\u0646 \u0639\u0631\u0636 \xAB\u062D\u0633\u0628 \u0627\u0644\u0648\u0633\u0648\u0645\xBB \u0628\u0639\u062F \u0625\u0646\u0634\u0627\u0626\u0647\u0627.",
  "tags.loadFailed": "\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A: {error}",
  "tags.searchPlaceholder": "\u0627\u0644\u0628\u062D\u062B \u0641\u064A \u0627\u0644\u0639\u0646\u0627\u0648\u064A\u0646\u2026",
  "tags.addPlaceholder": "kind:value\u060C \u0627\u0636\u063A\u0637 Enter \u0644\u0644\u0625\u0636\u0627\u0641\u0629",
  "tags.addButton": "\u0625\u0636\u0627\u0641\u0629",
  "tags.addHint": "\u0646\u0648\u0639 \u0628\u062D\u0631\u0648\u0641 \u0635\u063A\u064A\u0631\u0629 + \u0646\u0642\u0637\u062A\u0627\u0646 + \u0642\u064A\u0645\u0629\u060C \u0645\u062B\u0644 pr:12, repo:demo",
  "tags.invalidFormat": "\u062A\u0646\u0633\u064A\u0642 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D: \u0627\u0644\u0645\u062A\u0648\u0642\u0639 kind:value.",
  "tags.duplicate": "\u0627\u0644\u0648\u0633\u0645 \u0645\u0648\u062C\u0648\u062F \u0628\u0627\u0644\u0641\u0639\u0644.",
  "tags.limit": "\u064A\u0645\u0643\u0646 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0623\u0646 \u062A\u062D\u0645\u0644 {max} \u0648\u0633\u0648\u0645 \u0643\u062D\u062F \u0623\u0642\u0635\u0649.",
  "tags.saved": "\u062A\u0645 \u0627\u0644\u062D\u0641\u0638",
  "tags.saveFailed": "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u0648\u0633\u0648\u0645: {error}",
  "tags.removeTitle": "\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0648\u0633\u0645 {tag}",
  "tags.noTagsOnReview": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0648\u0633\u0648\u0645",
  "tags.reviewsPane": "\u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A",
  "tags.collapseList": "\u0637\u064A \u0627\u0644\u0642\u0627\u0626\u0645\u0629",
  "tags.expandList": "\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0642\u0627\u0626\u0645\u0629",
  "tags.collapseGroup": "\u0637\u064A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629",
  "tags.expandGroup": "\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629",
  "tags.loading": "\u062C\u0627\u0631\u064D \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A\u2026",
  "tags.projectPill": "\u0627\u0644\u0645\u0634\u0631\u0648\u0639:",
  "explain.placeholder": "\u0623\u064A \u062A\u062F\u0641\u0642 \u0628\u064A\u0627\u0646\u0627\u062A \u062A\u0631\u064A\u062F \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644 \u0631\u0633\u0645\u0647\u061F (\u0645\u062B\u0627\u0644: \xAB\u062A\u062F\u0641\u0642 \u062A\u0633\u0644\u064A\u0645 \u0645\u0631\u0643\u0632 \u0627\u0644\u062A\u0643\u0644\u0641\u0629\xBB)",
  "explain.draftPrompt": "\u0635\u064A\u0627\u063A\u0629 \u0645\u0637\u0627\u0644\u0628\u0629",
  "explain.cancel": "\u0625\u0644\u063A\u0627\u0621",
  "explain.explainFlow": "\u0634\u0631\u062D \u0627\u0644\u062A\u062F\u0641\u0642",
  "explain.quickDraftTitle": "\u0625\u0639\u062F\u0627\u062F \u0645\u0633\u0648\u062F\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0645\u0646 git diff \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Small Model \u0641\u064A OpenChamber (\u0642\u064A\u062F \u0645\u0639\u0631\u0648\u0641: \u064A\u0642\u0631\u0623 git diff \u0648\u062D\u062F\u0647 \u0648\u0644\u0627 \u064A\u0633\u062C\u0651\u0644 \u0642\u0631\u0627\u0631\u0627\u062A \u0627\u0644\u062F\u0631\u062F\u0634\u0629)",
  "explain.drafting": "\u062C\u0627\u0631\u064D \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026",
  "explain.quickDraft": "\u0645\u0633\u0648\u062F\u0629 \u0633\u0631\u064A\u0639\u0629",
  "explain.reviewInChat": "\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u064A \u0627\u0644\u062F\u0631\u062F\u0634\u0629",
  "explain.muteTitle": "\u0625\u062E\u0641\u0627\u0621 \u062A\u0645\u064A\u064A\u0632 \u0627\u0644\u062A\u0630\u0643\u064A\u0631 \u0644\u0647\u0630\u0627 \u0627\u0644\u0625\u064A\u062F\u0627\u0639",
  "explain.mute": "\u0643\u062A\u0645",
  "canvas.noDiagrams": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u062E\u0637\u0637\u0627\u062A \u0641\u064A \u0647\u0630\u0647 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0639\u062F.",
  "canvas.noDiagramsTitle": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u062E\u0637\u0637\u0627\u062A Whiteboard \u0628\u0639\u062F",
  "canvas.noDiagramsTitleFor": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u062E\u0637\u0637\u0627\u062A Whiteboard \u0644\u0644\u0645\u0634\u0631\u0648\u0639 {project} \u0628\u0639\u062F",
  "canvas.emptyHint": "\u0627\u0637\u0644\u0628 \u0645\u0646 \u0648\u0643\u064A\u0644 OpenCode \u0634\u0631\u062D \u062A\u062F\u0641\u0642 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0641\u064A \u0623\u064A \u0641\u0631\u0639\u060C \u0623\u0648 \u0645\u0631\u0627\u062C\u0639\u0629 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0627\u0644\u0641\u0631\u0639 \u0628\u0645\u062E\u0637\u0637\u0627\u062A \u0645\u0631\u062A\u0628\u0637\u0629 \u0628\u0645\u0648\u0627\u0636\u0639 \u0641\u064A \u0627\u0644\u0634\u064A\u0641\u0631\u0629.",
  "canvas.openWorkspaceHint": "\u0627\u0641\u062A\u062D \u0645\u0633\u0627\u062D\u0629 \u0639\u0645\u0644 \u0645\u0634\u0631\u0648\u0639 \u0641\u064A OpenChamber \u0644\u0644\u0627\u0637\u0644\u0627\u0639 \u0639\u0644\u0649 \u0645\u0631\u0627\u062C\u0639\u0627\u062A Whiteboard.",
  "canvas.explainPlaceholder": "\u0627\u0634\u0631\u062D \u062A\u062F\u0641\u0642 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0641\u064A\u2026 (\u0645\u062B\u0627\u0644: \xAB\u0645\u0631\u0628\u0639 \u062D\u0648\u0627\u0631 \u0627\u0644\u062A\u0633\u0644\u064A\u0645\xBB)",
  "canvas.explainDataFlow": "\u0634\u0631\u062D \u062A\u062F\u0641\u0642 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
  "canvas.quickDraftTitle": "\u0625\u0639\u062F\u0627\u062F \u0645\u0633\u0648\u062F\u0629 \u0645\u0631\u0627\u062C\u0639\u0629 \u0645\u0628\u0627\u0634\u0631\u0629 \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Small Model \u0641\u064A OpenChamber (\u0642\u064A\u062F \u0645\u0639\u0631\u0648\u0641: \u064A\u0642\u0631\u0623 git diff \u0648\u062D\u062F\u0647 \u0648\u0644\u0627 \u064A\u0633\u062C\u0651\u0644 \u0642\u0631\u0627\u0631\u0627\u062A \u0627\u0644\u062F\u0631\u062F\u0634\u0629)",
  "canvas.draftingReview": "\u062C\u0627\u0631\u064D \u0625\u0639\u062F\u0627\u062F \u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629\u2026",
  "canvas.quickDraftSmallModel": "\u0645\u0633\u0648\u062F\u0629 \u0633\u0631\u064A\u0639\u0629 (Small Model)",
  "canvas.reviewBranchDiffChat": "\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u0631\u0648\u0642 \u0627\u0644\u0641\u0631\u0639 (\u062F\u0631\u062F\u0634\u0629)",
  "canvas.resizeTitle": "\u0627\u0633\u062D\u0628 \u0644\u062A\u063A\u064A\u064A\u0631 \u062D\u062C\u0645 \u0644\u0648\u062D\u0629 \u0627\u0644\u0631\u0633\u0645 \u0648\u0627\u0644\u0644\u0648\u062D\u0629 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u0629",
  "canvas.layoutFailed": "\u062A\u0639\u0630\u0631 \u062A\u0631\u062A\u064A\u0628 \u0639\u0646\u0627\u0635\u0631 \u0627\u0644\u0645\u062E\u0637\u0637: {message}",
  "canvas.prev": "\u0627\u0644\u0633\u0627\u0628\u0642",
  "canvas.next": "\u0627\u0644\u062A\u0627\u0644\u064A",
  "canvas.start": "\u0628\u062F\u0621",
  "canvas.reset": "\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637",
  "canvas.walkthroughSteps": "\u0639\u0631\u0636 \u062E\u0637\u0648\u0629 \u0628\u062E\u0637\u0648\u0629 (\u0639\u062F\u062F \u0627\u0644\u062E\u0637\u0648\u0627\u062A: {count})",
  "canvas.stepProgress": "\u0627\u0644\u062E\u0637\u0648\u0629 {index}/{total}",
  "canvas.stepProgressLabel": "\u0627\u0644\u062E\u0637\u0648\u0629 {index}/{total}: {label}",
  "canvas.stepLabel": "\u0627\u0644\u062E\u0637\u0648\u0629 {n}",
  "canvas.askAgent": "\u0627\u0633\u0623\u0644 \u0627\u0644\u0648\u0643\u064A\u0644",
  "canvas.askAgentTitle": "\u0627\u0633\u0623\u0644 \u0648\u0643\u064A\u0644 OpenCode \u0639\u0646 \u0647\u0630\u0647 \u0627\u0644\u0639\u0642\u062F\u0629",
  "canvas.sequenceNoParticipants": "\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0627\u0631\u0643\u0648\u0646 \u0641\u064A \u0645\u062E\u0637\u0637 \u0627\u0644\u062A\u0633\u0644\u0633\u0644 \u0628\u0639\u062F.",
  "canvas.sequenceNoMessages": "\u0644\u0645 \u062A\u064F\u0633\u062C\u0651\u0644 \u0631\u0633\u0627\u0626\u0644 \u062A\u0633\u0644\u0633\u0644 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u062E\u0637\u0637 \u0628\u0639\u062F.",
  "nodeKind.service": "\u062E\u062F\u0645\u0629",
  "nodeKind.component": "\u0645\u0643\u0648\u0651\u0646",
  "nodeKind.database": "\u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A",
  "nodeKind.actor": "\u062C\u0647\u0629 \u0641\u0627\u0639\u0644\u0629",
  "nodeKind.function": "\u062F\u0627\u0644\u0629",
  "nodeKind.entity": "\u0643\u064A\u0627\u0646",
  "changeStatus.added": "\u0645\u0636\u0627\u0641",
  "changeStatus.modified": "\u0645\u0639\u062F\u0651\u0644",
  "changeStatus.deleted": "\u0645\u062D\u0630\u0648\u0641",
  "changeStatus.unchanged": "\u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631",
  "severity.security": "\u0623\u0645\u0646\u064A",
  "severity.breaking": "\u062A\u063A\u064A\u064A\u0631 \u063A\u064A\u0631 \u0645\u062A\u0648\u0627\u0641\u0642",
  "severity.warning": "\u062A\u062D\u0630\u064A\u0631",
  "severity.info": "\u0645\u0644\u0627\u062D\u0638\u0629",
  "category.logic": "\u0645\u0646\u0637\u0642",
  "category.test": "\u0627\u062E\u062A\u0628\u0627\u0631",
  "category.docs": "\u062A\u0648\u062B\u064A\u0642",
  "category.config": "\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
  "category.generated": "\u0645\u0648\u0644\u0651\u062F",
  "importance.high": "\u0639\u0627\u0644\u064A\u0629",
  "importance.medium": "\u0645\u062A\u0648\u0633\u0637\u0629",
  "importance.low": "\u0645\u0646\u062E\u0641\u0636\u0629",
  "autonomy.agent-autonomous": "\u0628\u0642\u0631\u0627\u0631 \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644",
  "autonomy.user-directed": "\u0628\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645",
  "diff.verifiedCount": "\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0646\u0637\u0642 \u0627\u0644\u062A\u064A \u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646\u0647\u0627: {verified}/{total}",
  "diff.foldedNonLogic": "\u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0637\u0648\u064A\u0629 \u062E\u0627\u0631\u062C \u0641\u0626\u0629 \u0627\u0644\u0645\u0646\u0637\u0642: {count}",
  "diff.unexplainedCount": "\u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D: {count}",
  "diff.verifyLogic": "\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0646\u0637\u0642",
  "diff.reset": "\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637",
  "diff.lensesLabel": "\u0632\u0648\u0627\u064A\u0627 \u0627\u0644\u0639\u0631\u0636",
  "diff.lensAll": "\u0627\u0644\u0643\u0644 ({count})",
  "diff.filterAll": "\u0627\u0644\u0643\u0644",
  "diff.filterLogic": "\u0627\u0644\u0645\u0646\u0637\u0642 \u0641\u0642\u0637",
  "diff.filterUnexplained": "\u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D",
  "diff.filterTests": "\u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A",
  "diff.filterDocs": "\u0627\u0644\u062A\u0648\u062B\u064A\u0642",
  "diff.filterOther": "\u0623\u062E\u0631\u0649",
  "diff.searchPlaceholder": "\u062A\u0635\u0641\u064A\u0629 \u062D\u0633\u0628 \u0627\u0644\u0645\u0644\u0641 \u0623\u0648 \u0627\u0644\u0631\u0645\u0632 (/)",
  "diff.loading": "\u062C\u0627\u0631\u064D \u062A\u062D\u0645\u064A\u0644 git diff...",
  "diff.emptyNoChanges": "\u0644\u0645 \u062A\u0638\u0647\u0631 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0641\u064A \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0639\u0646\u062F \u0645\u0642\u0627\u0631\u0646\u0629 \u0627\u0644\u0641\u0631\u0639\u064A\u0646.",
  "diff.emptyNoMatch": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0644\u0641\u0627\u062A \u0645\u062A\u063A\u064A\u0631\u0629 \u062A\u0637\u0627\u0628\u0642 \u0639\u0627\u0645\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u0645\u062D\u062F\u062F.",
  "diff.verifiedTitleOn": "\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0644\u0641 (\u0627\u0646\u0642\u0631 \u0644\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0639\u0644\u0627\u0645\u0629)",
  "diff.verifiedTitleOff": "\u0648\u0636\u0639 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u062A\u062D\u0642\u0642 \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641",
  "diff.highlightTitle": "\u0625\u0628\u0631\u0627\u0632 \u0639\u0642\u062F \u0627\u0644\u0645\u062E\u0637\u0637 \u0648\u062D\u0648\u0627\u0641\u0647 \u0627\u0644\u062A\u064A \u062A\u0634\u064A\u0631 \u0625\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641",
  "diff.canvas": "\u0644\u0648\u062D\u0629 \u0627\u0644\u0631\u0633\u0645",
  "diff.unexplainedTitle": "\u0645\u0644\u0641 \u0645\u0646\u0637\u0642 \u0645\u0639\u062F\u0651\u0644 \u0644\u0627 \u062A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647 \u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A \u0623\u0648 \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0623\u0648 \u0645\u0644\u062E\u0635\u0627\u062A \u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u064A\u0629",
  "diff.unexplainedBadge": "\u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D",
  "diff.overrides_one": "\u0627\u0644\u0645\u0644\u062E\u0635\u0627\u062A: {count}",
  "diff.overrides_many": "\u0627\u0644\u0645\u0644\u062E\u0635\u0627\u062A: {count}",
  "diff.notReferenced": "\u0644\u0627 \u062A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647 \u0623\u064A \u0639\u0642\u062F\u0629 \u0623\u0648 \u062D\u0627\u0641\u0629 \u0641\u064A \u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A \u0648\u0644\u0627 \u0623\u064A \u0642\u0631\u0627\u0631.",
  "diff.symbolTitle": "{kind} {symbol} (\u0627\u0644\u0623\u0633\u0637\u0631 {start}-{end}\u060C {source})",
  "diff.pseudocodeSummary": "\u0645\u0644\u062E\u0635 \u0628\u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u064A\u0629",
  "diff.resummarizeTitle": "\u0625\u0639\u0627\u062F\u0629 \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0645\u0644\u062E\u0635 \u0628\u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u064A\u0629 \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Small Model \u0641\u064A OpenChamber",
  "diff.summarizing": "\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u0644\u062E\u064A\u0635\u2026",
  "diff.resummarize": "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0644\u062E\u064A\u0635",
  "diff.hideRawDiff": "\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u0641\u0631\u0648\u0642 \u0627\u0644\u062E\u0627\u0645",
  "diff.showRawDiff": "\u0639\u0631\u0636 \u0627\u0644\u0641\u0631\u0648\u0642 \u0627\u0644\u062E\u0627\u0645",
  "diff.noPseudocode": "\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0644\u062E\u0635 \u0628\u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u064A\u0629 \u0628\u0639\u062F.",
  "diff.summarizeTitle": "\u062A\u0644\u062E\u064A\u0635 \u0627\u0644\u062F\u0648\u0627\u0644 \u0648\u0645\u0642\u0627\u0637\u0639 \u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629 \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Small Model \u0641\u064A OpenChamber",
  "diff.summarizeSmallModel": "\u062A\u0644\u062E\u064A\u0635 (Small Model)",
  "diff.binaryOrEmpty": "\u0627\u0644\u0641\u0631\u0648\u0642 \u062B\u0646\u0627\u0626\u064A\u0629 \u0623\u0648 \u0641\u0627\u0631\u063A\u0629 ({status})",
  "decisions.all": "\u0627\u0644\u0643\u0644",
  "decisions.agentAutonomous": "\u0628\u0642\u0631\u0627\u0631 \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644",
  "decisions.userDirected": "\u0628\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645",
  "decisions.emptyHint": "\u0644\u0645 \u062A\u064F\u0633\u062C\u0651\u0644 \u0642\u0631\u0627\u0631\u0627\u062A \u0644\u0647\u0630\u0647 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0639\u062F. \u0642\u064A\u062F \u0645\u0639\u0631\u0648\u0641: \u062A\u0639\u062A\u0645\u062F \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 (Small Model) \u0639\u0644\u0649 git diff \u0648\u062D\u062F\u0647 \u0648\u0644\u0627 \u062A\u0633\u062C\u0651\u0644 \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A. \u0627\u062E\u062A\u0631 \xAB\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u064A \u0627\u0644\u062F\u0631\u062F\u0634\u0629\xBB \u0641\u064A \u062C\u0644\u0633\u0629 \u0627\u0644\u0628\u0631\u0645\u062C\u0629\u060C \u0623\u0648 \u0641\u0639\u0651\u0644 Settings \u2192 Decisions: Live Loop \u0644\u064A\u0633\u062C\u0651\u0644 \u0627\u0644\u0648\u0643\u064A\u0644 \u0639\u0628\u0631 whiteboard_add_decision \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0627\u0644\u062A\u064A \u0627\u062A\u062E\u0630\u0647\u0627 \u0628\u0646\u0641\u0633\u0647 \u0648\u062A\u0644\u0643 \u0627\u0644\u062A\u064A \u0627\u062A\u062E\u0630\u0647\u0627 \u0628\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645.",
  "decisions.emptyFilter": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0642\u0631\u0627\u0631\u0627\u062A \u062A\u0637\u0627\u0628\u0642 \u0639\u0627\u0645\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0629 \u0647\u0630\u0627.",
  "decisions.alternatives": "\u0627\u0644\u0628\u062F\u0627\u0626\u0644 \u0627\u0644\u062A\u064A \u062F\u064F\u0631\u0633\u062A:",
  "decisions.askAgent": "\u0627\u0633\u0623\u0644 \u0627\u0644\u0648\u0643\u064A\u0644 \u0639\u0646 \u0647\u0630\u0627 \u0627\u0644\u0642\u0631\u0627\u0631",
  "flow.overview": "\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629",
  "flow.steps": "\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062A\u062F\u0641\u0642 ({count})",
  "flow.anchoredComponents": "\u0627\u0644\u0645\u0643\u0648\u0651\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u062A\u0628\u0637\u0629 \u0628\u0627\u0644\u0634\u064A\u0641\u0631\u0629 ({count})",
  "snippet.anchoredCode": "\u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0645\u0631\u062A\u0628\u0637\u0629",
  "snippet.viewInDiff": "\u0639\u0631\u0636 \u0641\u064A \u0627\u0644\u0641\u0631\u0648\u0642",
  "snippet.close": "\u0625\u063A\u0644\u0627\u0642",
  "snippet.loading": "\u062C\u0627\u0631\u064D \u062A\u062D\u0645\u064A\u0644 \u0645\u0642\u062A\u0637\u0641 \u0627\u0644\u0645\u0644\u0641...",
  "callouts.title": "\u0627\u0644\u062A\u0646\u0628\u064A\u0647\u0627\u062A \u0648\u0627\u0644\u0645\u062E\u0627\u0637\u0631 ({n})",
  "md.title": "# \u0645\u0631\u0627\u062C\u0639\u0629 Whiteboard: {summary}",
  "md.scope": "- **\u0627\u0644\u0646\u0637\u0627\u0642:** {scope}{shaNote}",
  "md.reviewId": "- **\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629:** `{id}`",
  "md.updated": "- **\u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B:** {updatedAt}",
  "md.parentReview": "- **\u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0623\u0645 \u0641\u064A \u0627\u0644\u0633\u0644\u0633\u0644\u0629:** `{parentId}`",
  "md.calloutsHeading": "## \u0627\u0644\u062A\u0646\u0628\u064A\u0647\u0627\u062A \u0648\u0627\u0644\u0645\u062E\u0627\u0637\u0631",
  "md.diagramsHeading": "## \u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A",
  "md.decisionsHeading": "## \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A",
  "md.changedFilesHeading": "## \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629",
  "md.otherChangedFilesHeading": "### \u0645\u0644\u0641\u0627\u062A \u0645\u062A\u063A\u064A\u0631\u0629 \u0623\u062E\u0631\u0649",
  "md.tableHeader": "| \u0627\u0644\u0645\u0644\u0641 | \u0627\u0644\u0641\u0626\u0629 | \u0627\u0644\u0641\u0631\u0648\u0642 |",
  "md.rationale": "\u0627\u0644\u0645\u0628\u0631\u0631\u0627\u062A: {text}",
  "md.alternatives": "\u0627\u0644\u0628\u062F\u0627\u0626\u0644 \u0627\u0644\u062A\u064A \u062F\u064F\u0631\u0633\u062A: {text}",
  "md.explainFlow": "\u0634\u0631\u062D \u0627\u0644\u062A\u062F\u0641\u0642",
  "md.step": "\u062E\u0637\u0648\u0629",
  "wb.untitled": "\u0645\u0631\u0627\u062C\u0639\u0629 Whiteboard",
  "wb.explainFlow": "\u0634\u0631\u062D \u0627\u0644\u062A\u062F\u0641\u0642",
  "wb.updated": "\u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B: {time} UTC",
  "wb.toggleTheme": "\u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0638\u0647\u0631",
  "wb.filesSummary": "\u0627\u0644\u0645\u0644\u0641\u0627\u062A: {files} (\u0645\u0646\u0647\u0627 {logic} \u0644\u0644\u0645\u0646\u0637\u0642\u060C +{add}/-{del})",
  "wb.calloutsCount": "\u0627\u0644\u062A\u0646\u0628\u064A\u0647\u0627\u062A: {count}",
  "wb.decisionsCount": "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A: {count}",
  "wb.sessionReviewed": "\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0646\u0637\u0642 \u0627\u0644\u062A\u064A \u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646\u0647\u0627 \u0641\u064A \u0627\u0644\u062C\u0644\u0633\u0629: {verified}/{total}",
  "wb.unexplainedFilter": "\u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "\u062A\u0635\u063A\u064A\u0631 -",
  "wb.fit": "\u0645\u0644\u0627\u0621\u0645\u0629 ({percent}%)",
  "wb.zoomIn": "\u062A\u0643\u0628\u064A\u0631 +",
  "wb.selectedAnchor": "\u0645\u0648\u0636\u0639 \u0627\u0644\u0634\u064A\u0641\u0631\u0629 \u0627\u0644\u0645\u062D\u062F\u062F: {anchor}",
  "wb.clear": "\u0645\u0633\u062D",
  "wb.calloutsTitle": "\u0627\u0644\u062A\u0646\u0628\u064A\u0647\u0627\u062A \u0648\u0627\u0644\u0645\u062E\u0627\u0637\u0631 ({count})",
  "wb.severity.security": "\u0623\u0645\u0646\u064A",
  "wb.severity.breaking": "\u062A\u063A\u064A\u064A\u0631 \u063A\u064A\u0631 \u0645\u062A\u0648\u0627\u0641\u0642",
  "wb.severity.warning": "\u062A\u062D\u0630\u064A\u0631",
  "wb.severity.info": "\u0645\u0639\u0644\u0648\u0645\u0629",
  "wb.decisionsTitle": "\u0633\u062C\u0644 \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A ({count})",
  "wb.decisionsAll": "\u0627\u0644\u0643\u0644 ({count})",
  "wb.autonomyAgentTab": "\u0628\u0642\u0631\u0627\u0631 \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644",
  "wb.autonomyUserTab": "\u0628\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645",
  "wb.autonomy.agent-autonomous": "\u0628\u0642\u0631\u0627\u0631 \u0645\u0646 \u0627\u0644\u0648\u0643\u064A\u0644",
  "wb.autonomy.user-directed": "\u0628\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645",
  "wb.alternatives": "\u0627\u0644\u0628\u062F\u0627\u0626\u0644 \u0627\u0644\u062A\u064A \u062F\u064F\u0631\u0633\u062A:",
  "wb.changedFilesTitle": "\u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629 ({count})",
  "wb.searchPlaceholder": "\u062A\u0635\u0641\u064A\u0629 \u062D\u0633\u0628 \u0627\u0644\u0645\u0644\u0641 \u0623\u0648 \u0627\u0644\u0631\u0645\u0632 (/)",
  "wb.lenses": "\u0632\u0648\u0627\u064A\u0627 \u0627\u0644\u0639\u0631\u0636:",
  "wb.all": "\u0627\u0644\u0643\u0644",
  "wb.filesAll": "\u0627\u0644\u0643\u0644 ({count})",
  "wb.filterLogic": "\u0627\u0644\u0645\u0646\u0637\u0642 \u0641\u0642\u0637",
  "wb.filterTests": "\u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A",
  "wb.filterDocs": "\u0627\u0644\u062A\u0648\u062B\u064A\u0642",
  "wb.noMatch": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0644\u0641\u0627\u062A \u062A\u0637\u0627\u0628\u0642 \u0639\u0627\u0645\u0644 \u0627\u0644\u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u062D\u0627\u0644\u064A.",
  "wb.markReviewed": "\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0644\u0641 \u0643\u0645\u0631\u0627\u062C\u064E\u0639 \u0641\u064A \u0647\u0630\u0647 \u0627\u0644\u062C\u0644\u0633\u0629",
  "wb.unexplainedBadge": "\u063A\u064A\u0631 \u0645\u0634\u0631\u0648\u062D",
  "wb.showSummary": "\u0639\u0631\u0636 \u0627\u0644\u0645\u0644\u062E\u0635",
  "wb.showRawDiff": "\u0639\u0631\u0636 \u0627\u0644\u0641\u0631\u0648\u0642 \u0627\u0644\u062E\u0627\u0645",
  "wb.importance.high": "\u0639\u0627\u0644\u064A\u0629",
  "wb.importance.medium": "\u0645\u062A\u0648\u0633\u0637\u0629",
  "wb.importance.low": "\u0645\u0646\u062E\u0641\u0636\u0629",
  "wb.nodeKind.service": "\u062E\u062F\u0645\u0629",
  "wb.nodeKind.component": "\u0645\u0643\u0648\u0651\u0646",
  "wb.nodeKind.database": "\u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A",
  "wb.nodeKind.actor": "\u062C\u0647\u0629 \u0641\u0627\u0639\u0644\u0629",
  "wb.nodeKind.function": "\u062F\u0627\u0644\u0629",
  "wb.nodeKind.entity": "\u0643\u064A\u0627\u0646",
  "wb.changeStatus.added": "\u0645\u0636\u0627\u0641",
  "wb.changeStatus.modified": "\u0645\u0639\u062F\u0651\u0644",
  "wb.changeStatus.deleted": "\u0645\u062D\u0630\u0648\u0641",
  "wb.changeStatus.unchanged": "\u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631",
  "serviceClient.noService": "\u0644\u0645 \u062A\u064F\u0639\u062A\u0645\u062F \u062E\u062F\u0645\u0629 Whiteboard \u0627\u0644\u0645\u062D\u0644\u064A\u0629 \u0628\u0639\u062F. \u0641\u0639\u0651\u0644\u0647\u0627 \u0641\u064A Settings \u2192 Extensions.",
  "serviceClient.disabled": "\u0625\u0636\u0627\u0641\u0629 Whiteboard \u0645\u0639\u0637\u0651\u0644\u0629 \u0641\u064A Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "\u0623\u0639\u0627\u062F\u062A \u0627\u0644\u062E\u062F\u0645\u0629 \u0628\u064A\u0627\u0646\u0627\u062A JSON \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 ({status}).",
  "serviceClient.httpStatus": "\u0623\u0639\u0627\u062F\u062A \u0627\u0644\u062E\u062F\u0645\u0629 \u062D\u0627\u0644\u0629 HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "\u062D\u062C\u0645 \u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0637\u0644\u0628 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0633\u0645\u0648\u062D.",
  "serviceError.DIR_REQUIRED": '\u0645\u0639\u0627\u0645\u0644 \u0627\u0644\u0627\u0633\u062A\u0639\u0644\u0627\u0645 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 "dir" \u0645\u0641\u0642\u0648\u062F.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0645\u062C\u0644\u062F \u0627\u0644\u0645\u0634\u0631\u0648\u0639: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u0642\u064A\u0645\u0629 \u0627\u0644\u0645\u0639\u0627\u0645\u0644 "{value}" \u0644\u064A\u0633\u062A \u0639\u062F\u062F\u0627\u064B \u0635\u062D\u064A\u062D\u0627\u064B \u0635\u0627\u0644\u062D\u0627\u064B.',
  "serviceError.BODY_INVALID_JSON": "\u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0637\u0644\u0628 \u0628\u0635\u064A\u063A\u0629 JSON \u0635\u0627\u0644\u062D\u0629.",
  "serviceError.BODY_NOT_OBJECT": "\u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0637\u0644\u0628 \u0643\u0627\u0626\u0646 JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '\u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0642\u064A\u0645\u0629 "overrides" \u0645\u0635\u0641\u0648\u0641\u0629.',
  "serviceError.UNAUTHORIZED": "\u063A\u064A\u0631 \u0645\u0635\u0631\u0651\u062D \u0628\u0647",
  "serviceError.INVALID_SESSION_EVENT": "\u0628\u064A\u0627\u0646\u0627\u062A \u062D\u062F\u062B \u0627\u0644\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629.",
  "serviceError.INVALID_DECISION_TRACKING": '\u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0642\u064A\u0645\u0629 decisionTracking \u0625\u0645\u0627 "on-demand" \u0623\u0648 "live-loop".',
  "serviceError.INVALID_BASE_REF": '\u0642\u064A\u0645\u0629 baseRef \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629: "{ref}".',
  "serviceError.INVALID_HEAD_REF": '\u0642\u064A\u0645\u0629 headRef \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": '\u062D\u0642\u0644 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 "summary" \u0645\u0637\u0644\u0648\u0628.',
  "serviceError.INVALID_REVIEW_ID": '\u0642\u064A\u0645\u0629 reviewId \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": '\u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 "{reviewId}".',
  "serviceError.NO_VALID_OVERRIDES": "\u0644\u0645 \u062A\u064F\u0642\u062F\u0651\u064E\u0645 \u0628\u062F\u0627\u0626\u0644 \u0635\u0627\u0644\u062D\u0629 \u0644\u0645\u0642\u0627\u0637\u0639 \u0627\u0644\u0641\u0631\u0648\u0642.",
  "serviceError.INVALID_EXPORT_FORMAT": '\u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0642\u064A\u0645\u0629 format \u0625\u0645\u0627 "html" \u0623\u0648 "markdown".',
  "serviceError.NOT_FOUND": "\u062A\u0639\u0630\u0631 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0631\u062F",
  "serviceError.INTERNAL_ERROR": "\u062E\u0637\u0623 \u062F\u0627\u062E\u0644\u064A \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645",
  "serviceError.INVALID_FILE_PATH": "\u0645\u0633\u0627\u0631 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0646\u0633\u0628\u064A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D.",
  "serviceError.PATH_ESCAPES_PROJECT": "\u064A\u0634\u064A\u0631 \u0627\u0644\u0645\u0633\u0627\u0631 \u0625\u0644\u0649 \u0645\u0648\u0642\u0639 \u062E\u0627\u0631\u062C \u0645\u062C\u0644\u062F \u0627\u0644\u0645\u0634\u0631\u0648\u0639.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u064A\u0634\u064A\u0631 \u0627\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0631\u0645\u0632\u064A \u0625\u0644\u0649 \u0645\u0648\u0642\u0639 \u062E\u0627\u0631\u062C \u0645\u062C\u0644\u062F \u0627\u0644\u0645\u0634\u0631\u0648\u0639.",
  "serviceError.FILE_NOT_FOUND": "\u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641: {path}",
  "serviceError.NOT_REGULAR_FILE": "\u0627\u0644\u0647\u062F\u0641 \u0644\u064A\u0633 \u0645\u0644\u0641\u0627\u064B \u0639\u0627\u062F\u064A\u0627\u064B: {path}",
  "serviceError.INVALID_TAGS": "\u0648\u0633\u0648\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629."
};

// src/shared/locales/he.ts
var HE = {
  "common.noProject": "\u05D0\u05D9\u05DF \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8",
  "common.refresh": "\u05E8\u05E2\u05E0\u05D5\u05DF",
  "common.close": "\u05E1\u05D2\u05D9\u05E8\u05D4",
  "common.askAgent": "\u05E9\u05D0\u05DC\u05D4 \u05DC\u05E1\u05D5\u05DB\u05DF",
  "time.justNow": "\u05D6\u05D4 \u05E2\u05EA\u05D4",
  "time.minutesAgo": "\u05DC\u05E4\u05E0\u05D9 {n} \u05D3\u05E7\u05F3",
  "time.hoursAgo": "\u05DC\u05E4\u05E0\u05D9 {n} \u05E9\u05E2\u05F3",
  "time.daysAgo": "\u05DC\u05E4\u05E0\u05D9 {n} \u05D9\u05DE\u05D9\u05DD",
  "status.nudging": "\u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5: {count} (+{add}/-{del} \u05DC\u05E2\u05D5\u05DE\u05EA {base}) \u2014 \u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05E1\u05E7\u05D9\u05E8\u05D4 \u05DC\u05E7\u05D5\u05DE\u05D9\u05D8 \u05D4\u05D6\u05D4",
  "status.fresh": "\u05E0\u05E1\u05E7\u05E8 \u2022 {head} \u05E2\u05D3\u05DB\u05E0\u05D9",
  "status.changedVsBase": "\u05E7\u05D1\u05E6\u05D9\u05DD \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5 \u05DC\u05E2\u05D5\u05DE\u05EA {base}: {total}, \u05DE\u05D4\u05DD \u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4: {logic}",
  "status.ready": "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05D4\u05DB\u05D9\u05DF \u05D8\u05D9\u05D5\u05D8\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4 \u05D0\u05D5 \u05DC\u05D4\u05E1\u05D1\u05D9\u05E8 \u05EA\u05D4\u05DC\u05D9\u05DA",
  "toast.promptDrafted": "\u05D4\u05D5\u05DB\u05E0\u05D4 \u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05E1\u05E7\u05D9\u05E8\u05EA Whiteboard \u05D1\u05E9\u05D3\u05D4 \u05D4\u05D4\u05D5\u05D3\u05E2\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8.",
  "toast.smallModelFailed": "Small Model \u05E0\u05DB\u05E9\u05DC: {error}",
  "toast.quickDraftSaved": "\u05E0\u05E9\u05DE\u05E8\u05D4 \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 \u05E9\u05DC \u05D4\u05E1\u05E7\u05D9\u05E8\u05D4 \u05E9\u05D4\u05DB\u05D9\u05DF Small Model.",
  "toast.hunkSummarySaved": "\u05E0\u05E9\u05DE\u05E8 \u05D4\u05E1\u05D9\u05DB\u05D5\u05DD \u05E9\u05DC Small Model \u05E2\u05D1\u05D5\u05E8 {filePath}.",
  "toast.contextSent": "\u05D4\u05D4\u05E7\u05E9\u05E8 \u05E0\u05D5\u05E1\u05E3 \u05DC\u05E9\u05D3\u05D4 \u05D4\u05D4\u05D5\u05D3\u05E2\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8 \u2014 \u05D0\u05E4\u05E9\u05E8 \u05DC\u05E2\u05D1\u05D5\u05E8 \u05E2\u05DC\u05D9\u05D5 \u05D5\u05DC\u05DC\u05D7\u05D5\u05E5 \u05E2\u05DC \u05E9\u05DC\u05D9\u05D7\u05D4.",
  "toast.verifyNode": "\u05D0\u05D9\u05DE\u05D5\u05EA {label}",
  "toast.decisionTitle": "\u05D4\u05D7\u05DC\u05D8\u05D4: {title}",
  "toast.promptInserted": "\u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05E1\u05E7\u05D9\u05E8\u05EA \u05D4\u05E2\u05E0\u05E3 \u05E0\u05D5\u05E1\u05E4\u05D4 \u05DC\u05E9\u05D3\u05D4 \u05D4\u05D4\u05D5\u05D3\u05E2\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8.",
  "toast.noChangedFiles": "\u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0\u05D5 \u05E7\u05D1\u05E6\u05D9\u05DD \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5 \u05D1\u05D9\u05DF {base} \u05DC\u05D1\u05D9\u05DF {head}.",
  "toast.quickDraftCreatedTruncated": "\u05E0\u05D5\u05E6\u05E8\u05D4 \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 (\u05DE\u05D2\u05D1\u05DC\u05EA \u05D4\u05E7\u05DC\u05D8 \u05E9\u05DC Small Model \u05D0\u05E4\u05E9\u05E8\u05D4 \u05DC\u05DB\u05DC\u05D5\u05DC {included} \u05DE\u05EA\u05D5\u05DA {total} \u05E7\u05D1\u05E6\u05D9\u05DD).",
  "toast.quickDraftCreated": "\u05E0\u05D5\u05E6\u05E8\u05D4 \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 \u05DC\u05E4\u05D9 {base}...{head}.",
  "toast.liveLoopEnabled": "\u05D4\u05D5\u05E4\u05E2\u05DC \u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3 \u05D0\u05D7\u05E8 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05E2\u05D1\u05D5\u05E8 {project}.",
  "toast.liveLoopCleared": "\u05D4\u05D5\u05E1\u05E8\u05D4 \u05D4\u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3 \u05E2\u05D1\u05D5\u05E8 {project} (\u05DE\u05E6\u05D1 \u05DC\u05E4\u05D9 \u05D3\u05E8\u05D9\u05E9\u05D4).",
  "toast.instructionsRejected": '\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D4\u05D7\u05D9\u05DC \u05D0\u05EA \u05D4\u05D4\u05E0\u05D7\u05D9\u05D4: \u05D4\u05D9\u05D9\u05E9\u05D5\u05DD \u05D4\u05DE\u05D0\u05E8\u05D7 \u05D3\u05D7\u05D4 \u05D0\u05EA \u05E2\u05D3\u05DB\u05D5\u05DF \u05D4\u05D4\u05E0\u05D7\u05D9\u05D5\u05EA \u05E9\u05DC \u05E1\u05D1\u05D9\u05D1\u05EA \u05D4\u05E2\u05D1\u05D5\u05D3\u05D4. \u05D9\u05E9 \u05DC\u05D0\u05E9\u05E8 \u05D0\u05EA "instructions" \u05D3\u05E8\u05DA Settings \u2192 Extensions.',
  "toast.instructionsWarning": '\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D4\u05D7\u05D9\u05DC \u05D0\u05EA \u05D4\u05D4\u05E0\u05D7\u05D9\u05D4 \u05D1\u05E1\u05D1\u05D9\u05D1\u05EA \u05D4\u05E2\u05D1\u05D5\u05D3\u05D4: {warning}. \u05D9\u05E9 \u05DC\u05D0\u05E9\u05E8 \u05D0\u05EA "instructions" \u05D3\u05E8\u05DA Settings \u2192 Extensions.',
  "toast.summarizeAdded": "\u05E0\u05D5\u05E1\u05E4\u05D5 {count} \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05DC\u05E1\u05D9\u05DB\u05D5\u05DD \u05D1\u05E4\u05E1\u05D0\u05D5\u05D3\u05D5\u05BE\u05E7\u05D5\u05D3 \u05E2\u05D1\u05D5\u05E8 {filePath}.",
  "toast.refreshPromptInserted": "\u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05E8\u05E2\u05E0\u05D5\u05DF \u05D4\u05E1\u05E7\u05D9\u05E8\u05D4 \u05E0\u05D5\u05E1\u05E4\u05D4 \u05DC\u05E9\u05D3\u05D4 \u05D4\u05D4\u05D5\u05D3\u05E2\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8.",
  "toast.unexplainedFileTitle": "\u05E7\u05D5\u05D1\u05E5 \u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8: {filePath}",
  "toast.explainFlowPromptInserted": "\u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05E1\u05D9\u05D5\u05E8 \u05DE\u05D5\u05D3\u05E8\u05DA \u05D1\u05D6\u05E8\u05D9\u05DE\u05EA \u05D4\u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05E0\u05D5\u05E1\u05E4\u05D4 \u05DC\u05E9\u05D3\u05D4 \u05D4\u05D4\u05D5\u05D3\u05E2\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8 \u2014 \u05DC\u05D7\u05D9\u05E6\u05D4 \u05E2\u05DC \u05E9\u05DC\u05D9\u05D7\u05D4 \u05EA\u05E6\u05D9\u05D2 \u05D0\u05EA \u05D4\u05EA\u05E8\u05E9\u05D9\u05DD \u05EA\u05D5\u05DA \u05DB\u05D3\u05D9 \u05D9\u05E6\u05D9\u05E8\u05EA\u05D5.",
  "toast.copiedMarkdown": "\u05D4\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D1\u05E4\u05D5\u05E8\u05DE\u05D8 Markdown + Mermaid \u05D4\u05D5\u05E2\u05EA\u05E7\u05D4 \u05DC\u05DC\u05D5\u05D7.",
  "toast.copyMarkdownFailed": "\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D2\u05E9\u05EA \u05DC\u05DC\u05D5\u05D7 \u2014 \u05D9\u05E9 \u05DC\u05D4\u05E9\u05EA\u05DE\u05E9 \u05D1\u05D0\u05E4\u05E9\u05E8\u05D5\u05EA Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "\u05D4\u05E7\u05D5\u05D1\u05E5 {filename} ({sizeKb} KB) \u05E0\u05E9\u05DE\u05E8 \u05D1\u05E0\u05EA\u05D9\u05D1 {outputPath}",
  "toast.exportSavedTruncated": "\u05D4\u05E7\u05D5\u05D1\u05E5 {filename} ({sizeKb} KB) \u05E0\u05E9\u05DE\u05E8 \u05D1\u05E0\u05EA\u05D9\u05D1 ...{tail}",
  "settings.postTurn": "\u05D1\u05E1\u05D9\u05D5\u05DD \u05EA\u05D5\u05E8:",
  "settings.modeOff": "\u05DB\u05D1\u05D5\u05D9",
  "settings.modeNudge": "\u05EA\u05D6\u05DB\u05D5\u05E8\u05EA",
  "settings.modeAutoDraft": "\u05D8\u05D9\u05D5\u05D8\u05D4 \u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9\u05EA",
  "settings.minLogicFiles": "\u05DE\u05E1\u05E4\u05E8 \u05DE\u05D6\u05E2\u05E8\u05D9 \u05E9\u05DC \u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4:",
  "settings.decisions": "\u05D4\u05D7\u05DC\u05D8\u05D5\u05EA:",
  "settings.onDemand": "\u05DC\u05E4\u05D9 \u05D3\u05E8\u05D9\u05E9\u05D4",
  "settings.liveLoop": "\u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3",
  "settings.decisionTrackingTitle": "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05EA\u05E2\u05D3 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05E8\u05E7 \u05D1\u05E2\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8 (\u05DC\u05E4\u05D9 \u05D3\u05E8\u05D9\u05E9\u05D4), \u05D0\u05D5 \u05D1\u05DE\u05D4\u05DC\u05DA \u05D4\u05E9\u05D9\u05D7\u05D4 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA \u05D4\u05E0\u05D7\u05D9\u05D5\u05EA \u05D1\u05E1\u05D1\u05D9\u05D1\u05EA \u05D4\u05E2\u05D1\u05D5\u05D3\u05D4 (\u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3)",
  "settings.decisionsHint": "\u05DE\u05D2\u05D1\u05DC\u05D4 \u05D9\u05D3\u05D5\u05E2\u05D4: \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 (Small Model) \u05DE\u05E1\u05EA\u05DE\u05DB\u05EA \u05E8\u05E7 \u05E2\u05DC git diff \u05D5\u05DC\u05DB\u05DF \u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05E2\u05D3\u05EA \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA. \u05DC\u05EA\u05D9\u05E2\u05D5\u05D3 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05D9\u05E9 \u05DC\u05D4\u05E9\u05EA\u05DE\u05E9 \u05D1\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8 \u05D0\u05D5 \u05D1\u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3.",
  "settings.done": "\u05E1\u05D9\u05D5\u05DD",
  "settings.language": "\u05E9\u05E4\u05D4",
  "settings.localeAuto": "\u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9",
  "settings.button": "\u05D4\u05D2\u05D3\u05E8\u05D5\u05EA",
  "settings.title": "\u05D4\u05D2\u05D3\u05E8\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4 \u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9\u05EA \u05D1\u05E1\u05D9\u05D5\u05DD \u05EA\u05D5\u05E8 \u05D5\u05DE\u05E2\u05E7\u05D1 \u05E8\u05E6\u05D9\u05E3 \u05D0\u05D7\u05E8 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA",
  "export.title": "\u05D9\u05D9\u05E6\u05D5\u05D0 \u05D4\u05E1\u05E7\u05D9\u05E8\u05D4 \u05DB\u05E7\u05D5\u05D1\u05E5 Markdown \u05D0\u05D5 \u05DB\u05E7\u05D5\u05D1\u05E5 HTML \u05D0\u05D9\u05E0\u05D8\u05E8\u05D0\u05E7\u05D8\u05D9\u05D1\u05D9 \u05E2\u05E6\u05DE\u05D0\u05D9",
  "export.button": "\u05D9\u05D9\u05E6\u05D5\u05D0",
  "export.saving": "\u05E9\u05D5\u05DE\u05E8\u2026",
  "export.copyMarkdown": "\u05D4\u05E2\u05EA\u05E7\u05EA Markdown",
  "export.copyMarkdownDesc": "\u05DC\u05D4\u05D3\u05D1\u05E7\u05D4 \u05D1\u05EA\u05D9\u05D0\u05D5\u05E8 \u05D0\u05D5 \u05D1\u05EA\u05D2\u05D5\u05D1\u05D4 \u05E9\u05DC PR / MR",
  "export.saveMarkdown": "\u05E9\u05DE\u05D9\u05E8\u05EA Markdown (.md)",
  "export.saveMarkdownDesc": "\u05E9\u05DE\u05D9\u05E8\u05D4 \u05D1\u05EA\u05D9\u05E7\u05D9\u05D9\u05D4 exports/ \u05E9\u05DC Whiteboard \u05E2\u05DD \u05D0\u05E4\u05E9\u05E8\u05D5\u05EA \u05DC\u05D4\u05E2\u05EA\u05E7\u05EA \u05D4\u05E0\u05EA\u05D9\u05D1",
  "export.saveHtml": "\u05E9\u05DE\u05D9\u05E8\u05EA HTML \u05D0\u05D9\u05E0\u05D8\u05E8\u05D0\u05E7\u05D8\u05D9\u05D1\u05D9 (.html)",
  "export.saveHtmlDesc": "\u05E9\u05DE\u05D9\u05E8\u05EA \u05DE\u05E6\u05D9\u05D2 \u05E2\u05E6\u05DE\u05D0\u05D9 \u05D1\u05EA\u05D9\u05E7\u05D9\u05D9\u05D4 exports/ \u05DC\u05E6\u05D9\u05E8\u05D5\u05E3 \u05DC\u05EA\u05D5\u05E6\u05E8\u05D9 PR / MR",
  "review.backToReviews": "\u2190 \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA",
  "review.switchProjectTitle": "\u05D4\u05D7\u05DC\u05E4\u05EA \u05E1\u05D1\u05D9\u05D1\u05EA \u05D4\u05E2\u05D1\u05D5\u05D3\u05D4 \u05E9\u05DC \u05D4\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8",
  "review.staleTitle": "HEAD \u05D1\u05E2\u05EA \u05D4\u05EA\u05D9\u05E2\u05D5\u05D3: {recorded} \u2192 \u05DB\u05E2\u05EA: {current}. \u05DC\u05D7\u05D9\u05E6\u05D4 \u05EA\u05DB\u05D9\u05DF \u05D4\u05E0\u05D7\u05D9\u05D4 \u05DC\u05E8\u05E2\u05E0\u05D5\u05DF.",
  "review.staleRefreshCount": "\u05DC\u05D0 \u05E2\u05D3\u05DB\u05E0\u05D9 (+{count}) \u2022 \u05E8\u05E2\u05E0\u05D5\u05DF",
  "review.staleRefresh": "\u05DC\u05D0 \u05E2\u05D3\u05DB\u05E0\u05D9 \u2022 \u05E8\u05E2\u05E0\u05D5\u05DF",
  "review.viewModeTitle": "\u05DE\u05E2\u05D1\u05E8 \u05D1\u05D9\u05DF \u05EA\u05E6\u05D5\u05D2\u05EA \u05E0\u05EA\u05D9\u05D1\u05D9\u05DD \u05DC\u05EA\u05E6\u05D5\u05D2\u05EA \u05D2\u05E8\u05E3",
  "review.viewSwimlane": "\u05E0\u05EA\u05D9\u05D1\u05D9\u05DD",
  "review.viewGraph": "\u05D2\u05E8\u05E3",
  "review.densityTitle": "\u05E9\u05D9\u05E0\u05D5\u05D9 \u05D4\u05DE\u05E8\u05D5\u05D5\u05D7\u05D9\u05DD \u05D1\u05EA\u05E8\u05E9\u05D9\u05DD",
  "review.densityCompact": "\u05E6\u05E4\u05D5\u05E3",
  "review.densityWide": "\u05DE\u05E8\u05D5\u05D5\u05D7",
  "review.tabCanvas": "\u05DE\u05E9\u05D8\u05D7 \u05E6\u05D9\u05D5\u05E8",
  "review.tabWalkthrough": "\u05E1\u05D9\u05D5\u05E8 \u05DE\u05D5\u05D3\u05E8\u05DA",
  "review.tabDiff": "\u05D4\u05D1\u05D3\u05DC\u05D9\u05DD ({count})",
  "review.tabDecisions": "\u05D4\u05D7\u05DC\u05D8\u05D5\u05EA ({count})",
  "review.autonomousCount": "\u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05E9\u05D4\u05E1\u05D5\u05DB\u05DF \u05E7\u05D9\u05D1\u05DC \u05E2\u05E6\u05DE\u05D0\u05D9\u05EA: {count}",
  "review.drawerToggleTitleHide": "\u05D4\u05E8\u05D7\u05D1\u05EA \u05D4\u05EA\u05E8\u05E9\u05D9\u05DD \u05DC\u05DE\u05DC\u05D5\u05D0 \u05D4\u05E8\u05D5\u05D7\u05D1",
  "review.drawerToggleTitleShow": "\u05D4\u05E6\u05D2\u05EA \u05D7\u05DC\u05D5\u05E0\u05D9\u05EA \u05D4\u05E6\u05D3",
  "review.hideDrawer": "\u05D4\u05E1\u05EA\u05E8\u05EA \u05D4\u05D7\u05DC\u05D5\u05E0\u05D9\u05EA",
  "review.showDrawer": "\u05D4\u05E6\u05D2\u05EA \u05D4\u05D7\u05DC\u05D5\u05E0\u05D9\u05EA",
  "list.openProjectHint": "\u05DB\u05D3\u05D9 \u05DC\u05E2\u05D9\u05D9\u05DF \u05D1\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA Whiteboard, \u05D9\u05E9 \u05DC\u05E4\u05EA\u05D5\u05D7 \u05E1\u05D1\u05D9\u05D1\u05EA \u05E2\u05D1\u05D5\u05D3\u05D4 \u05E9\u05DC \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8.",
  "list.emptyTitle": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05D1\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8 \u05D4\u05D6\u05D4",
  "list.emptyHint": "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05D1\u05E7\u05E9 \u05DE\u05D4\u05E1\u05D5\u05DB\u05DF \u05DC\u05DE\u05E4\u05D5\u05EA \u05D0\u05EA \u05D4\u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD \u05D1\u05E2\u05E0\u05E3 \u05D1\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D7\u05D6\u05D5\u05EA\u05D9\u05EA \u05D1\u05BEWhiteboard.",
  "list.explainChanges": "\u05D4\u05E1\u05D1\u05E8 \u05D4\u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD \u05D1\u05BEWhiteboard",
  "list.explainPrefix": "\u05D4\u05E1\u05D1\u05E8",
  "list.diagrams_one": "\u05EA\u05E8\u05E9\u05D9\u05DD {count}",
  "list.diagrams_many": "{count} \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9\u05DD",
  "list.decisions_one": "\u05D4\u05D7\u05DC\u05D8\u05D4 {count}",
  "list.decisions_many": "{count} \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA",
  "list.explainPlaceholder": "\u05D4\u05E1\u05D1\u05E8 \u05E2\u05DC \u05D6\u05E8\u05D9\u05DE\u05EA \u05E0\u05EA\u05D5\u05E0\u05D9\u05DD\u2026",
  "list.explainButton": "\u05D4\u05E1\u05D1\u05E8",
  "tags.viewByProject": "\u05DC\u05E4\u05D9 \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8",
  "tags.viewByTags": "\u05DC\u05E4\u05D9 \u05EA\u05D2\u05D9\u05D5\u05EA",
  "tags.viewToggleTitle": "\u05DE\u05E2\u05D1\u05E8 \u05D1\u05D9\u05DF \u05EA\u05E6\u05D5\u05D2\u05EA \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8 \u05DC\u05EA\u05E6\u05D5\u05D2\u05EA \u05EA\u05D2\u05D9\u05D5\u05EA",
  "tags.groupBy": "\u05E7\u05D9\u05D1\u05D5\u05E5 \u05DC\u05E4\u05D9",
  "tags.groupAuto": "\u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9",
  "tags.groupHint": '\u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9 \u05D1\u05D5\u05D7\u05E8 "task" \u05D0\u05DD \u05E7\u05D9\u05D9\u05DD, \u05D0\u05D7\u05E8\u05EA \u05D0\u05EA \u05D4\u05E1\u05D5\u05D2 \u05E2\u05DD \u05D4\u05DB\u05D9 \u05D4\u05E8\u05D1\u05D4 \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05DE\u05EA\u05D5\u05D9\u05D2\u05D5\u05EA. \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05D1\u05DC\u05D9 \u05EA\u05D2\u05D9\u05EA \u05DE\u05D4\u05E1\u05D5\u05D2 \u05E9\u05E0\u05D1\u05D7\u05E8 \u05DE\u05D5\u05E4\u05D9\u05E2\u05D5\u05EA \u05EA\u05D7\u05EA \u05DC\u05D0 \u05DE\u05E9\u05D5\u05D9\u05DA.',
  "tags.currentOnly": "\u05E8\u05E7 {tag} \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9",
  "tags.currentTitle": "\u05D4\u05E6\u05D2 \u05E8\u05E7 \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05E9\u05EA\u05D5\u05D9\u05D2\u05D5 \u05E2\u05DD \u05EA\u05D2\u05D9\u05EA \u05D1\u05E8\u05D9\u05E8\u05EA \u05D4\u05DE\u05D7\u05D3\u05DC \u05E9\u05DC \u05D4\u05EA\u05D9\u05E7\u05D9\u05D9\u05D4 \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9\u05EA",
  "tags.currentBadge": "\u25CF \u05E0\u05D5\u05DB\u05D7\u05D9",
  "tags.unassigned": "\u05DC\u05D0 \u05DE\u05E9\u05D5\u05D9\u05DA {kind} ({count})",
  "tags.unassignedNote": "\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05D1\u05DC\u05D9 \u05EA\u05D2\u05D9\u05EA {kind}",
  "tags.unassignedAll": "\u05DC\u05D0 \u05DE\u05E9\u05D5\u05D9\u05DA ({count})",
  "tags.unassignedAllNote": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05EA\u05D2\u05D9\u05D5\u05EA. \u05D4\u05D5\u05E1\u05D9\u05E4\u05D5 \u05EA\u05D2\u05D9\u05D5\u05EA \u05E2\u05DD \uFF0B \u05D1\u05DB\u05E8\u05D8\u05D9\u05E1 \u05D5\u05D4\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05D9\u05E7\u05D5\u05D1\u05E6\u05D5 \u05DC\u05E4\u05D9 \u05EA\u05D2\u05D9\u05EA \u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9\u05EA.",
  "tags.groupStats": "{count} \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \xB7 \u05D1-{projects} \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8\u05D9\u05DD",
  "tags.groupStatsCount": "{count} \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA",
  "tags.filtering": "\u05E1\u05D9\u05E0\u05D5\u05DF:",
  "tags.clearFilter": "\u05E0\u05D9\u05E7\u05D5\u05D9 \u05D4\u05DE\u05E1\u05E0\u05DF",
  "tags.clearAll": "\u05E0\u05D9\u05E7\u05D5\u05D9 \u05DE\u05E1\u05E0\u05E0\u05D9\u05DD \u05D5\u05D7\u05D9\u05E4\u05D5\u05E9",
  "tags.emptyTitle": "\u05D0\u05D9\u05DF \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05EA\u05D5\u05D0\u05DE\u05D5\u05EA",
  "tags.emptySub": "\u05D0\u05D9\u05DF \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05E9\u05EA\u05D5\u05D0\u05DE\u05D5\u05EA \u05DC\u05DE\u05E1\u05E0\u05DF \u05D4\u05EA\u05D2\u05D9\u05D5\u05EA \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9, \u05DC\u05E9\u05D0\u05D9\u05DC\u05EA\u05EA \u05D4\u05D7\u05D9\u05E4\u05D5\u05E9 \u05D0\u05D5 \u05DC\u05DE\u05E1\u05E0\u05DF \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9 \u05D1\u05DC\u05D1\u05D3. \u05E0\u05E1\u05D5 \u05DC\u05E0\u05E7\u05D5\u05EA \u05D0\u05D5\u05EA\u05DD.",
  "tags.emptyNoTags": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05DE\u05EA\u05D5\u05D9\u05D2\u05D5\u05EA",
  "tags.emptyNoTagsHint": "\u05E6\u05E8\u05D5 \u05E1\u05E7\u05D9\u05E8\u05D4 \u05E2\u05DD \u05EA\u05D2\u05D9\u05D5\u05EA, \u05D0\u05D5 \u05D4\u05D5\u05E1\u05D9\u05E4\u05D5 \u05EA\u05D2\u05D9\u05D5\u05EA \u05DE\u05EA\u05E6\u05D5\u05D2\u05EA \u05DC\u05E4\u05D9 \u05EA\u05D2\u05D9\u05D5\u05EA \u05DC\u05D0\u05D7\u05E8 \u05D9\u05E6\u05D9\u05E8\u05EA\u05D4.",
  "tags.loadFailed": "\u05D8\u05E2\u05D9\u05E0\u05EA \u05D4\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA \u05E0\u05DB\u05E9\u05DC\u05D4: {error}",
  "tags.searchPlaceholder": "\u05D7\u05D9\u05E4\u05D5\u05E9 \u05DB\u05D5\u05EA\u05E8\u05D5\u05EA\u2026",
  "tags.addPlaceholder": "kind:value, \u05D4\u05E7\u05D9\u05E9\u05D5 Enter \u05DC\u05D4\u05D5\u05E1\u05E4\u05D4",
  "tags.addButton": "\u05D4\u05D5\u05E1\u05E4\u05D4",
  "tags.addHint": "\u05E1\u05D5\u05D2 \u05D1\u05D0\u05D5\u05EA\u05D9\u05D5\u05EA \u05E7\u05D8\u05E0\u05D5\u05EA + \u05E0\u05E7\u05D5\u05D3\u05EA\u05D9\u05D9\u05DD + \u05E2\u05E8\u05DA, \u05DC\u05DE\u05E9\u05DC pr:12, repo:demo",
  "tags.invalidFormat": "\u05E4\u05D5\u05E8\u05DE\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E0\u05D3\u05E8\u05E9 kind:value.",
  "tags.duplicate": "\u05D4\u05EA\u05D2\u05D9\u05EA \u05DB\u05D1\u05E8 \u05E7\u05D9\u05D9\u05DE\u05EA.",
  "tags.limit": "\u05DC\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D9\u05DB\u05D5\u05DC\u05D5\u05EA \u05DC\u05D4\u05D9\u05D5\u05EA \u05E2\u05D3 {max} \u05EA\u05D2\u05D9\u05D5\u05EA.",
  "tags.saved": "\u05E0\u05E9\u05DE\u05E8",
  "tags.saveFailed": "\u05E9\u05DE\u05D9\u05E8\u05EA \u05D4\u05EA\u05D2\u05D9\u05D5\u05EA \u05E0\u05DB\u05E9\u05DC\u05D4: {error}",
  "tags.removeTitle": "\u05D4\u05E1\u05E8\u05EA \u05D4\u05EA\u05D2\u05D9\u05EA {tag}",
  "tags.noTagsOnReview": "\u05D0\u05D9\u05DF \u05EA\u05D2\u05D9\u05D5\u05EA",
  "tags.reviewsPane": "\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA",
  "tags.collapseList": "\u05DB\u05D9\u05D5\u05D5\u05E5 \u05D4\u05E8\u05E9\u05D9\u05DE\u05D4",
  "tags.expandList": "\u05D4\u05E8\u05D7\u05D1\u05EA \u05D4\u05E8\u05E9\u05D9\u05DE\u05D4",
  "tags.collapseGroup": "\u05DB\u05D9\u05D5\u05D5\u05E5 \u05D4\u05E7\u05D1\u05D5\u05E6\u05D4",
  "tags.expandGroup": "\u05D4\u05E8\u05D7\u05D1\u05EA \u05D4\u05E7\u05D1\u05D5\u05E6\u05D4",
  "tags.loading": "\u05D8\u05D5\u05E2\u05DF \u05E1\u05E7\u05D9\u05E8\u05D5\u05EA\u2026",
  "tags.projectPill": "\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8:",
  "explain.placeholder": '\u05D0\u05D9\u05D6\u05D5 \u05D6\u05E8\u05D9\u05DE\u05EA \u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05DC\u05D4\u05E6\u05D9\u05D2 \u05D1\u05EA\u05E8\u05E9\u05D9\u05DD? (\u05DC\u05DE\u05E9\u05DC: "\u05D4\u05E2\u05D1\u05E8\u05EA \u05D0\u05D7\u05E8\u05D9\u05D5\u05EA \u05E2\u05DC \u05DE\u05E8\u05DB\u05D6 \u05E2\u05DC\u05D5\u05EA")',
  "explain.draftPrompt": "\u05E0\u05D9\u05E1\u05D5\u05D7 \u05D4\u05E0\u05D7\u05D9\u05D4",
  "explain.cancel": "\u05D1\u05D9\u05D8\u05D5\u05DC",
  "explain.explainFlow": "\u05D4\u05E1\u05D1\u05E8 \u05D4\u05EA\u05D4\u05DC\u05D9\u05DA",
  "explain.quickDraftTitle": "\u05D9\u05E6\u05D9\u05E8\u05EA \u05D8\u05D9\u05D5\u05D8\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4 \u05DE\u05EA\u05D5\u05DA git diff \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA Small Model \u05E9\u05DC OpenChamber (\u05DE\u05D2\u05D1\u05DC\u05D4 \u05D9\u05D3\u05D5\u05E2\u05D4: \u05D4\u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05E1\u05EA\u05DE\u05DB\u05EA \u05E8\u05E7 \u05E2\u05DC git diff \u05D5\u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05E2\u05D3\u05EA \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05DE\u05D4\u05E6\u05F3\u05D0\u05D8)",
  "explain.drafting": "\u05DE\u05DB\u05D9\u05DF \u05D8\u05D9\u05D5\u05D8\u05D4\u2026",
  "explain.quickDraft": "\u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4",
  "explain.reviewInChat": "\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8",
  "explain.muteTitle": "\u05D4\u05E9\u05EA\u05E7\u05EA \u05D4\u05D3\u05D2\u05E9\u05EA \u05D4\u05EA\u05D6\u05DB\u05D5\u05E8\u05EA \u05DC\u05E7\u05D5\u05DE\u05D9\u05D8 \u05D4\u05D6\u05D4",
  "explain.mute": "\u05D4\u05E9\u05EA\u05E7\u05D4",
  "canvas.noDiagrams": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9\u05DD \u05D1\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D6\u05D5.",
  "canvas.noDiagramsTitle": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9 Whiteboard",
  "canvas.noDiagramsTitleFor": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9 Whiteboard \u05E2\u05D1\u05D5\u05E8 {project}",
  "canvas.emptyHint": "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05D1\u05E7\u05E9 \u05DE\u05D4\u05E1\u05D5\u05DB\u05DF \u05E9\u05DC OpenCode \u05DC\u05D4\u05E1\u05D1\u05D9\u05E8 \u05DB\u05D9\u05E6\u05D3 \u05D4\u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05D6\u05D5\u05E8\u05DE\u05D9\u05DD \u05D1\u05DB\u05DC \u05E2\u05E0\u05E3, \u05D0\u05D5 \u05DC\u05E1\u05E7\u05D5\u05E8 \u05D0\u05EA \u05D4\u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD \u05D1\u05E2\u05E0\u05E3 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9\u05DD \u05D4\u05DE\u05E7\u05D5\u05E9\u05E8\u05D9\u05DD \u05DC\u05E7\u05D5\u05D3.",
  "canvas.openWorkspaceHint": "\u05DB\u05D3\u05D9 \u05DC\u05E2\u05D9\u05D9\u05DF \u05D1\u05E1\u05E7\u05D9\u05E8\u05D5\u05EA Whiteboard, \u05D9\u05E9 \u05DC\u05E4\u05EA\u05D5\u05D7 \u05E1\u05D1\u05D9\u05D1\u05EA \u05E2\u05D1\u05D5\u05D3\u05D4 \u05E9\u05DC \u05E4\u05E8\u05D5\u05D9\u05E7\u05D8 \u05D1\u05BEOpenChamber.",
  "canvas.explainPlaceholder": '\u05D4\u05E1\u05D1\u05E8 \u05E2\u05DC \u05D6\u05E8\u05D9\u05DE\u05EA \u05D4\u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05E2\u05D1\u05D5\u05E8\u2026 (\u05DC\u05DE\u05E9\u05DC: "\u05D7\u05DC\u05D5\u05DF \u05D4\u05E2\u05D1\u05E8\u05EA \u05D0\u05D7\u05E8\u05D9\u05D5\u05EA")',
  "canvas.explainDataFlow": "\u05D4\u05E1\u05D1\u05E8 \u05D6\u05E8\u05D9\u05DE\u05EA \u05D4\u05E0\u05EA\u05D5\u05E0\u05D9\u05DD",
  "canvas.quickDraftTitle": "\u05D9\u05E6\u05D9\u05E8\u05EA \u05D8\u05D9\u05D5\u05D8\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4 \u05D9\u05E9\u05D9\u05E8\u05D5\u05EA \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA Small Model \u05E9\u05DC OpenChamber (\u05DE\u05D2\u05D1\u05DC\u05D4 \u05D9\u05D3\u05D5\u05E2\u05D4: \u05D4\u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05E1\u05EA\u05DE\u05DB\u05EA \u05E8\u05E7 \u05E2\u05DC git diff \u05D5\u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05E2\u05D3\u05EA \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05DE\u05D4\u05E6\u05F3\u05D0\u05D8)",
  "canvas.draftingReview": "\u05DE\u05DB\u05D9\u05DF \u05D8\u05D9\u05D5\u05D8\u05EA \u05E1\u05E7\u05D9\u05E8\u05D4\u2026",
  "canvas.quickDraftSmallModel": "\u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 (Small Model)",
  "canvas.reviewBranchDiffChat": "\u05E1\u05E7\u05D9\u05E8\u05EA \u05D4\u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD \u05D1\u05E2\u05E0\u05E3 (\u05E6\u05F3\u05D0\u05D8)",
  "canvas.resizeTitle": "\u05D2\u05E8\u05D9\u05E8\u05D4 \u05DC\u05E9\u05D9\u05E0\u05D5\u05D9 \u05D4\u05D2\u05D5\u05D3\u05DC \u05E9\u05DC \u05DE\u05E9\u05D8\u05D7 \u05D4\u05E6\u05D9\u05D5\u05E8 \u05D5\u05D7\u05DC\u05D5\u05E0\u05D9\u05EA \u05D4\u05E6\u05D3",
  "canvas.layoutFailed": "\u05E1\u05D9\u05D3\u05D5\u05E8 \u05D4\u05EA\u05E8\u05E9\u05D9\u05DD \u05E0\u05DB\u05E9\u05DC: {message}",
  "canvas.prev": "\u05D4\u05E7\u05D5\u05D3\u05DD",
  "canvas.next": "\u05D4\u05D1\u05D0",
  "canvas.start": "\u05D4\u05EA\u05D7\u05DC\u05D4",
  "canvas.reset": "\u05D0\u05D9\u05E4\u05D5\u05E1",
  "canvas.walkthroughSteps": "\u05E1\u05D9\u05D5\u05E8 \u05DE\u05D5\u05D3\u05E8\u05DA ({count} \u05E9\u05DC\u05D1\u05D9\u05DD)",
  "canvas.stepProgress": "\u05E9\u05DC\u05D1 {index}/{total}",
  "canvas.stepProgressLabel": "\u05E9\u05DC\u05D1 {index}/{total}: {label}",
  "canvas.stepLabel": "\u05E9\u05DC\u05D1 {n}",
  "canvas.askAgent": "\u05E9\u05D0\u05DC\u05D4 \u05DC\u05E1\u05D5\u05DB\u05DF",
  "canvas.askAgentTitle": "\u05E9\u05D0\u05DC\u05D4 \u05DC\u05E1\u05D5\u05DB\u05DF \u05E9\u05DC OpenCode \u05E2\u05DC \u05D4\u05E6\u05D5\u05DE\u05EA \u05D4\u05D6\u05D4",
  "canvas.sequenceNoParticipants": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05DE\u05E9\u05EA\u05EA\u05E4\u05D9\u05DD \u05D1\u05EA\u05E8\u05E9\u05D9\u05DD \u05D4\u05E8\u05E6\u05E3 \u05D4\u05D6\u05D4.",
  "canvas.sequenceNoMessages": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05EA\u05D5\u05E2\u05D3\u05D5 \u05D4\u05D5\u05D3\u05E2\u05D5\u05EA \u05D1\u05EA\u05E8\u05E9\u05D9\u05DD \u05D4\u05E8\u05E6\u05E3 \u05D4\u05D6\u05D4.",
  "nodeKind.service": "\u05E9\u05D9\u05E8\u05D5\u05EA",
  "nodeKind.component": "\u05E8\u05DB\u05D9\u05D1",
  "nodeKind.database": "\u05DE\u05E1\u05D3 \u05E0\u05EA\u05D5\u05E0\u05D9\u05DD",
  "nodeKind.actor": "\u05D2\u05D5\u05E8\u05DD \u05DE\u05E9\u05EA\u05EA\u05E3",
  "nodeKind.function": "\u05E4\u05D5\u05E0\u05E7\u05E6\u05D9\u05D4",
  "nodeKind.entity": "\u05D9\u05E9\u05D5\u05EA",
  "changeStatus.added": "\u05E0\u05D5\u05E1\u05E3",
  "changeStatus.modified": "\u05E9\u05D5\u05E0\u05D4",
  "changeStatus.deleted": "\u05E0\u05DE\u05D7\u05E7",
  "changeStatus.unchanged": "\u05DC\u05DC\u05D0 \u05E9\u05D9\u05E0\u05D5\u05D9",
  "severity.security": "\u05D0\u05D1\u05D8\u05D7\u05D4",
  "severity.breaking": "\u05E9\u05D9\u05E0\u05D5\u05D9 \u05E9\u05D5\u05D1\u05E8 \u05EA\u05D0\u05D9\u05DE\u05D5\u05EA",
  "severity.warning": "\u05D0\u05D6\u05D4\u05E8\u05D4",
  "severity.info": "\u05D4\u05E2\u05E8\u05D4",
  "category.logic": "\u05DC\u05D5\u05D2\u05D9\u05E7\u05D4",
  "category.test": "\u05D1\u05D3\u05D9\u05E7\u05D5\u05EA",
  "category.docs": "\u05EA\u05D9\u05E2\u05D5\u05D3",
  "category.config": "\u05EA\u05E6\u05D5\u05E8\u05D4",
  "category.generated": "\u05E0\u05D5\u05E6\u05E8 \u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9\u05EA",
  "importance.high": "\u05D2\u05D1\u05D5\u05D4\u05D4",
  "importance.medium": "\u05D1\u05D9\u05E0\u05D5\u05E0\u05D9\u05EA",
  "importance.low": "\u05E0\u05DE\u05D5\u05DB\u05D4",
  "autonomy.agent-autonomous": "\u05D1\u05D9\u05D5\u05D6\u05DE\u05EA \u05D4\u05E1\u05D5\u05DB\u05DF",
  "autonomy.user-directed": "\u05D1\u05D4\u05E0\u05D7\u05D9\u05D9\u05EA \u05D4\u05DE\u05E9\u05EA\u05DE\u05E9",
  "diff.verifiedCount": "\u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05DE\u05D0\u05D5\u05DE\u05EA\u05D9\u05DD: {verified}/{total}",
  "diff.foldedNonLogic": "\u05E7\u05D1\u05E6\u05D9\u05DD \u05DE\u05E7\u05D5\u05E4\u05DC\u05D9\u05DD \u05E9\u05D0\u05D9\u05E0\u05DD \u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4: {count}",
  "diff.unexplainedCount": "{count} \u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8",
  "diff.verifyLogic": "\u05D0\u05D9\u05DE\u05D5\u05EA \u05D4\u05DC\u05D5\u05D2\u05D9\u05E7\u05D4",
  "diff.reset": "\u05D0\u05D9\u05E4\u05D5\u05E1",
  "diff.lensesLabel": "\u05E0\u05E7\u05D5\u05D3\u05D5\u05EA \u05DE\u05D1\u05D8",
  "diff.lensAll": "\u05D4\u05DB\u05D5\u05DC ({count})",
  "diff.filterAll": "\u05D4\u05DB\u05D5\u05DC",
  "diff.filterLogic": "\u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05D1\u05DC\u05D1\u05D3",
  "diff.filterUnexplained": "\u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8",
  "diff.filterTests": "\u05D1\u05D3\u05D9\u05E7\u05D5\u05EA",
  "diff.filterDocs": "\u05EA\u05D9\u05E2\u05D5\u05D3",
  "diff.filterOther": "\u05D0\u05D7\u05E8",
  "diff.searchPlaceholder": "\u05E1\u05D9\u05E0\u05D5\u05DF \u05DC\u05E4\u05D9 \u05E7\u05D5\u05D1\u05E5 \u05D0\u05D5 \u05E1\u05DE\u05DC (/)",
  "diff.loading": "\u05D8\u05D5\u05E2\u05DF git diff...",
  "diff.emptyNoChanges": "\u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0\u05D5 \u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD \u05D1\u05E7\u05D1\u05E6\u05D9\u05DD \u05D1\u05D4\u05E9\u05D5\u05D5\u05D0\u05D4 \u05D1\u05D9\u05DF \u05D4\u05E2\u05E0\u05E4\u05D9\u05DD.",
  "diff.emptyNoMatch": "\u05D0\u05E3 \u05E7\u05D5\u05D1\u05E5 \u05E9\u05D4\u05E9\u05EA\u05E0\u05D4 \u05D0\u05D9\u05E0\u05D5 \u05EA\u05D5\u05D0\u05DD \u05DC\u05DE\u05E1\u05E0\u05DF \u05E9\u05E0\u05D1\u05D7\u05E8.",
  "diff.verifiedTitleOn": "\u05DE\u05E1\u05D5\u05DE\u05DF \u05DB\u05DE\u05D0\u05D5\u05DE\u05EA (\u05DC\u05D7\u05D9\u05E6\u05D4 \u05EA\u05D1\u05D8\u05DC \u05D0\u05EA \u05D4\u05E1\u05D9\u05DE\u05D5\u05DF)",
  "diff.verifiedTitleOff": "\u05E1\u05D9\u05DE\u05D5\u05DF \u05D4\u05E7\u05D5\u05D1\u05E5 \u05DB\u05DE\u05D0\u05D5\u05DE\u05EA",
  "diff.highlightTitle": "\u05D4\u05D3\u05D2\u05E9\u05EA \u05D4\u05E6\u05DE\u05EA\u05D9\u05DD \u05D5\u05D4\u05E7\u05E9\u05EA\u05D5\u05EA \u05D1\u05EA\u05E8\u05E9\u05D9\u05DD \u05E9\u05DE\u05E4\u05E0\u05D9\u05DD \u05DC\u05E7\u05D5\u05D1\u05E5 \u05D4\u05D6\u05D4",
  "diff.canvas": "\u05DE\u05E9\u05D8\u05D7 \u05E6\u05D9\u05D5\u05E8",
  "diff.unexplainedTitle": "\u05D0\u05D9\u05DF \u05D4\u05E4\u05E0\u05D9\u05D4 \u05DC\u05E7\u05D5\u05D1\u05E5 \u05D4\u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05E9\u05D4\u05E9\u05EA\u05E0\u05D4 \u05D1\u05EA\u05E8\u05E9\u05D9\u05DE\u05D9\u05DD, \u05D1\u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05D0\u05D5 \u05D1\u05E1\u05D9\u05DB\u05D5\u05DE\u05D9 \u05D4\u05E4\u05E1\u05D0\u05D5\u05D3\u05D5\u05BE\u05E7\u05D5\u05D3",
  "diff.unexplainedBadge": "\u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8",
  "diff.overrides_one": "\u05E1\u05D9\u05DB\u05D5\u05DD {count}",
  "diff.overrides_many": "{count} \u05E1\u05D9\u05DB\u05D5\u05DE\u05D9\u05DD",
  "diff.notReferenced": "\u05D0\u05D9\u05DF \u05D4\u05E4\u05E0\u05D9\u05D4 \u05DC\u05E7\u05D5\u05D1\u05E5 \u05D4\u05D6\u05D4 \u05DE\u05D0\u05E3 \u05E6\u05D5\u05DE\u05EA, \u05E7\u05E9\u05EA \u05D0\u05D5 \u05D4\u05D7\u05DC\u05D8\u05D4.",
  "diff.symbolTitle": "{kind} {symbol} (\u05E9\u05D5\u05E8\u05D5\u05EA {start}-{end}, {source})",
  "diff.pseudocodeSummary": "\u05E1\u05D9\u05DB\u05D5\u05DD \u05D1\u05E4\u05E1\u05D0\u05D5\u05D3\u05D5\u05BE\u05E7\u05D5\u05D3",
  "diff.resummarizeTitle": "\u05D9\u05E6\u05D9\u05E8\u05D4 \u05DE\u05D7\u05D3\u05E9 \u05E9\u05DC \u05E1\u05D9\u05DB\u05D5\u05DD \u05D1\u05E4\u05E1\u05D0\u05D5\u05D3\u05D5\u05BE\u05E7\u05D5\u05D3 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA Small Model \u05E9\u05DC OpenChamber",
  "diff.summarizing": "\u05DE\u05E1\u05DB\u05DD\u2026",
  "diff.resummarize": "\u05E1\u05D9\u05DB\u05D5\u05DD \u05DE\u05D7\u05D3\u05E9",
  "diff.hideRawDiff": "\u05D4\u05E1\u05EA\u05E8\u05EA \u05D4\u05D4\u05D1\u05D3\u05DC\u05D9\u05DD \u05D4\u05D2\u05D5\u05DC\u05DE\u05D9\u05D9\u05DD",
  "diff.showRawDiff": "\u05D4\u05E6\u05D2\u05EA \u05D4\u05D4\u05D1\u05D3\u05DC\u05D9\u05DD \u05D4\u05D2\u05D5\u05DC\u05DE\u05D9\u05D9\u05DD",
  "diff.noPseudocode": "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05E1\u05D9\u05DB\u05D5\u05DD \u05D1\u05E4\u05E1\u05D0\u05D5\u05D3\u05D5\u05BE\u05E7\u05D5\u05D3.",
  "diff.summarizeTitle": "\u05E1\u05D9\u05DB\u05D5\u05DD \u05E4\u05D5\u05E0\u05E7\u05E6\u05D9\u05D5\u05EA \u05D5\u05DE\u05E7\u05D8\u05E2\u05D9 \u05E7\u05D5\u05D3 \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA Small Model \u05E9\u05DC OpenChamber",
  "diff.summarizeSmallModel": "\u05E1\u05D9\u05DB\u05D5\u05DD (Small Model)",
  "diff.binaryOrEmpty": "\u05D4\u05D4\u05D1\u05D3\u05DC \u05D1\u05D9\u05E0\u05D0\u05E8\u05D9 \u05D0\u05D5 \u05E8\u05D9\u05E7 ({status})",
  "decisions.all": "\u05D4\u05DB\u05D5\u05DC",
  "decisions.agentAutonomous": "\u05D1\u05D9\u05D5\u05D6\u05DE\u05EA \u05D4\u05E1\u05D5\u05DB\u05DF",
  "decisions.userDirected": "\u05D1\u05D4\u05E0\u05D7\u05D9\u05D9\u05EA \u05D4\u05DE\u05E9\u05EA\u05DE\u05E9",
  "decisions.emptyHint": '\u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05EA\u05D5\u05E2\u05D3\u05D5 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05D1\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D6\u05D5. \u05DE\u05D2\u05D1\u05DC\u05D4 \u05D9\u05D3\u05D5\u05E2\u05D4: \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D4\u05D9\u05E8\u05D4 (Small Model) \u05DE\u05E1\u05EA\u05DE\u05DB\u05EA \u05E8\u05E7 \u05E2\u05DC git diff \u05D5\u05DC\u05DB\u05DF \u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05E2\u05D3\u05EA \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA. \u05D9\u05E9 \u05DC\u05D4\u05E4\u05E2\u05D9\u05DC \u05D0\u05EA "\u05E1\u05E7\u05D9\u05E8\u05D4 \u05D1\u05E6\u05F3\u05D0\u05D8" \u05D1\u05E9\u05D9\u05D7\u05EA \u05D4\u05E4\u05D9\u05EA\u05D5\u05D7 \u05D0\u05D5 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05D1\u05D0\u05E4\u05E9\u05E8\u05D5\u05EA Settings \u2192 Decisions: Live Loop \u05DB\u05D3\u05D9 \u05E9\u05D4\u05E1\u05D5\u05DB\u05DF \u05D9\u05EA\u05E2\u05D3 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA whiteboard_add_decision \u05D0\u05D9\u05DC\u05D5 \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05D4\u05EA\u05E7\u05D1\u05DC\u05D5 \u05D1\u05D9\u05D5\u05D6\u05DE\u05EA\u05D5 \u05D5\u05D0\u05D9\u05DC\u05D5 \u05D1\u05D4\u05E0\u05D7\u05D9\u05D9\u05EA \u05D4\u05DE\u05E9\u05EA\u05DE\u05E9.',
  "decisions.emptyFilter": "\u05D0\u05D9\u05DF \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA \u05D4\u05EA\u05D5\u05D0\u05DE\u05D5\u05EA \u05DC\u05DE\u05E1\u05E0\u05DF \u05D4\u05D6\u05D4.",
  "decisions.alternatives": "\u05D7\u05DC\u05D5\u05E4\u05D5\u05EA \u05E9\u05E0\u05E9\u05E7\u05DC\u05D5:",
  "decisions.askAgent": "\u05E9\u05D0\u05DC\u05D4 \u05DC\u05E1\u05D5\u05DB\u05DF \u05E2\u05DC \u05D4\u05D4\u05D7\u05DC\u05D8\u05D4",
  "flow.overview": "\u05DE\u05D1\u05D8 \u05DB\u05DC\u05DC\u05D9",
  "flow.steps": "\u05E9\u05DC\u05D1\u05D9 \u05D4\u05EA\u05D4\u05DC\u05D9\u05DA ({count})",
  "flow.anchoredComponents": "\u05E8\u05DB\u05D9\u05D1\u05D9\u05DD \u05D4\u05DE\u05E7\u05D5\u05E9\u05E8\u05D9\u05DD \u05DC\u05E7\u05D5\u05D3 ({count})",
  "snippet.anchoredCode": "\u05E7\u05D8\u05E2 \u05D4\u05E7\u05D5\u05D3 \u05D4\u05DE\u05E7\u05D5\u05E9\u05E8",
  "snippet.viewInDiff": "\u05D4\u05E6\u05D2\u05D4 \u05D1\u05D4\u05E9\u05D5\u05D5\u05D0\u05EA \u05D4\u05E7\u05D5\u05D3",
  "snippet.close": "\u05E1\u05D2\u05D9\u05E8\u05D4",
  "snippet.loading": "\u05D8\u05D5\u05E2\u05DF \u05E7\u05D8\u05E2 \u05DE\u05D4\u05E7\u05D5\u05D1\u05E5...",
  "callouts.title": "\u05D3\u05D2\u05E9\u05D9\u05DD \u05D5\u05E1\u05D9\u05DB\u05D5\u05E0\u05D9\u05DD ({n})",
  "md.title": "# \u05E1\u05E7\u05D9\u05E8\u05EA Whiteboard: {summary}",
  "md.scope": "- **\u05D4\u05D9\u05E7\u05E3:** {scope}{shaNote}",
  "md.reviewId": "- **\u05DE\u05D6\u05D4\u05D4 \u05D4\u05E1\u05E7\u05D9\u05E8\u05D4:** `{id}`",
  "md.updated": "- **\u05E2\u05D3\u05DB\u05D5\u05DF \u05D0\u05D7\u05E8\u05D5\u05DF:** {updatedAt}",
  "md.parentReview": "- **\u05E1\u05E7\u05D9\u05E8\u05EA \u05D4\u05D0\u05D1 \u05D1\u05E2\u05E8\u05D9\u05DE\u05D4:** `{parentId}`",
  "md.calloutsHeading": "## \u05D3\u05D2\u05E9\u05D9\u05DD \u05D5\u05E1\u05D9\u05DB\u05D5\u05E0\u05D9\u05DD",
  "md.diagramsHeading": "## \u05EA\u05E8\u05E9\u05D9\u05DE\u05D9\u05DD",
  "md.decisionsHeading": "## \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA",
  "md.changedFilesHeading": "## \u05E7\u05D1\u05E6\u05D9\u05DD \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5",
  "md.otherChangedFilesHeading": "### \u05E7\u05D1\u05E6\u05D9\u05DD \u05E0\u05D5\u05E1\u05E4\u05D9\u05DD \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5",
  "md.tableHeader": "| \u05E7\u05D5\u05D1\u05E5 | \u05E7\u05D8\u05D2\u05D5\u05E8\u05D9\u05D4 | \u05D4\u05D1\u05D3\u05DC\u05D9\u05DD |",
  "md.rationale": "\u05E0\u05D9\u05DE\u05D5\u05E7: {text}",
  "md.alternatives": "\u05D7\u05DC\u05D5\u05E4\u05D5\u05EA \u05E9\u05E0\u05E9\u05E7\u05DC\u05D5: {text}",
  "md.explainFlow": "\u05D4\u05E1\u05D1\u05E8 \u05D4\u05EA\u05D4\u05DC\u05D9\u05DA",
  "md.step": "\u05E9\u05DC\u05D1",
  "wb.untitled": "\u05E1\u05E7\u05D9\u05E8\u05EA Whiteboard",
  "wb.explainFlow": "\u05D4\u05E1\u05D1\u05E8 \u05D4\u05EA\u05D4\u05DC\u05D9\u05DA",
  "wb.updated": "\u05E2\u05D3\u05DB\u05D5\u05DF \u05D0\u05D7\u05E8\u05D5\u05DF: {time} UTC",
  "wb.toggleTheme": "\u05D4\u05D7\u05DC\u05E4\u05EA \u05E2\u05E8\u05DB\u05EA \u05E0\u05D5\u05E9\u05D0",
  "wb.filesSummary": "{files} \u05E7\u05D1\u05E6\u05D9\u05DD ({logic} \u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4, +{add}/-{del})",
  "wb.calloutsCount": "{count} \u05D3\u05D2\u05E9\u05D9\u05DD",
  "wb.decisionsCount": "{count} \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA",
  "wb.sessionReviewed": "\u05E7\u05D5\u05D1\u05E6\u05D9 \u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05E9\u05E0\u05E1\u05E7\u05E8\u05D5 \u05D1\u05D4\u05E4\u05E2\u05DC\u05D4 \u05D6\u05D5: {verified}/{total}",
  "wb.unexplainedFilter": "\u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8 ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "\u05D4\u05E7\u05D8\u05E0\u05D4 -",
  "wb.fit": "\u05D4\u05EA\u05D0\u05DE\u05D4 ({percent}%)",
  "wb.zoomIn": "\u05D4\u05D2\u05D3\u05DC\u05D4 +",
  "wb.selectedAnchor": "\u05D4\u05E2\u05D5\u05D2\u05DF \u05E9\u05E0\u05D1\u05D7\u05E8: {anchor}",
  "wb.clear": "\u05E0\u05D9\u05E7\u05D5\u05D9",
  "wb.calloutsTitle": "\u05D3\u05D2\u05E9\u05D9\u05DD \u05D5\u05E1\u05D9\u05DB\u05D5\u05E0\u05D9\u05DD ({count})",
  "wb.severity.security": "\u05D0\u05D1\u05D8\u05D7\u05D4",
  "wb.severity.breaking": "\u05E9\u05D9\u05E0\u05D5\u05D9 \u05E9\u05D5\u05D1\u05E8 \u05EA\u05D0\u05D9\u05DE\u05D5\u05EA",
  "wb.severity.warning": "\u05D0\u05D6\u05D4\u05E8\u05D4",
  "wb.severity.info": "\u05DE\u05D9\u05D3\u05E2",
  "wb.decisionsTitle": "\u05D9\u05D5\u05DE\u05DF \u05D4\u05D7\u05DC\u05D8\u05D5\u05EA ({count})",
  "wb.decisionsAll": "\u05D4\u05DB\u05D5\u05DC ({count})",
  "wb.autonomyAgentTab": "\u05D1\u05D9\u05D5\u05D6\u05DE\u05EA \u05D4\u05E1\u05D5\u05DB\u05DF",
  "wb.autonomyUserTab": "\u05D1\u05D4\u05E0\u05D7\u05D9\u05D9\u05EA \u05D4\u05DE\u05E9\u05EA\u05DE\u05E9",
  "wb.autonomy.agent-autonomous": "\u05D1\u05D9\u05D5\u05D6\u05DE\u05EA \u05D4\u05E1\u05D5\u05DB\u05DF",
  "wb.autonomy.user-directed": "\u05D1\u05D4\u05E0\u05D7\u05D9\u05D9\u05EA \u05D4\u05DE\u05E9\u05EA\u05DE\u05E9",
  "wb.alternatives": "\u05D7\u05DC\u05D5\u05E4\u05D5\u05EA \u05E9\u05E0\u05E9\u05E7\u05DC\u05D5:",
  "wb.changedFilesTitle": "\u05E7\u05D1\u05E6\u05D9\u05DD \u05E9\u05D4\u05E9\u05EA\u05E0\u05D5 ({count})",
  "wb.searchPlaceholder": "\u05E1\u05D9\u05E0\u05D5\u05DF \u05DC\u05E4\u05D9 \u05E7\u05D5\u05D1\u05E5 \u05D0\u05D5 \u05E1\u05DE\u05DC (/)",
  "wb.lenses": "\u05E0\u05E7\u05D5\u05D3\u05D5\u05EA \u05DE\u05D1\u05D8:",
  "wb.all": "\u05D4\u05DB\u05D5\u05DC",
  "wb.filesAll": "\u05D4\u05DB\u05D5\u05DC ({count})",
  "wb.filterLogic": "\u05DC\u05D5\u05D2\u05D9\u05E7\u05D4 \u05D1\u05DC\u05D1\u05D3",
  "wb.filterTests": "\u05D1\u05D3\u05D9\u05E7\u05D5\u05EA",
  "wb.filterDocs": "\u05EA\u05D9\u05E2\u05D5\u05D3",
  "wb.noMatch": "\u05D0\u05D9\u05DF \u05E7\u05D1\u05E6\u05D9\u05DD \u05D4\u05EA\u05D5\u05D0\u05DE\u05D9\u05DD \u05DC\u05DE\u05E1\u05E0\u05DF \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9.",
  "wb.markReviewed": "\u05E1\u05D9\u05DE\u05D5\u05DF \u05DB\u05E7\u05D5\u05D1\u05E5 \u05E9\u05E0\u05E1\u05E7\u05E8 \u05D1\u05D4\u05E4\u05E2\u05DC\u05D4 \u05D6\u05D5",
  "wb.unexplainedBadge": "\u05DC\u05DC\u05D0 \u05D4\u05E1\u05D1\u05E8",
  "wb.showSummary": "\u05D4\u05E6\u05D2\u05EA \u05E1\u05D9\u05DB\u05D5\u05DD",
  "wb.showRawDiff": "\u05D4\u05E6\u05D2\u05EA \u05D4\u05D4\u05D1\u05D3\u05DC\u05D9\u05DD \u05D4\u05D2\u05D5\u05DC\u05DE\u05D9\u05D9\u05DD",
  "wb.importance.high": "\u05D2\u05D1\u05D5\u05D4\u05D4",
  "wb.importance.medium": "\u05D1\u05D9\u05E0\u05D5\u05E0\u05D9\u05EA",
  "wb.importance.low": "\u05E0\u05DE\u05D5\u05DB\u05D4",
  "wb.nodeKind.service": "\u05E9\u05D9\u05E8\u05D5\u05EA",
  "wb.nodeKind.component": "\u05E8\u05DB\u05D9\u05D1",
  "wb.nodeKind.database": "\u05DE\u05E1\u05D3 \u05E0\u05EA\u05D5\u05E0\u05D9\u05DD",
  "wb.nodeKind.actor": "\u05D2\u05D5\u05E8\u05DD \u05DE\u05E9\u05EA\u05EA\u05E3",
  "wb.nodeKind.function": "\u05E4\u05D5\u05E0\u05E7\u05E6\u05D9\u05D4",
  "wb.nodeKind.entity": "\u05D9\u05E9\u05D5\u05EA",
  "wb.changeStatus.added": "\u05E0\u05D5\u05E1\u05E3",
  "wb.changeStatus.modified": "\u05E9\u05D5\u05E0\u05D4",
  "wb.changeStatus.deleted": "\u05E0\u05DE\u05D7\u05E7",
  "wb.changeStatus.unchanged": "\u05DC\u05DC\u05D0 \u05E9\u05D9\u05E0\u05D5\u05D9",
  "serviceClient.noService": "\u05D4\u05E9\u05D9\u05E8\u05D5\u05EA \u05D4\u05DE\u05E7\u05D5\u05DE\u05D9 \u05E9\u05DC Whiteboard \u05D8\u05E8\u05DD \u05D0\u05D5\u05E9\u05E8. \u05D9\u05E9 \u05DC\u05D4\u05E4\u05E2\u05D9\u05DC \u05D0\u05D5\u05EA\u05D5 \u05D3\u05E8\u05DA Settings \u2192 Extensions.",
  "serviceClient.disabled": "\u05D4\u05D4\u05E8\u05D7\u05D1\u05D4 Whiteboard \u05DE\u05D5\u05E9\u05D1\u05EA\u05EA \u05EA\u05D7\u05EA Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "\u05D4\u05EA\u05E7\u05D1\u05DC JSON \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05DE\u05D4\u05E9\u05D9\u05E8\u05D5\u05EA ({status}).",
  "serviceClient.httpStatus": "\u05D4\u05E9\u05D9\u05E8\u05D5\u05EA \u05D4\u05D7\u05D6\u05D9\u05E8 HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "\u05D2\u05D5\u05E3 \u05D4\u05D1\u05E7\u05E9\u05D4 \u05D2\u05D3\u05D5\u05DC \u05DE\u05D3\u05D9.",
  "serviceError.DIR_REQUIRED": '\u05E4\u05E8\u05DE\u05D8\u05E8 \u05D4\u05E9\u05D0\u05D9\u05DC\u05EA\u05D4 \u05D4\u05E0\u05D3\u05E8\u05E9 "dir" \u05D7\u05E1\u05E8.',
  "serviceError.PROJECT_DIR_NOT_FOUND": "\u05EA\u05D9\u05E7\u05D9\u05D9\u05EA \u05D4\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8 \u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0\u05D4: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": '\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05DC\u05E4\u05E8\u05DE\u05D8\u05E8 \u05DE\u05E1\u05D5\u05D2 \u05DE\u05E1\u05E4\u05E8 \u05E9\u05DC\u05DD: "{value}".',
  "serviceError.BODY_INVALID_JSON": "\u05D2\u05D5\u05E3 \u05D4\u05D1\u05E7\u05E9\u05D4 \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA \u05D1\u05E4\u05D5\u05E8\u05DE\u05D8 JSON \u05EA\u05E7\u05D9\u05DF.",
  "serviceError.BODY_NOT_OBJECT": "\u05D2\u05D5\u05E3 \u05D4\u05D1\u05E7\u05E9\u05D4 \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA \u05D0\u05D5\u05D1\u05D9\u05D9\u05E7\u05D8 JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '\u05D4\u05E2\u05E8\u05DA \u05E9\u05DC "overrides" \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA \u05DE\u05E2\u05E8\u05DA.',
  "serviceError.UNAUTHORIZED": "\u05D0\u05D9\u05DF \u05D4\u05E8\u05E9\u05D0\u05D4",
  "serviceError.INVALID_SESSION_EVENT": "\u05E0\u05EA\u05D5\u05E0\u05D9 \u05D0\u05D9\u05E8\u05D5\u05E2 \u05D4\u05D4\u05E4\u05E2\u05DC\u05D4 \u05D0\u05D9\u05E0\u05DD \u05EA\u05E7\u05D9\u05E0\u05D9\u05DD.",
  "serviceError.INVALID_DECISION_TRACKING": '\u05D4\u05E2\u05E8\u05DA \u05E9\u05DC decisionTracking \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA "on-demand" \u05D0\u05D5 "live-loop".',
  "serviceError.INVALID_BASE_REF": '\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05E2\u05D1\u05D5\u05E8 baseRef: "{ref}".',
  "serviceError.INVALID_HEAD_REF": '\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05E2\u05D1\u05D5\u05E8 headRef: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": '\u05D7\u05D5\u05D1\u05D4 \u05DC\u05E1\u05E4\u05E7 \u05D0\u05EA \u05D4\u05E9\u05D3\u05D4 "summary" \u05E9\u05DC \u05D4\u05E1\u05E7\u05D9\u05E8\u05D4.',
  "serviceError.INVALID_REVIEW_ID": '\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05E2\u05D1\u05D5\u05E8 reviewId: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": '\u05D4\u05E1\u05E7\u05D9\u05E8\u05D4 "{reviewId}" \u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0\u05D4.',
  "serviceError.NO_VALID_OVERRIDES": "\u05DC\u05D0 \u05E1\u05D5\u05E4\u05E7\u05D5 \u05E2\u05E8\u05DB\u05D9 \u05E2\u05E7\u05D9\u05E4\u05D4 \u05EA\u05E7\u05D9\u05E0\u05D9\u05DD \u05DC\u05DE\u05E7\u05D8\u05E2\u05D9 \u05D4\u05E9\u05D9\u05E0\u05D5\u05D9\u05D9\u05DD.",
  "serviceError.INVALID_EXPORT_FORMAT": '\u05D4\u05E2\u05E8\u05DA \u05E9\u05DC format \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA "html" \u05D0\u05D5 "markdown".',
  "serviceError.NOT_FOUND": "\u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0",
  "serviceError.INTERNAL_ERROR": "\u05E9\u05D2\u05D9\u05D0\u05EA \u05E9\u05E8\u05EA \u05E4\u05E0\u05D9\u05DE\u05D9\u05EA",
  "serviceError.INVALID_FILE_PATH": "\u05D4\u05E0\u05EA\u05D9\u05D1 \u05D4\u05D9\u05D7\u05E1\u05D9 \u05DC\u05E7\u05D5\u05D1\u05E5 \u05D0\u05D9\u05E0\u05D5 \u05EA\u05E7\u05D9\u05DF.",
  "serviceError.PATH_ESCAPES_PROJECT": "\u05D4\u05E0\u05EA\u05D9\u05D1 \u05D7\u05D5\u05E8\u05D2 \u05DE\u05EA\u05D9\u05E7\u05D9\u05D9\u05EA \u05D4\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "\u05D9\u05E2\u05D3 \u05D4\u05E7\u05D9\u05E9\u05D5\u05E8 \u05D4\u05E1\u05DE\u05DC\u05D9 \u05E0\u05DE\u05E6\u05D0 \u05DE\u05D7\u05D5\u05E5 \u05DC\u05EA\u05D9\u05E7\u05D9\u05D9\u05EA \u05D4\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8.",
  "serviceError.FILE_NOT_FOUND": "\u05D4\u05E7\u05D5\u05D1\u05E5 \u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0: {path}",
  "serviceError.NOT_REGULAR_FILE": "\u05D4\u05D9\u05E2\u05D3 \u05D0\u05D9\u05E0\u05D5 \u05E7\u05D5\u05D1\u05E5 \u05E8\u05D2\u05D9\u05DC: {path}",
  "serviceError.INVALID_TAGS": "\u05EA\u05D2\u05D9\u05D5\u05EA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D5\u05EA."
};

// src/shared/locales/it.ts
var IT = {
  "common.noProject": "Nessun progetto",
  "common.refresh": "Aggiorna",
  "common.close": "Chiudi",
  "common.askAgent": "Chiedi all'agente",
  "time.justNow": "ora",
  "time.minutesAgo": "{n} min fa",
  "time.hoursAgo": "{n} h fa",
  "time.daysAgo": "{n} g fa",
  "status.nudging": "File di logica modificati: {count} (+{add}/-{del} rispetto a {base}) \u2014 nessuna revisione per questo commit",
  "status.fresh": "Revisione completata \u2022 {head} aggiornato",
  "status.changedVsBase": "File modificati rispetto a {base}: {total}, di cui {logic} di logica",
  "status.ready": "Pronto per preparare una revisione o spiegare un flusso",
  "toast.promptDrafted": "Prompt per la revisione Whiteboard preparato nel campo della chat.",
  "toast.smallModelFailed": "Errore di Small Model: {error}",
  "toast.quickDraftSaved": "Bozza rapida di Small Model salvata.",
  "toast.hunkSummarySaved": "Riepilogo di Small Model salvato per {filePath}.",
  "toast.contextSent": "Contesto inserito nel campo della chat \u2014 controlla il messaggio e premi Invia.",
  "toast.verifyNode": "Verifica {label}",
  "toast.decisionTitle": "Decisione: {title}",
  "toast.promptInserted": "Prompt per la revisione del branch inserito nel campo della chat.",
  "toast.noChangedFiles": "Nessun file modificato tra {base} e {head}.",
  "toast.quickDraftCreatedTruncated": "Bozza rapida creata ({included}/{total} file rientrano nel limite di Small Model).",
  "toast.quickDraftCreated": "Bozza rapida creata da {base}...{head}.",
  "toast.liveLoopEnabled": "Tracciamento delle decisioni in tempo reale attivato per {project}.",
  "toast.liveLoopCleared": "Istruzione di tracciamento in tempo reale rimossa per {project} (modalit\xE0 su richiesta).",
  "toast.instructionsRejected": `Impossibile applicare l'istruzione dell'area di lavoro: l'host ha rifiutato l'aggiornamento delle istruzioni. Approva "instructions" in Settings \u2192 Extensions.`,
  "toast.instructionsWarning": `Impossibile applicare l'istruzione dell'area di lavoro: {warning}. Approva "instructions" in Settings \u2192 Extensions.`,
  "toast.summarizeAdded": "Voci aggiunte al riepilogo in pseudocodice per {filePath}: {count}.",
  "toast.refreshPromptInserted": "Prompt per aggiornare la revisione inserito nel campo della chat.",
  "toast.unexplainedFileTitle": "File senza spiegazione: {filePath}",
  "toast.explainFlowPromptInserted": "Prompt per il percorso guidato del flusso di dati inserito nella chat \u2014 premi Invia per vedere come si forma il diagramma.",
  "toast.copiedMarkdown": "Revisione in Markdown + Mermaid copiata negli appunti.",
  "toast.copyMarkdownFailed": "Impossibile accedere agli appunti \u2014 usa Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "{filename} ({sizeKb} KB) salvato in {outputPath}",
  "toast.exportSavedTruncated": "{filename} ({sizeKb} KB) salvato in ...{tail}",
  "settings.postTurn": "A fine turno:",
  "settings.modeOff": "Disattivato",
  "settings.modeNudge": "Promemoria",
  "settings.modeAutoDraft": "Bozza automatica",
  "settings.minLogicFiles": "Minimo file di logica:",
  "settings.decisions": "Decisioni:",
  "settings.onDemand": "Su richiesta",
  "settings.liveLoop": "In tempo reale",
  "settings.decisionTrackingTitle": "Scegli se registrare le decisioni solo con \xABRivedi in chat\xBB (su richiesta) o durante la sessione tramite le istruzioni dell'area di lavoro (in tempo reale)",
  "settings.decisionsHint": "Limite noto: Bozza rapida (Small Model) legge solo git diff e non pu\xF2 registrare le decisioni. Usa \xABRivedi in chat\xBB o la modalit\xE0 \xABIn tempo reale\xBB.",
  "settings.done": "Fine",
  "settings.language": "Lingua",
  "settings.localeAuto": "Automatica",
  "settings.button": "Impostazioni",
  "settings.title": "Configura la revisione automatica a fine turno e il tracciamento delle decisioni in tempo reale",
  "export.title": "Esporta la revisione in Markdown o come file HTML interattivo autonomo",
  "export.button": "Esporta",
  "export.saving": "Salvataggio\u2026",
  "export.copyMarkdown": "Copia Markdown",
  "export.copyMarkdownDesc": "Incolla nella descrizione o in un commento di una PR / MR",
  "export.saveMarkdown": "Salva Markdown (.md)",
  "export.saveMarkdownDesc": "Salva in exports/ di Whiteboard e permette di copiare il percorso",
  "export.saveHtml": "Salva HTML interattivo (.html)",
  "export.saveHtmlDesc": "Salva il visualizzatore autonomo in exports/ come artefatto per PR / MR",
  "review.backToReviews": "\u2190 Revisioni",
  "review.switchProjectTitle": "Cambia area di lavoro del progetto",
  "review.staleTitle": "HEAD registrato: {recorded} \u2192 attuale: {current}. Fai clic per preparare il prompt di aggiornamento.",
  "review.staleRefreshCount": "Da aggiornare (+{count}) \u2022 Aggiorna",
  "review.staleRefresh": "Da aggiornare \u2022 Aggiorna",
  "review.viewModeTitle": "Alterna le viste Corsie e Grafo",
  "review.viewSwimlane": "Corsie",
  "review.viewGraph": "Grafo",
  "review.densityTitle": "Cambia la spaziatura del diagramma",
  "review.densityCompact": "Compatta",
  "review.densityWide": "Ampia",
  "review.tabCanvas": "Area di disegno",
  "review.tabWalkthrough": "Percorso guidato",
  "review.tabDiff": "Diff ({count})",
  "review.tabDecisions": "Decisioni ({count})",
  "review.autonomousCount": "Decisioni autonome dell'agente: {count}",
  "review.drawerToggleTitleHide": "Espandi il diagramma a tutta larghezza",
  "review.drawerToggleTitleShow": "Mostra il pannello laterale",
  "review.hideDrawer": "Nascondi pannello",
  "review.showDrawer": "Mostra pannello",
  "list.openProjectHint": "Apri un'area di lavoro del progetto per consultare le revisioni Whiteboard.",
  "list.emptyTitle": "Nessuna revisione per questo progetto",
  "list.emptyHint": "Chiedi all'agente di illustrare le modifiche del branch in una revisione visiva su Whiteboard.",
  "list.explainChanges": "Spiega le modifiche in Whiteboard",
  "list.explainPrefix": "Spiega",
  "list.diagrams_one": "{count} diagramma",
  "list.diagrams_many": "{count} diagrammi",
  "list.decisions_one": "{count} decisione",
  "list.decisions_many": "{count} decisioni",
  "list.explainPlaceholder": "Spiega un flusso di dati\u2026",
  "list.explainButton": "Spiega",
  "tags.viewByProject": "Per progetto",
  "tags.viewByTags": "Per tag",
  "tags.viewToggleTitle": "Alterna tra la vista per progetto e la vista per tag",
  "tags.groupBy": "Raggruppa per",
  "tags.groupAuto": "Automatico",
  "tags.groupHint": 'Automatico sceglie "task" se presente, altrimenti il tipo con il maggior numero di revisioni con tag. Le revisioni senza tag del tipo selezionato compaiono in Non assegnato.',
  "tags.currentOnly": "Solo {tag} corrente",
  "tags.currentTitle": "Mostra solo le revisioni con il tag predefinito della directory corrente",
  "tags.currentBadge": "\u25CF Corrente",
  "tags.unassigned": "Non assegnato {kind} ({count})",
  "tags.unassignedNote": "Revisioni senza tag {kind}",
  "tags.unassignedAll": "Non assegnato ({count})",
  "tags.unassignedAllNote": "Ancora nessun tag. Aggiungi tag con \uFF0B su una scheda e le revisioni verranno raggruppate automaticamente per tag.",
  "tags.groupStats": "{count} revisioni \xB7 su {projects} progetti",
  "tags.groupStatsCount": "{count} revisioni",
  "tags.filtering": "Filtro:",
  "tags.clearFilter": "Rimuovi filtro",
  "tags.clearAll": "Rimuovi filtri e ricerca",
  "tags.emptyTitle": "Nessuna revisione corrispondente",
  "tags.emptySub": "Nessuna revisione corrisponde al filtro tag attuale, alla ricerca o al filtro solo corrente. Prova a rimuoverli.",
  "tags.emptyNoTags": "Ancora nessuna revisione con tag",
  "tags.emptyNoTagsHint": "Crea una revisione con tag oppure, dopo averla creata, aggiungi tag dalla vista Per tag.",
  "tags.loadFailed": "Caricamento delle revisioni non riuscito: {error}",
  "tags.searchPlaceholder": "Cerca titoli\u2026",
  "tags.addPlaceholder": "kind:value, premi Invio per aggiungere",
  "tags.addButton": "Aggiungi",
  "tags.addHint": "Tipo in minuscolo + due punti + valore, es. pr:12, repo:demo",
  "tags.invalidFormat": "Formato non valido: previsto kind:value.",
  "tags.duplicate": "Il tag esiste gi\xE0.",
  "tags.limit": "Una revisione pu\xF2 avere al massimo {max} tag.",
  "tags.saved": "Salvato",
  "tags.saveFailed": "Salvataggio dei tag non riuscito: {error}",
  "tags.removeTitle": "Rimuovi tag {tag}",
  "tags.noTagsOnReview": "Nessun tag",
  "tags.reviewsPane": "Revisioni",
  "tags.collapseList": "Comprimi elenco",
  "tags.expandList": "Espandi elenco",
  "tags.collapseGroup": "Comprimi gruppo",
  "tags.expandGroup": "Espandi gruppo",
  "tags.loading": "Caricamento revisioni\u2026",
  "tags.projectPill": "Progetto:",
  "explain.placeholder": "Quale flusso di dati deve disegnare l'agente? (es. \xABpassaggio di consegne tra centri di costo\xBB)",
  "explain.draftPrompt": "Prepara prompt",
  "explain.cancel": "Annulla",
  "explain.explainFlow": "Spiega il flusso",
  "explain.quickDraftTitle": "Genera una bozza di revisione da git diff con Small Model di OpenChamber (limite noto: legge solo git diff e non registra le decisioni prese in chat)",
  "explain.drafting": "Preparazione bozza\u2026",
  "explain.quickDraft": "Bozza rapida",
  "explain.reviewInChat": "Rivedi in chat",
  "explain.muteTitle": "Disattiva l'evidenziazione del promemoria per questo commit",
  "explain.mute": "Silenzia",
  "canvas.noDiagrams": "Questa revisione non contiene ancora diagrammi.",
  "canvas.noDiagramsTitle": "Nessun diagramma Whiteboard",
  "canvas.noDiagramsTitleFor": "Nessun diagramma Whiteboard per {project}",
  "canvas.emptyHint": "Chiedi all'agente OpenCode di spiegare un flusso di dati su qualsiasi branch o di esaminare le modifiche del branch con diagrammi collegati al codice.",
  "canvas.openWorkspaceHint": "Apri un'area di lavoro del progetto in OpenChamber per consultare le revisioni Whiteboard.",
  "canvas.explainPlaceholder": "Spiega il flusso di dati per\u2026 (es. \xABfinestra di passaggio consegne\xBB)",
  "canvas.explainDataFlow": "Spiega il flusso di dati",
  "canvas.quickDraftTitle": "Genera direttamente una bozza di revisione con Small Model di OpenChamber (limite noto: legge solo git diff e non registra le decisioni prese in chat)",
  "canvas.draftingReview": "Preparazione della revisione\u2026",
  "canvas.quickDraftSmallModel": "Bozza rapida (Small Model)",
  "canvas.reviewBranchDiffChat": "Rivedi il diff del branch (chat)",
  "canvas.resizeTitle": "Trascina per ridimensionare l'area di disegno e il pannello",
  "canvas.layoutFailed": "Impossibile disporre gli elementi del diagramma: {message}",
  "canvas.prev": "Indietro",
  "canvas.next": "Avanti",
  "canvas.start": "Inizia",
  "canvas.reset": "Reimposta",
  "canvas.walkthroughSteps": "Percorso guidato ({count} passaggi)",
  "canvas.stepProgress": "Passaggio {index}/{total}",
  "canvas.stepProgressLabel": "Passaggio {index}/{total}: {label}",
  "canvas.stepLabel": "Passaggio {n}",
  "canvas.askAgent": "Chiedi all'agente",
  "canvas.askAgentTitle": "Chiedi all'agente OpenCode informazioni su questo nodo",
  "canvas.sequenceNoParticipants": "Questo diagramma di sequenza non ha ancora partecipanti.",
  "canvas.sequenceNoMessages": "In questo diagramma non sono ancora stati registrati messaggi di sequenza.",
  "nodeKind.service": "Servizio",
  "nodeKind.component": "Componente",
  "nodeKind.database": "Database",
  "nodeKind.actor": "Attore",
  "nodeKind.function": "Funzione",
  "nodeKind.entity": "Entit\xE0",
  "changeStatus.added": "aggiunto",
  "changeStatus.modified": "modificato",
  "changeStatus.deleted": "eliminato",
  "changeStatus.unchanged": "invariato",
  "severity.security": "SICUREZZA",
  "severity.breaking": "INCOMPATIBILIT\xC0",
  "severity.warning": "AVVISO",
  "severity.info": "NOTA",
  "category.logic": "logica",
  "category.test": "test",
  "category.docs": "documentazione",
  "category.config": "configurazione",
  "category.generated": "generato",
  "importance.high": "alta",
  "importance.medium": "media",
  "importance.low": "bassa",
  "autonomy.agent-autonomous": "autonoma dell'agente",
  "autonomy.user-directed": "su indicazione dell'utente",
  "diff.verifiedCount": "File di logica verificati: {verified}/{total}",
  "diff.foldedNonLogic": "File non di logica compressi: {count}",
  "diff.unexplainedCount": "Senza spiegazione: {count}",
  "diff.verifyLogic": "Verifica la logica",
  "diff.reset": "Reimposta",
  "diff.lensesLabel": "PROSPETTIVE",
  "diff.lensAll": "Tutte ({count})",
  "diff.filterAll": "Tutti",
  "diff.filterLogic": "Solo logica",
  "diff.filterUnexplained": "Senza spiegazione",
  "diff.filterTests": "Test",
  "diff.filterDocs": "Documentazione",
  "diff.filterOther": "Altro",
  "diff.searchPlaceholder": "Filtra per file o simbolo (/)",
  "diff.loading": "Caricamento di git diff...",
  "diff.emptyNoChanges": "Nessun file modificato nel confronto tra questi branch.",
  "diff.emptyNoMatch": "Nessun file modificato corrisponde al filtro selezionato.",
  "diff.verifiedTitleOn": "Contrassegnato come verificato (fai clic per annullare)",
  "diff.verifiedTitleOff": "Contrassegna il file come verificato",
  "diff.highlightTitle": "Evidenzia i nodi e gli archi del diagramma che fanno riferimento a questo file",
  "diff.canvas": "Area di disegno",
  "diff.unexplainedTitle": "Nessun diagramma, decisione o riepilogo in pseudocodice rimanda al file di logica modificato",
  "diff.unexplainedBadge": "senza spiegazione",
  "diff.overrides_one": "{count} riepilogo",
  "diff.overrides_many": "{count} riepiloghi",
  "diff.notReferenced": "Nessun nodo, arco o decisione fa riferimento a questo file.",
  "diff.symbolTitle": "{kind} {symbol} (righe {start}-{end}, {source})",
  "diff.pseudocodeSummary": "RIEPILOGO IN PSEUDOCODICE",
  "diff.resummarizeTitle": "Rigenera il riepilogo in pseudocodice con Small Model di OpenChamber",
  "diff.summarizing": "Riepilogo in corso\u2026",
  "diff.resummarize": "Rigenera riepilogo",
  "diff.hideRawDiff": "Nascondi diff originale",
  "diff.showRawDiff": "Mostra diff originale",
  "diff.noPseudocode": "Nessun riepilogo in pseudocodice.",
  "diff.summarizeTitle": "Riepiloga le funzioni e i blocchi modificati con Small Model di OpenChamber",
  "diff.summarizeSmallModel": "Riepiloga (Small Model)",
  "diff.binaryOrEmpty": "Diff binario o vuoto ({status})",
  "decisions.all": "Tutte",
  "decisions.agentAutonomous": "Autonome dell'agente",
  "decisions.userDirected": "Su indicazione dell'utente",
  "decisions.emptyHint": "Nessuna decisione registrata per questa revisione. Limite noto: Bozza rapida (Small Model) legge solo git diff e non pu\xF2 registrare le decisioni. Usa \xABRivedi in chat\xBB nella sessione di sviluppo o attiva Settings \u2192 Decisions: Live Loop per registrare tramite whiteboard_add_decision le scelte autonome dell'agente e quelle su indicazione dell'utente.",
  "decisions.emptyFilter": "Nessuna decisione corrisponde al filtro.",
  "decisions.alternatives": "Alternative considerate:",
  "decisions.askAgent": "Chiedi all'agente di questa decisione",
  "flow.overview": "PANORAMICA",
  "flow.steps": "PASSAGGI DEL FLUSSO ({count})",
  "flow.anchoredComponents": "COMPONENTI COLLEGATI AL CODICE ({count})",
  "snippet.anchoredCode": "Codice collegato",
  "snippet.viewInDiff": "Mostra nel diff",
  "snippet.close": "Chiudi",
  "snippet.loading": "Caricamento dell'estratto del file...",
  "callouts.title": "Segnalazioni e rischi ({n})",
  "md.title": "# Revisione Whiteboard: {summary}",
  "md.scope": "- **Ambito:** {scope}{shaNote}",
  "md.reviewId": "- **ID revisione:** `{id}`",
  "md.updated": "- **Ultimo aggiornamento:** {updatedAt}",
  "md.parentReview": "- **Revisione padre nello stack:** `{parentId}`",
  "md.calloutsHeading": "## Segnalazioni e rischi",
  "md.diagramsHeading": "## Diagrammi",
  "md.decisionsHeading": "## Decisioni",
  "md.changedFilesHeading": "## File modificati",
  "md.otherChangedFilesHeading": "### Altri file modificati",
  "md.tableHeader": "| File | Categoria | Diff |",
  "md.rationale": "Motivazione: {text}",
  "md.alternatives": "Alternative considerate: {text}",
  "md.explainFlow": "Spiega il flusso",
  "md.step": "passaggio",
  "wb.untitled": "Revisione Whiteboard",
  "wb.explainFlow": "Spiega il flusso",
  "wb.updated": "Ultimo aggiornamento: {time} UTC",
  "wb.toggleTheme": "Cambia tema",
  "wb.filesSummary": "{files} file ({logic} di logica, +{add}/-{del})",
  "wb.calloutsCount": "Segnalazioni: {count}",
  "wb.decisionsCount": "Decisioni: {count}",
  "wb.sessionReviewed": "File di logica verificati nella sessione: {verified}/{total}",
  "wb.unexplainedFilter": "Senza spiegazione ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Zoom -",
  "wb.fit": "Adatta ({percent}%)",
  "wb.zoomIn": "Zoom +",
  "wb.selectedAnchor": "Riferimento selezionato: {anchor}",
  "wb.clear": "Cancella",
  "wb.calloutsTitle": "Segnalazioni e rischi ({count})",
  "wb.severity.security": "SICUREZZA",
  "wb.severity.breaking": "INCOMPATIBILIT\xC0",
  "wb.severity.warning": "AVVISO",
  "wb.severity.info": "INFO",
  "wb.decisionsTitle": "Registro delle decisioni ({count})",
  "wb.decisionsAll": "Tutte ({count})",
  "wb.autonomyAgentTab": "Autonome dell'agente",
  "wb.autonomyUserTab": "Su indicazione dell'utente",
  "wb.autonomy.agent-autonomous": "autonoma dell'agente",
  "wb.autonomy.user-directed": "su indicazione dell'utente",
  "wb.alternatives": "Alternative considerate:",
  "wb.changedFilesTitle": "File modificati ({count})",
  "wb.searchPlaceholder": "Filtra per file o simbolo (/)",
  "wb.lenses": "Prospettive:",
  "wb.all": "Tutte",
  "wb.filesAll": "Tutti ({count})",
  "wb.filterLogic": "Solo logica",
  "wb.filterTests": "Test",
  "wb.filterDocs": "Documentazione",
  "wb.noMatch": "Nessun file corrisponde al filtro attuale.",
  "wb.markReviewed": "Segna come verificato in questa sessione",
  "wb.unexplainedBadge": "senza spiegazione",
  "wb.showSummary": "Mostra riepilogo",
  "wb.showRawDiff": "Mostra diff originale",
  "wb.importance.high": "ALTA",
  "wb.importance.medium": "MEDIA",
  "wb.importance.low": "BASSA",
  "wb.nodeKind.service": "SERVIZIO",
  "wb.nodeKind.component": "COMPONENTE",
  "wb.nodeKind.database": "DATABASE",
  "wb.nodeKind.actor": "ATTORE",
  "wb.nodeKind.function": "FUNZIONE",
  "wb.nodeKind.entity": "ENTIT\xC0",
  "wb.changeStatus.added": "AGGIUNTO",
  "wb.changeStatus.modified": "MODIFICATO",
  "wb.changeStatus.deleted": "ELIMINATO",
  "wb.changeStatus.unchanged": "INVARIATO",
  "serviceClient.noService": "Il servizio locale di Whiteboard non \xE8 ancora autorizzato. Abilitalo in Settings \u2192 Extensions.",
  "serviceClient.disabled": "L'estensione Whiteboard \xE8 disattivata in Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "Il servizio ha restituito JSON non valido ({status}).",
  "serviceClient.httpStatus": "Il servizio ha restituito HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "Il corpo della richiesta \xE8 troppo grande.",
  "serviceError.DIR_REQUIRED": 'Manca il parametro di query obbligatorio "dir".',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Directory del progetto non trovata: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Parametro intero non valido: "{value}".',
  "serviceError.BODY_INVALID_JSON": "Il corpo della richiesta deve contenere JSON valido.",
  "serviceError.BODY_NOT_OBJECT": "Il corpo della richiesta deve essere un oggetto JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" deve essere un array.',
  "serviceError.UNAUTHORIZED": "Accesso non autorizzato",
  "serviceError.INVALID_SESSION_EVENT": "Dati non validi per l'evento di sessione.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking deve essere "on-demand" o "live-loop".',
  "serviceError.INVALID_BASE_REF": 'baseRef "{ref}" non valido.',
  "serviceError.INVALID_HEAD_REF": 'headRef "{ref}" non valido.',
  "serviceError.SUMMARY_REQUIRED": 'Il campo "summary" della revisione \xE8 obbligatorio.',
  "serviceError.INVALID_REVIEW_ID": 'reviewId "{reviewId}" non valido.',
  "serviceError.REVIEW_NOT_FOUND": 'Revisione "{reviewId}" non trovata.',
  "serviceError.NO_VALID_OVERRIDES": "Nessuna sostituzione valida fornita per i blocchi del diff.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format deve essere "html" o "markdown".',
  "serviceError.NOT_FOUND": "Risorsa non trovata",
  "serviceError.INTERNAL_ERROR": "Errore interno del server",
  "serviceError.INVALID_FILE_PATH": "Percorso relativo del file non valido.",
  "serviceError.PATH_ESCAPES_PROJECT": "Il percorso \xE8 esterno alla directory del progetto.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "La destinazione del collegamento simbolico \xE8 esterna alla directory del progetto.",
  "serviceError.FILE_NOT_FOUND": "File non trovato: {path}",
  "serviceError.NOT_REGULAR_FILE": "La destinazione non \xE8 un file regolare: {path}",
  "serviceError.INVALID_TAGS": "Tag non validi."
};

// src/shared/locales/gl.ts
var GL = {
  "common.noProject": "Sen proxecto",
  "common.refresh": "Actualizar",
  "common.close": "Pechar",
  "common.askAgent": "Preguntar ao axente",
  "time.justNow": "agora mesmo",
  "time.minutesAgo": "hai {n} min",
  "time.hoursAgo": "hai {n} h",
  "time.daysAgo": "hai {n} d",
  "status.nudging": "{count} ficheiro{s} de l\xF3xica con cambios (+{add}/-{del} respecto de {base}) \u2014 este commit a\xEDnda non ten revisi\xF3n",
  "status.fresh": "Revisado \u2022 {head} ao d\xEDa",
  "status.changedVsBase": "{logic} de l\xF3xica / {total} ficheiro{s} con cambios respecto de {base}",
  "status.ready": "Todo listo para preparar unha revisi\xF3n ou explicar un fluxo",
  "toast.promptDrafted": "Preparouse no chat a solicitude de revisi\xF3n de Whiteboard.",
  "toast.smallModelFailed": "Fallou Small Model: {error}",
  "toast.quickDraftSaved": "Gardouse o borrador r\xE1pido de revisi\xF3n de Small Model.",
  "toast.hunkSummarySaved": "Gardouse o resumo de Small Model para {filePath}.",
  "toast.contextSent": "Engadiuse o contexto \xE1 caixa de mensaxes do chat. Rev\xEDsao e preme Enviar.",
  "toast.verifyNode": "Verificar {label}",
  "toast.decisionTitle": "Decisi\xF3n: {title}",
  "toast.promptInserted": "Engadiuse \xE1 caixa de mensaxes do chat a solicitude de revisi\xF3n da rama.",
  "toast.noChangedFiles": "Non se atoparon ficheiros con cambios entre {base} e {head}.",
  "toast.quickDraftCreatedTruncated": "Creouse o borrador r\xE1pido (couberon {included}/{total} ficheiros dentro do l\xEDmite de Small Model).",
  "toast.quickDraftCreated": "Creouse o borrador r\xE1pido a partir de {base}...{head}.",
  "toast.liveLoopEnabled": "Activouse o seguimento continuo das decisi\xF3ns de {project}.",
  "toast.liveLoopCleared": "Retirouse a instruci\xF3n de seguimento continuo de {project} (modo baixo demanda).",
  "toast.instructionsRejected": 'Non se puido aplicar a instruci\xF3n do espazo de traballo: a aplicaci\xF3n anfitrioa rexeitou a actualizaci\xF3n das instruci\xF3ns. Autoriza "instructions" en Settings \u2192 Extensions.',
  "toast.instructionsWarning": 'Non se puido aplicar a instruci\xF3n do espazo de traballo: {warning}. Autoriza "instructions" en Settings \u2192 Extensions.',
  "toast.summarizeAdded": "Engad\xEDronse elementos ao resumo en pseudoc\xF3digo de {filePath}: {count}.",
  "toast.refreshPromptInserted": "Engadiuse \xE1 caixa de mensaxes do chat a solicitude de actualizaci\xF3n da revisi\xF3n.",
  "toast.unexplainedFileTitle": "Ficheiro sen explicar: {filePath}",
  "toast.explainFlowPromptInserted": "Engadiuse ao chat a solicitude dun percorrido polo fluxo de datos. Preme Enviar para ver como se debuxa.",
  "toast.copiedMarkdown": "Copiouse a revisi\xF3n en Markdown + Mermaid no portapapeis.",
  "toast.copyMarkdownFailed": "Non se puido acceder ao portapapeis. Usa Export \u2192 Save Markdown (.md).",
  "toast.exportSaved": "Gardouse {filename} ({sizeKb} KB) en {outputPath}",
  "toast.exportSavedTruncated": "Gardouse {filename} ({sizeKb} KB) en ...{tail}",
  "settings.postTurn": "Tras cada quenda:",
  "settings.modeOff": "Desactivado",
  "settings.modeNudge": "Lembrete",
  "settings.modeAutoDraft": "Borrador autom\xE1tico",
  "settings.minLogicFiles": "M\xEDn. de ficheiros de l\xF3xica:",
  "settings.decisions": "Decisi\xF3ns:",
  "settings.onDemand": "Baixo demanda",
  "settings.liveLoop": "Seguimento continuo",
  "settings.decisionTrackingTitle": "Escolle se queres rexistrar decisi\xF3ns s\xF3 ao usar \xABRevisar no chat\xBB (baixo demanda) ou durante a sesi\xF3n mediante instruci\xF3ns do espazo de traballo (seguimento continuo)",
  "settings.decisionsHint": "Limitaci\xF3n co\xF1ecida: o borrador r\xE1pido (Small Model) s\xF3 le git diff e non pode rexistrar decisi\xF3ns. Usa \xABRevisar no chat\xBB ou o seguimento continuo.",
  "settings.done": "Feito",
  "settings.language": "Idioma",
  "settings.localeAuto": "Autom\xE1tico",
  "settings.button": "Configuraci\xF3n",
  "settings.title": "Configurar a revisi\xF3n autom\xE1tica tras cada quenda e o seguimento continuo das decisi\xF3ns",
  "export.title": "Exportar a revisi\xF3n como Markdown ou HTML interactivo aut\xF3nomo",
  "export.button": "Exportar",
  "export.saving": "Gardando\u2026",
  "export.copyMarkdown": "Copiar Markdown",
  "export.copyMarkdownDesc": "Pega o texto na descrici\xF3n ou nun comentario dunha PR ou MR",
  "export.saveMarkdown": "Gardar Markdown (.md)",
  "export.saveMarkdownDesc": "Garda o ficheiro en exports/ de Whiteboard e permite copiar a ruta",
  "export.saveHtml": "Gardar HTML interactivo (.html)",
  "export.saveHtmlDesc": "Garda o visor aut\xF3nomo en exports/ para usalo como artefacto dunha PR ou MR",
  "review.backToReviews": "\u2190 Revisi\xF3ns",
  "review.switchProjectTitle": "Cambiar de espazo de traballo do proxecto",
  "review.staleTitle": "HEAD rexistrado: {recorded} \u2192 actual: {current}. Preme para preparar unha solicitude de actualizaci\xF3n.",
  "review.staleRefreshCount": "Desactualizada (+{count}) \u2022 Actualizar",
  "review.staleRefresh": "Desactualizada \u2022 Actualizar",
  "review.viewModeTitle": "Alternar entre as vistas de carr\xEDs e de grafo",
  "review.viewSwimlane": "Carr\xEDs",
  "review.viewGraph": "Grafo",
  "review.densityTitle": "Cambiar o espazado do diagrama",
  "review.densityCompact": "Compacto",
  "review.densityWide": "Amplo",
  "review.tabCanvas": "Lenzo",
  "review.tabWalkthrough": "Percorrido",
  "review.tabDiff": "Diferenzas ({count})",
  "review.tabDecisions": "Decisi\xF3ns ({count})",
  "review.autonomousCount": "Decisi\xF3ns aut\xF3nomas do axente: {count}",
  "review.drawerToggleTitleHide": "Ampliar o diagrama a todo o ancho",
  "review.drawerToggleTitleShow": "Amosar o panel lateral",
  "review.hideDrawer": "Agochar o panel",
  "review.showDrawer": "Amosar o panel",
  "list.openProjectHint": "Abre o espazo de traballo dun proxecto para consultar as revisi\xF3ns de Whiteboard.",
  "list.emptyTitle": "Este proxecto a\xEDnda non ten revisi\xF3ns",
  "list.emptyHint": "P\xEDdelle ao axente que represente os cambios da rama nunha revisi\xF3n visual de Whiteboard.",
  "list.explainChanges": "Explicar os cambios en Whiteboard",
  "list.explainPrefix": "Explicar",
  "list.diagrams_one": "{count} diagrama",
  "list.diagrams_many": "{count} diagramas",
  "list.decisions_one": "{count} decisi\xF3n",
  "list.decisions_many": "{count} decisi\xF3ns",
  "list.explainPlaceholder": "Explicar un fluxo de datos\u2026",
  "list.explainButton": "Explicar",
  "tags.viewByProject": "Por proxecto",
  "tags.viewByTags": "Por etiquetas",
  "tags.viewToggleTitle": "Alternar entre a vista por proxecto e a vista por etiquetas",
  "tags.groupBy": "Agrupar por",
  "tags.groupAuto": "Autom\xE1tico",
  "tags.groupHint": 'Autom\xE1tico elixe "task" cando existe, se non o tipo con m\xE1is revisi\xF3ns etiquetadas. As revisi\xF3ns sen etiqueta do tipo seleccionado aparecen en Sen asignar.',
  "tags.currentOnly": "S\xF3 {tag} actual",
  "tags.currentTitle": "Mostrar s\xF3 as revisi\xF3ns etiquetadas coa etiqueta predeterminada do directorio actual",
  "tags.currentBadge": "\u25CF Actual",
  "tags.unassigned": "Sen asignar {kind} ({count})",
  "tags.unassignedNote": "Revisi\xF3ns sen etiqueta {kind}",
  "tags.unassignedAll": "Sen asignar ({count})",
  "tags.unassignedAllNote": "A\xEDnda non hai etiquetas. Engade etiquetas con \uFF0B nunha tarxeta e as revisi\xF3ns agruparanse por etiqueta automaticamente.",
  "tags.groupStats": "{count} revisi\xF3ns \xB7 en {projects} proxectos",
  "tags.groupStatsCount": "{count} revisi\xF3ns",
  "tags.filtering": "Filtrando:",
  "tags.clearFilter": "Quitar filtro",
  "tags.clearAll": "Quitar filtros e busca",
  "tags.emptyTitle": "Non hai revisi\xF3ns coincidentes",
  "tags.emptySub": "Ningunha revisi\xF3n coincide co filtro de etiquetas actual, a busca ou o filtro de s\xF3 actual. Proba a quitalos.",
  "tags.emptyNoTags": "A\xEDnda non hai revisi\xF3ns etiquetadas",
  "tags.emptyNoTagsHint": "Crea unha revisi\xF3n con etiquetas ou engade etiquetas desde a vista Por etiquetas despois de creala.",
  "tags.loadFailed": "Non se puideron cargar as revisi\xF3ns: {error}",
  "tags.searchPlaceholder": "Buscar t\xEDtulos\u2026",
  "tags.addPlaceholder": "kind:value, preme Enter para engadir",
  "tags.addButton": "Engadir",
  "tags.addHint": "Tipo en min\xFAsculas + dous puntos + valor, p. ex. pr:12, repo:demo",
  "tags.invalidFormat": "Formato non v\xE1lido: agard\xE1base kind:value.",
  "tags.duplicate": "A etiqueta xa existe.",
  "tags.limit": "Unha revisi\xF3n pode ter como m\xE1ximo {max} etiquetas.",
  "tags.saved": "Gardado",
  "tags.saveFailed": "Non se puideron gardar as etiquetas: {error}",
  "tags.removeTitle": "Quitar etiqueta {tag}",
  "tags.noTagsOnReview": "Sen etiquetas",
  "tags.reviewsPane": "Revisi\xF3ns",
  "tags.collapseList": "Contraer lista",
  "tags.expandList": "Expandir lista",
  "tags.collapseGroup": "Contraer grupo",
  "tags.expandGroup": "Expandir grupo",
  "tags.loading": "Cargando revisi\xF3ns\u2026",
  "tags.projectPill": "Proxecto:",
  "explain.placeholder": "Que fluxo de datos debe debuxar o axente? (p. ex., \xABfluxo de traspaso dun centro de custos\xBB)",
  "explain.draftPrompt": "Preparar solicitude",
  "explain.cancel": "Cancelar",
  "explain.explainFlow": "Explicar o fluxo",
  "explain.quickDraftTitle": "Xerar un borrador da revisi\xF3n a partir de git diff con Small Model de OpenChamber (limitaci\xF3n co\xF1ecida: s\xF3 le git diff e non recolle as decisi\xF3ns do chat)",
  "explain.drafting": "Preparando o borrador\u2026",
  "explain.quickDraft": "Borrador r\xE1pido",
  "explain.reviewInChat": "Revisar no chat",
  "explain.muteTitle": "Desactivar o resaltado do lembrete para este commit",
  "explain.mute": "Silenciar",
  "canvas.noDiagrams": "Esta revisi\xF3n a\xEDnda non ten diagramas.",
  "canvas.noDiagramsTitle": "A\xEDnda non hai diagramas de Whiteboard",
  "canvas.noDiagramsTitleFor": "A\xEDnda non hai diagramas de Whiteboard para {project}",
  "canvas.emptyHint": "P\xEDdelle ao axente de OpenCode que explique como funciona un fluxo de datos en calquera rama ou que revise os cambios da rama con diagramas vinculados ao c\xF3digo.",
  "canvas.openWorkspaceHint": "Abre o espazo de traballo dun proxecto en OpenChamber para consultar as revisi\xF3ns de Whiteboard.",
  "canvas.explainPlaceholder": "Explicar o fluxo de datos de\u2026 (p. ex., \xABdi\xE1logo de traspaso\xBB)",
  "canvas.explainDataFlow": "Explicar o fluxo de datos",
  "canvas.quickDraftTitle": "Xerar un borrador da revisi\xF3n directamente con Small Model de OpenChamber (limitaci\xF3n co\xF1ecida: s\xF3 le git diff e non recolle as decisi\xF3ns do chat)",
  "canvas.draftingReview": "Preparando a revisi\xF3n\u2026",
  "canvas.quickDraftSmallModel": "Borrador r\xE1pido (Small Model)",
  "canvas.reviewBranchDiffChat": "Revisar os cambios da rama (chat)",
  "canvas.resizeTitle": "Arrastra para axustar o tama\xF1o do lenzo e do panel lateral",
  "canvas.layoutFailed": "Non se puideron distribu\xEDr os elementos do diagrama: {message}",
  "canvas.prev": "Anterior",
  "canvas.next": "Seguinte",
  "canvas.start": "Comezar",
  "canvas.reset": "Restablecer",
  "canvas.walkthroughSteps": "Percorrido ({count} pasos)",
  "canvas.stepProgress": "Paso {index}/{total}",
  "canvas.stepProgressLabel": "Paso {index}/{total}: {label}",
  "canvas.stepLabel": "Paso {n}",
  "canvas.askAgent": "Preguntar ao axente",
  "canvas.askAgentTitle": "Preguntar ao axente de OpenCode por este nodo",
  "canvas.sequenceNoParticipants": "Este diagrama de secuencia a\xEDnda non ten participantes.",
  "canvas.sequenceNoMessages": "A\xEDnda non se rexistraron mensaxes de secuencia neste diagrama.",
  "nodeKind.service": "Servizo",
  "nodeKind.component": "Compo\xF1ente",
  "nodeKind.database": "Base de datos",
  "nodeKind.actor": "Actor",
  "nodeKind.function": "Funci\xF3n",
  "nodeKind.entity": "Entidade",
  "changeStatus.added": "engadido",
  "changeStatus.modified": "modificado",
  "changeStatus.deleted": "eliminado",
  "changeStatus.unchanged": "sen cambios",
  "severity.security": "SEGURIDADE",
  "severity.breaking": "CAMBIO INCOMPATIBLE",
  "severity.warning": "AVISO",
  "severity.info": "NOTA",
  "category.logic": "l\xF3xica",
  "category.test": "proba",
  "category.docs": "documentaci\xF3n",
  "category.config": "configuraci\xF3n",
  "category.generated": "xerado",
  "importance.high": "alta",
  "importance.medium": "media",
  "importance.low": "baixa",
  "autonomy.agent-autonomous": "aut\xF3noma do axente",
  "autonomy.user-directed": "dirixida polo usuario",
  "diff.verifiedCount": "Ficheiros de l\xF3xica verificados: {verified}/{total}",
  "diff.foldedNonLogic": "Ficheiros sen l\xF3xica pregados: {count}",
  "diff.unexplainedCount": "{count} sen explicar",
  "diff.verifyLogic": "Verificar a l\xF3xica",
  "diff.reset": "Restablecer",
  "diff.lensesLabel": "PERSPECTIVAS",
  "diff.lensAll": "Todas ({count})",
  "diff.filterAll": "Todos",
  "diff.filterLogic": "S\xF3 l\xF3xica",
  "diff.filterUnexplained": "Sen explicar",
  "diff.filterTests": "Probas",
  "diff.filterDocs": "Documentaci\xF3n",
  "diff.filterOther": "Outros",
  "diff.searchPlaceholder": "Filtrar por ficheiro ou s\xEDmbolo (/)",
  "diff.loading": "Cargando git diff\u2026",
  "diff.emptyNoChanges": "Non se atoparon cambios nos ficheiros ao comparar estas ramas.",
  "diff.emptyNoMatch": "Ning\xFAn ficheiro con cambios coincide co filtro seleccionado.",
  "diff.verifiedTitleOn": "Marcado como verificado (preme para desmarcalo)",
  "diff.verifiedTitleOff": "Marcar o ficheiro como verificado",
  "diff.highlightTitle": "Resaltar os nodos e as arestas do diagrama que fan referencia a este ficheiro",
  "diff.canvas": "Lenzo",
  "diff.unexplainedTitle": "Ning\xFAn diagrama, decisi\xF3n ou resumo en pseudoc\xF3digo cont\xE9n unha ligaz\xF3n a este ficheiro de l\xF3xica modificado",
  "diff.unexplainedBadge": "sen explicar",
  "diff.overrides_one": "{count} resumo",
  "diff.overrides_many": "{count} resumos",
  "diff.notReferenced": "Ning\xFAn nodo, aresta ou decisi\xF3n fai referencia a este ficheiro.",
  "diff.symbolTitle": "{kind} {symbol} (li\xF1as {start}-{end}, {source})",
  "diff.pseudocodeSummary": "RESUMO EN PSEUDOC\xD3DIGO",
  "diff.resummarizeTitle": "Volver xerar o resumo en pseudoc\xF3digo con Small Model de OpenChamber",
  "diff.summarizing": "Resumindo\u2026",
  "diff.resummarize": "Volver resumir",
  "diff.hideRawDiff": "Agochar as diferenzas en bruto",
  "diff.showRawDiff": "Amosar as diferenzas en bruto",
  "diff.noPseudocode": "A\xEDnda non hai un resumo en pseudoc\xF3digo.",
  "diff.summarizeTitle": "Resumir as funci\xF3ns e os bloques modificados con Small Model de OpenChamber",
  "diff.summarizeSmallModel": "Resumir (Small Model)",
  "diff.binaryOrEmpty": "Diferenza binaria ou baleira ({status})",
  "decisions.all": "Todas",
  "decisions.agentAutonomous": "Aut\xF3nomas do axente",
  "decisions.userDirected": "Dirixidas polo usuario",
  "decisions.emptyHint": "A\xEDnda non se rexistraron decisi\xF3ns nesta revisi\xF3n. Limitaci\xF3n co\xF1ecida: o borrador r\xE1pido (Small Model) s\xF3 le git diff e non pode rexistrar decisi\xF3ns. Usa \xABRevisar no chat\xBB na sesi\xF3n de programaci\xF3n ou activa Settings \u2192 Decisions: Live Loop para que o axente rexistre con whiteboard_add_decision que decisi\xF3ns tomou por si mesmo e cales dirixiu o usuario.",
  "decisions.emptyFilter": "Ningunha decisi\xF3n coincide con este filtro.",
  "decisions.alternatives": "Alternativas consideradas:",
  "decisions.askAgent": "Preguntar ao axente por isto",
  "flow.overview": "VISTA XERAL",
  "flow.steps": "PASOS DO FLUXO ({count})",
  "flow.anchoredComponents": "COMPO\xD1ENTES VINCULADOS AO C\xD3DIGO ({count})",
  "snippet.anchoredCode": "C\xF3digo vinculado",
  "snippet.viewInDiff": "Ver nas diferenzas",
  "snippet.close": "Pechar",
  "snippet.loading": "Cargando o fragmento do ficheiro\u2026",
  "callouts.title": "Anotaci\xF3ns e riscos ({n})",
  "md.title": "# Revisi\xF3n de Whiteboard: {summary}",
  "md.scope": "- **\xC1mbito:** {scope}{shaNote}",
  "md.reviewId": "- **ID da revisi\xF3n:** `{id}`",
  "md.updated": "- **Actualizaci\xF3n:** {updatedAt}",
  "md.parentReview": "- **Revisi\xF3n superior da pila:** `{parentId}`",
  "md.calloutsHeading": "## Anotaci\xF3ns e riscos",
  "md.diagramsHeading": "## Diagramas",
  "md.decisionsHeading": "## Decisi\xF3ns",
  "md.changedFilesHeading": "## Ficheiros con cambios",
  "md.otherChangedFilesHeading": "### Outros ficheiros con cambios",
  "md.tableHeader": "| Ficheiro | Categor\xEDa | Diferenzas |",
  "md.rationale": "Xustificaci\xF3n: {text}",
  "md.alternatives": "Alternativas consideradas: {text}",
  "md.explainFlow": "Explicar o fluxo",
  "md.step": "paso",
  "wb.untitled": "Revisi\xF3n de Whiteboard",
  "wb.explainFlow": "Explicar o fluxo",
  "wb.updated": "Actualizaci\xF3n: {time} UTC",
  "wb.toggleTheme": "Cambiar de tema",
  "wb.filesSummary": "{files} ficheiros ({logic} de l\xF3xica, +{add}/-{del})",
  "wb.calloutsCount": "Anotaci\xF3ns: {count}",
  "wb.decisionsCount": "Decisi\xF3ns: {count}",
  "wb.sessionReviewed": "Ficheiros de l\xF3xica revisados na sesi\xF3n: {verified}/{total}",
  "wb.unexplainedFilter": "Sen explicar ({count})",
  "wb.diagramTab": "{title} ({type})",
  "wb.zoomOut": "Reducir -",
  "wb.fit": "Axustar ({percent}%)",
  "wb.zoomIn": "Ampliar +",
  "wb.selectedAnchor": "\xC1ncora seleccionada: {anchor}",
  "wb.clear": "Limpar",
  "wb.calloutsTitle": "Anotaci\xF3ns e riscos ({count})",
  "wb.severity.security": "SEGURIDADE",
  "wb.severity.breaking": "CAMBIO INCOMPATIBLE",
  "wb.severity.warning": "AVISO",
  "wb.severity.info": "INFORMACI\xD3N",
  "wb.decisionsTitle": "Rexistro de decisi\xF3ns ({count})",
  "wb.decisionsAll": "Todas ({count})",
  "wb.autonomyAgentTab": "Aut\xF3nomas do axente",
  "wb.autonomyUserTab": "Dirixidas polo usuario",
  "wb.autonomy.agent-autonomous": "aut\xF3noma do axente",
  "wb.autonomy.user-directed": "dirixida polo usuario",
  "wb.alternatives": "Alternativas consideradas:",
  "wb.changedFilesTitle": "Ficheiros con cambios ({count})",
  "wb.searchPlaceholder": "Filtrar por ficheiro ou s\xEDmbolo (/)",
  "wb.lenses": "Perspectivas:",
  "wb.all": "Todas",
  "wb.filesAll": "Todos ({count})",
  "wb.filterLogic": "S\xF3 l\xF3xica",
  "wb.filterTests": "Probas",
  "wb.filterDocs": "Documentaci\xF3n",
  "wb.noMatch": "Ning\xFAn ficheiro coincide co filtro actual.",
  "wb.markReviewed": "Marcar como revisado nesta sesi\xF3n",
  "wb.unexplainedBadge": "sen explicar",
  "wb.showSummary": "Amosar o resumo",
  "wb.showRawDiff": "Amosar as diferenzas en bruto",
  "wb.importance.high": "ALTA",
  "wb.importance.medium": "MEDIA",
  "wb.importance.low": "BAIXA",
  "wb.nodeKind.service": "SERVIZO",
  "wb.nodeKind.component": "COMPO\xD1ENTE",
  "wb.nodeKind.database": "BASE DE DATOS",
  "wb.nodeKind.actor": "ACTOR",
  "wb.nodeKind.function": "FUNCI\xD3N",
  "wb.nodeKind.entity": "ENTIDADE",
  "wb.changeStatus.added": "ENGADIDO",
  "wb.changeStatus.modified": "MODIFICADO",
  "wb.changeStatus.deleted": "ELIMINADO",
  "wb.changeStatus.unchanged": "SEN CAMBIOS",
  "serviceClient.noService": "O servizo local de Whiteboard a\xEDnda non est\xE1 autorizado. Act\xEDvao en Settings \u2192 Extensions.",
  "serviceClient.disabled": "A extensi\xF3n Whiteboard est\xE1 desactivada en Settings \u2192 Extensions.",
  "serviceClient.invalidJson": "O servizo devolveu JSON non v\xE1lido ({status}).",
  "serviceClient.httpStatus": "O servizo devolveu HTTP {status}",
  "serviceError.BODY_TOO_LARGE": "O corpo da solicitude \xE9 demasiado grande.",
  "serviceError.DIR_REQUIRED": 'Falta o par\xE1metro de consulta obrigatorio "dir".',
  "serviceError.PROJECT_DIR_NOT_FOUND": "Non se atopou o directorio do proxecto: {projectDir}",
  "serviceError.INVALID_INTEGER_PARAM": 'Par\xE1metro enteiro non v\xE1lido: "{value}".',
  "serviceError.BODY_INVALID_JSON": "O corpo da solicitude debe ser JSON v\xE1lido.",
  "serviceError.BODY_NOT_OBJECT": "O corpo da solicitude debe ser un obxecto JSON.",
  "serviceError.OVERRIDES_NOT_ARRAY": '"overrides" debe ser unha matriz.',
  "serviceError.UNAUTHORIZED": "Acceso non autorizado",
  "serviceError.INVALID_SESSION_EVENT": "Os datos do evento de sesi\xF3n non son v\xE1lidos.",
  "serviceError.INVALID_DECISION_TRACKING": 'decisionTracking debe ser "on-demand" ou "live-loop".',
  "serviceError.INVALID_BASE_REF": 'Valor de baseRef non v\xE1lido: "{ref}".',
  "serviceError.INVALID_HEAD_REF": 'Valor de headRef non v\xE1lido: "{ref}".',
  "serviceError.SUMMARY_REQUIRED": 'O campo "summary" da revisi\xF3n \xE9 obrigatorio.',
  "serviceError.INVALID_REVIEW_ID": 'Valor de reviewId non v\xE1lido: "{reviewId}".',
  "serviceError.REVIEW_NOT_FOUND": 'Non se atopou a revisi\xF3n "{reviewId}".',
  "serviceError.NO_VALID_OVERRIDES": "Non se proporcionaron substituci\xF3ns v\xE1lidas para os bloques de cambios.",
  "serviceError.INVALID_EXPORT_FORMAT": 'format debe ser "html" ou "markdown".',
  "serviceError.NOT_FOUND": "Non se atopou o recurso",
  "serviceError.INTERNAL_ERROR": "Erro interno do servidor",
  "serviceError.INVALID_FILE_PATH": "A ruta relativa do ficheiro non \xE9 v\xE1lida.",
  "serviceError.PATH_ESCAPES_PROJECT": "A ruta sae do directorio do proxecto.",
  "serviceError.SYMLINK_ESCAPES_PROJECT": "O destino da ligaz\xF3n simb\xF3lica est\xE1 f\xF3ra do directorio do proxecto.",
  "serviceError.FILE_NOT_FOUND": "Non se atopou o ficheiro: {path}",
  "serviceError.NOT_REGULAR_FILE": "O destino non \xE9 un ficheiro normal: {path}",
  "serviceError.INVALID_TAGS": "Etiquetas non v\xE1lidas."
};

// src/shared/i18n.ts
var LOCALES = [
  "en",
  "zh-CN",
  "zh-TW",
  "de",
  "fr",
  "nl",
  "uk",
  "es",
  "pt-BR",
  "ko",
  "pl",
  "ja",
  "tr",
  "ar",
  "he",
  "it",
  "gl"
];
var RTL_LOCALES = /* @__PURE__ */ new Set(["ar", "he"]);
function localeDirection(locale) {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}
function localeHtmlLang(locale) {
  return locale;
}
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
  "tags.groupStatsCount": "{count} reviews",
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
var TABLES = {
  en: EN,
  "zh-CN": ZH_CN,
  "zh-TW": ZH_TW,
  de: DE,
  fr: FR,
  nl: NL,
  uk: UK,
  es: ES,
  "pt-BR": PT_BR,
  ko: KO,
  pl: PL,
  ja: JA,
  tr: TR,
  ar: AR,
  he: HE,
  it: IT,
  gl: GL
};
var LOCALE_BY_LOWER = new Map(
  LOCALES.map((locale) => [locale.toLowerCase(), locale])
);
function matchLocale(raw) {
  if (typeof raw !== "string") return null;
  const tag = raw.trim().replace(/_/g, "-").toLowerCase();
  if (tag === "") return null;
  const exact = LOCALE_BY_LOWER.get(tag);
  if (exact) return exact;
  const base = tag.split("-")[0];
  if (base === "zh") return isSimplifiedChinese(tag) ? "zh-CN" : "zh-TW";
  if (base === "iw") return "he";
  if (base === "pt") return "pt-BR";
  return LOCALE_BY_LOWER.get(base) ?? null;
}
function translate(locale, key, vars) {
  const table = TABLES[locale] ?? EN;
  const template = table[key] ?? EN[key] ?? key;
  if (!vars) return template;
  return template.replace(
    /\{(\w+)\}/g,
    (match, name2) => Object.prototype.hasOwnProperty.call(vars, name2) ? String(vars[name2]) : match
  );
}
function normalizeLocale(raw) {
  return matchLocale(raw) ?? "en";
}
function isSimplifiedChinese(tag) {
  const parts2 = tag.toLowerCase().trim().replace(/_/g, "-").split("-");
  if (parts2[0] !== "zh") return false;
  const rest = parts2.slice(1);
  if (rest.includes("hant")) return false;
  if (rest.includes("hans")) return true;
  return !rest.some((p) => p === "tw" || p === "hk" || p === "mo");
}
function viewerMessages(locale) {
  const table = TABLES[locale] ?? EN;
  const out2 = {};
  for (const [key, value] of Object.entries(table)) {
    if (key.startsWith("wb.")) out2[key] = value;
  }
  return out2;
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
  const out2 = [
    translate(locale, "md.title", { summary: review.summary }),
    "",
    translate(locale, "md.scope", { scope, shaNote }),
    translate(locale, "md.reviewId", { id: review.id }),
    translate(locale, "md.updated", { updatedAt: review.updatedAt })
  ];
  if (review.parentReviewId) {
    out2.push(translate(locale, "md.parentReview", { parentId: review.parentReviewId }));
  }
  const callouts = review.callouts ?? [];
  if (callouts.length > 0) {
    out2.push("", translate(locale, "md.calloutsHeading"), "");
    for (const c of callouts) {
      const anchorStr = c.anchor ? ` (${formatAnchor(c.anchor)})` : "";
      const sev = translate(locale, `wb.severity.${c.severity}`);
      out2.push(`- **[${sev.toUpperCase()}] ${c.title}**${anchorStr}: ${c.body}`);
    }
  }
  if (review.diagrams.length > 0) {
    out2.push("", translate(locale, "md.diagramsHeading"));
    for (const diag of review.diagrams) {
      out2.push("", `### ${diag.title} (\`${diag.type}\`)`, "", renderDiagramToMermaid(diag, locale));
    }
  }
  if (review.decisions.length > 0) {
    out2.push("", translate(locale, "md.decisionsHeading"), "");
    for (const dec of review.decisions) {
      const badge = translate(locale, `wb.autonomy.${dec.autonomy}`);
      const anchorList = dec.anchors.length > 0 ? ` \u2014 ${dec.anchors.map((a) => formatAnchor(a)).join(", ")}` : "";
      out2.push(`- **${dec.title}** (\`${badge}\`)${anchorList}`);
      out2.push(`  - ${translate(locale, "md.rationale", { text: dec.rationale })}`);
      if (dec.alternativesConsidered && dec.alternativesConsidered.length > 0) {
        out2.push(
          `  - ${translate(locale, "md.alternatives", {
            text: dec.alternativesConsidered.join("; ")
          })}`
        );
      }
    }
  }
  if (files && files.length > 0) {
    out2.push("", translate(locale, "md.changedFilesHeading"), "");
    const lenses = review.lenses ?? [];
    if (lenses.length > 0) {
      const assigned = /* @__PURE__ */ new Set();
      for (const lens of lenses) {
        const matched = files.filter(
          (f) => lens.filePaths.some((pat) => matchesLensPath(f.filePath, pat))
        );
        if (matched.length === 0) continue;
        out2.push(`### ${lens.title}`, "");
        if (lens.description) out2.push(lens.description, "");
        out2.push(translate(locale, "md.tableHeader"), "| :--- | :--- | :--- |");
        for (const f of matched) {
          assigned.add(f.filePath);
          out2.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
        out2.push("");
      }
      const ungrouped = files.filter((f) => !assigned.has(f.filePath));
      if (ungrouped.length > 0) {
        out2.push(
          translate(locale, "md.otherChangedFilesHeading"),
          "",
          translate(locale, "md.tableHeader"),
          "| :--- | :--- | :--- |"
        );
        for (const f of ungrouped) {
          out2.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
      }
    } else {
      out2.push(translate(locale, "md.tableHeader"), "| :--- | :--- | :--- |");
      for (const f of files) {
        out2.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
      }
    }
  }
  return `${out2.join("\n").trim()}
`;
}

// src/shared/exportHtml.ts
function basenameOf(rawPath) {
  if (!rawPath) return "";
  const cleaned = rawPath.replace(/[\\/]+$/, "");
  if (!cleaned) return "";
  const parts2 = cleaned.split(/[\\/]/).filter(Boolean);
  return parts2[parts2.length - 1] ?? "";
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
.wb-card.security { border-inline-start: 3px solid var(--danger); }
.wb-card.breaking { border-inline-start: 3px solid var(--warn); }
.wb-card.warning { border-inline-start: 3px solid var(--warn); }
.wb-card.info { border-inline-start: 3px solid var(--info); }
.wb-file { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--bg); scroll-margin-top: 16px; }
.wb-file.highlight { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
.wb-file-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: var(--surface); flex-wrap: wrap; }
.wb-file-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.wb-file-path { font-family: var(--mono); font-size: 12px; font-weight: 600; cursor: pointer; word-break: break-all; background: none; border: 0; color: var(--fg); padding: 0; text-align: start; }
.wb-file-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border); }
.wb-override { border: 1px solid var(--border); border-inline-start: 3px solid var(--accent); background: var(--elev); border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.wb-pre { margin: 0; padding: 8px 10px; border-radius: 6px; background: var(--elev); border: 1px solid var(--border); font: 12px/1.45 var(--mono); overflow-x: auto; white-space: pre; }
.wb-diff-line { display: block; padding: 0 4px; }
.wb-diff-line.add { background: var(--success-bg); color: var(--success); }
.wb-diff-line.del { background: var(--danger-bg); color: var(--danger); }
.wb-diff-line.hunk { color: var(--info); font-weight: 600; }
.wb-search { padding: 5px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-size: 12px; min-width: 210px; }
.wb-svg { display: block; transform-origin: 0 0; }
/* Code, diffs, paths, pills and the diagram canvas stay left-to-right in RTL locales. */
.wb-file-path, .wb-diff-line, .wb-pill, .wb-canvas-box, .wb-svg, pre, code { direction: ltr; unicode-bidi: plaintext; }
.wb-canvas-box, .wb-svg { unicode-bidi: normal; }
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
    `<html lang="${localeHtmlLang(locale)}" dir="${localeDirection(locale)}">`,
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

// src/shared/nudge.ts
var LIVE_LOOP_DECISION_INSTRUCTION = [
  "Whiteboard Live Decision Tracking is enabled for this workspace.",
  'When you make a non-trivial autonomous implementation choice not explicitly directed by the user (architecture, dependency/library choice, API/schema contract, error-handling fallback, or concurrency/security invariant), record it mid-task via `whiteboard_add_decision` with `autonomy: "agent-autonomous"`, concise `rationale`, `alternativesConsidered`, and grounded `anchors`.',
  "Reuse an existing branch review from `whiteboard_list_reviews` if one exists for the current branch; otherwise create one with `whiteboard_create_review` first. Skip trivial formatting or naming edits."
].join("\n");

// src/shared/storage.ts
import crypto from "node:crypto";
import fs3 from "node:fs";
import os from "node:os";
import path2 from "node:path";

// src/service/git.ts
import { execFile } from "node:child_process";
import fs2 from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var GIT_REF_PATTERN = /^[a-zA-Z0-9._/\-~^]+$/;
var MAX_SNIPPET_LINES = 400;
var DEFAULT_SNIPPET_WINDOW = 40;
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
    const realRoot = fs2.realpathSync(root);
    const realTarget = fs2.realpathSync(resolved);
    const realPrefix = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
    if (!realTarget.startsWith(realPrefix)) {
      throw new PathTraversalError("Symlink target escapes project directory.", "SYMLINK_ESCAPES_PROJECT");
    }
  } catch (err2) {
    if (err2?.code !== "ENOENT") {
      throw err2;
    }
  }
  return resolved;
}
async function execGit(projectDir, args2) {
  const { stdout } = await execFileAsync("git", args2, {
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
  let i2 = 0;
  while (i2 < tokens.length) {
    const code = tokens[i2++];
    if (!code) continue;
    if (code.startsWith("R") || code.startsWith("C")) {
      const _oldPath = tokens[i2++];
      const newPath = tokens[i2++];
      if (newPath) statuses.set(newPath, mapGitStatus(code));
    } else {
      const filePath = tokens[i2++];
      if (filePath) statuses.set(filePath, mapGitStatus(code));
    }
  }
  return statuses;
}
function parseNumstatZ(output) {
  const results = [];
  const tokens = output.split("\0");
  let i2 = 0;
  while (i2 < tokens.length) {
    const record = tokens[i2++];
    if (!record) continue;
    const [addRaw, delRaw, pathRest] = record.split("	");
    const additions = addRaw === "-" ? 0 : Number.parseInt(addRaw ?? "0", 10) || 0;
    const deletions = delRaw === "-" ? 0 : Number.parseInt(delRaw ?? "0", 10) || 0;
    if (pathRest === "") {
      const _oldPath = tokens[i2++];
      const newPath = tokens[i2++];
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
async function tryResolveCommitSha(projectDir, ref) {
  if (!isValidGitRef(ref)) return void 0;
  try {
    const sha = (await execGit(projectDir, ["rev-parse", "--verify", `${ref}^{commit}`])).trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : void 0;
  } catch {
    return void 0;
  }
}
async function resolveDefaultDiffRefs(projectDir, requestedBase, requestedHead) {
  const trimmedHead = requestedHead?.trim();
  if (trimmedHead && !isValidGitRef(trimmedHead)) {
    throw new BadRequestError(`Invalid headRef "${trimmedHead}".`, "INVALID_HEAD_REF", { ref: trimmedHead });
  }
  const headRef = trimmedHead || "HEAD";
  const trimmedBase = requestedBase?.trim();
  if (trimmedBase && !isValidGitRef(trimmedBase)) {
    throw new BadRequestError(`Invalid baseRef "${trimmedBase}".`, "INVALID_BASE_REF", { ref: trimmedBase });
  }
  const headSha = await tryResolveCommitSha(projectDir, headRef);
  if (trimmedBase) {
    return { baseRef: trimmedBase, headRef, ...headSha ? { headSha } : {} };
  }
  const candidates = [];
  try {
    const originSym = (await execGit(projectDir, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"])).trim();
    if (originSym && isValidGitRef(originSym)) {
      if (originSym.startsWith("origin/")) {
        candidates.push(originSym.slice("origin/".length));
      }
      candidates.push(originSym);
    }
  } catch {
  }
  candidates.push("main", "master", "develop");
  let baseRef;
  let baseSha;
  for (const candidate of candidates) {
    const resolved = await tryResolveCommitSha(projectDir, candidate);
    if (resolved) {
      baseRef = candidate;
      baseSha = resolved;
      break;
    }
  }
  if (!baseRef || headSha && baseSha === headSha && headRef === "HEAD") {
    const parentSha = await tryResolveCommitSha(projectDir, "HEAD~1");
    if (parentSha) {
      baseRef = "HEAD~1";
    }
  }
  return {
    baseRef: baseRef ?? "main",
    headRef,
    ...headSha ? { headSha } : {}
  };
}
async function getDiffStatSummary(projectDir, requestedBase, requestedHead) {
  const { baseRef, headRef, headSha } = await resolveDefaultDiffRefs(
    projectDir,
    requestedBase,
    requestedHead
  );
  const baseSha = await tryResolveCommitSha(projectDir, baseRef);
  if (!headSha || !baseSha || baseSha === headSha) {
    return { baseRef, headRef, ...headSha ? { headSha } : {}, entries: [] };
  }
  const range = `${baseRef}...${headRef}`;
  const [nameStatusOut, numstatOut] = await Promise.all([
    execGit(projectDir, ["diff", "--name-status", "-z", range]),
    execGit(projectDir, ["diff", "--numstat", "-z", range])
  ]);
  const statuses = parseNameStatusZ(nameStatusOut);
  const stats = parseNumstatZ(numstatOut);
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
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
async function getReviewFreshness(projectDir, headRef, recordedHeadSha) {
  if (!recordedHeadSha || !/^[0-9a-f]{7,40}$/i.test(recordedHeadSha) || !isValidGitRef(headRef)) {
    return void 0;
  }
  let currentHeadSha;
  try {
    currentHeadSha = (await execGit(projectDir, ["rev-parse", "--verify", `${headRef}^{commit}`])).trim();
  } catch {
    return void 0;
  }
  if (!/^[0-9a-f]{7,40}$/i.test(currentHeadSha)) {
    return void 0;
  }
  if (currentHeadSha.toLowerCase() === recordedHeadSha.toLowerCase()) {
    return {
      recordedHeadSha,
      currentHeadSha,
      isStale: false,
      commitsBehind: 0
    };
  }
  let commitsBehind = 1;
  try {
    const countRaw = (await execGit(projectDir, ["rev-list", "--count", `${recordedHeadSha}..${currentHeadSha}`])).trim();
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
    commitsBehind
  };
}
function readSafeProjectFile(projectDir, relPath) {
  const safePath = resolveSafeProjectPath(projectDir, relPath);
  let fd;
  try {
    fd = fs2.openSync(safePath, "r");
  } catch (err2) {
    const code = err2?.code;
    if (code === "ENOENT") {
      throw new NotFoundError(`File not found: ${relPath}`, "FILE_NOT_FOUND", { path: relPath });
    }
    if (code === "EISDIR") {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, "NOT_REGULAR_FILE", { path: relPath });
    }
    throw err2;
  }
  try {
    const stat = fs2.fstatSync(fd);
    if (!stat.isFile()) {
      throw new BadRequestError(`Target is not a regular file: ${relPath}`, "NOT_REGULAR_FILE", { path: relPath });
    }
    return fs2.readFileSync(fd, "utf8");
  } finally {
    fs2.closeSync(fd);
  }
}
function readFileSnippet(projectDir, relPath, requestedStart, requestedEnd) {
  const content = readSafeProjectFile(projectDir, relPath);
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
  const out2 = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of raw) {
    if (out2.length >= max) break;
    const normalized = normalizeTag(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out2.push(normalized);
  }
  return out2;
}
function parseExplicitTags(input) {
  if (input === void 0 || input === null) return { ok: true, tags: [] };
  if (!Array.isArray(input)) return { ok: false, reason: "invalid" };
  const out2 = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of input) {
    if (typeof item !== "string") return { ok: false, reason: "invalid" };
    const normalized = normalizeTag(item);
    if (!normalized) return { ok: false, reason: "invalid" };
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out2.push(normalized);
  }
  if (out2.length > MAX_TAGS_PER_REVIEW) return { ok: false, reason: "limit" };
  return { ok: true, tags: out2 };
}
function buildAutoTags(projectDir, options) {
  const tags = [];
  const parts2 = projectDir.replace(/\\/g, "/").split("/").filter(Boolean);
  const base = parts2.length > 0 ? parts2[parts2.length - 1] : projectDir;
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
  const out2 = [];
  const seen = /* @__PURE__ */ new Set();
  for (const tag of tags) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    out2.push(tag);
  }
  return out2;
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
function applyTagEdits(current, edits) {
  const removeSet = new Set(normalizeTags(edits.remove, Number.MAX_SAFE_INTEGER));
  const next = normalizeTags(current, Number.MAX_SAFE_INTEGER).filter((tag) => !removeSet.has(tag));
  const seen = new Set(next);
  for (const tag of normalizeTags(edits.add, Number.MAX_SAFE_INTEGER)) {
    if (seen.has(tag)) continue;
    seen.add(tag);
    next.push(tag);
  }
  if (next.length > MAX_TAGS_PER_REVIEW) return { ok: false, reason: "limit" };
  return { ok: true, tags: next };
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
  fs3.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs3.writeFileSync(tempPath, `${JSON.stringify(review, null, 2)}
`, "utf8");
  fs3.renameSync(tempPath, targetPath);
}
function writeExportArtifact(projectDir, reviewId, ext, content) {
  const targetPath = getExportFilePath(projectDir, reviewId, ext);
  fs3.mkdirSync(path2.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs3.writeFileSync(tempPath, content, "utf8");
  fs3.renameSync(tempPath, targetPath);
  return targetPath;
}
function readReview(projectDir, reviewId) {
  const targetPath = getReviewFilePath(projectDir, reviewId);
  try {
    const raw = fs3.readFileSync(targetPath, "utf8");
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
    entries = fs3.readdirSync(dir);
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT") {
      return [];
    }
    throw error;
  }
  const tagFilter = options?.tag;
  const summaries = [];
  for (const name2 of entries) {
    if (!name2.endsWith(".json")) continue;
    const reviewId = name2.slice(0, -5);
    if (!isValidReviewId(reviewId)) continue;
    const fullPath = path2.join(dir, name2);
    try {
      const raw = fs3.readFileSync(fullPath, "utf8");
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
    subdirs = fs3.readdirSync(storeRoot, { withFileTypes: true });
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
      files = fs3.readdirSync(projectStoreDir);
    } catch {
      continue;
    }
    for (const fileName of files) {
      if (!fileName.endsWith(".json")) continue;
      const reviewId = fileName.slice(0, -5);
      if (!isValidReviewId(reviewId)) continue;
      try {
        const raw = fs3.readFileSync(path2.join(projectStoreDir, fileName), "utf8");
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
function listProjects() {
  const storeRoot = getStoreRoot();
  let subdirs;
  try {
    subdirs = fs3.readdirSync(storeRoot, { withFileTypes: true });
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT") return [];
    throw error;
  }
  const byProject = /* @__PURE__ */ new Map();
  for (const dirent of subdirs) {
    if (!dirent.isDirectory()) continue;
    const projectStoreDir = path2.join(storeRoot, dirent.name);
    let files;
    try {
      files = fs3.readdirSync(projectStoreDir);
    } catch {
      continue;
    }
    for (const fileName of files) {
      if (!fileName.endsWith(".json")) continue;
      const reviewId = fileName.slice(0, -5);
      if (!isValidReviewId(reviewId)) continue;
      try {
        const raw = fs3.readFileSync(path2.join(projectStoreDir, fileName), "utf8");
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.id !== "string" || typeof parsed.projectDir !== "string") {
          continue;
        }
        const projectDir = path2.resolve(parsed.projectDir);
        const updatedAt = typeof parsed.updatedAt === "string" ? parsed.updatedAt : parsed.createdAt ?? "";
        const existing = byProject.get(projectDir);
        if (!existing) {
          byProject.set(projectDir, { reviewCount: 1, latestUpdatedAt: updatedAt });
        } else {
          existing.reviewCount += 1;
          if (Date.parse(updatedAt) > Date.parse(existing.latestUpdatedAt)) {
            existing.latestUpdatedAt = updatedAt;
          }
        }
      } catch {
      }
    }
  }
  const baseCounts = /* @__PURE__ */ new Map();
  for (const projectDir of byProject.keys()) {
    const base = path2.basename(projectDir) || projectDir;
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }
  const projects = [];
  for (const [projectDir, info2] of byProject.entries()) {
    const base = path2.basename(projectDir) || projectDir;
    const parent = path2.basename(path2.dirname(projectDir));
    const disambiguated = (baseCounts.get(base) ?? 0) > 1 && parent ? `${parent}/${base}` : base;
    projects.push({
      projectDir,
      name: disambiguated,
      reviewCount: info2.reviewCount,
      latestUpdatedAt: info2.latestUpdatedAt
    });
  }
  projects.sort((a, b) => Date.parse(b.latestUpdatedAt) - Date.parse(a.latestUpdatedAt));
  return projects;
}
function readDefaultTags(projectDir) {
  try {
    const safePath = resolveSafeProjectPath(projectDir, DEFAULT_TAGS_FILE);
    const stat = fs3.statSync(safePath);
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
function updateReviewTags(projectDir, reviewId, edits) {
  const review = readReview(projectDir, reviewId);
  if (!review) return null;
  const result = applyTagEdits(normalizeTags(review.tags ?? []), edits);
  if (!result.ok) return { ok: false, reason: result.reason };
  if (result.tags.length === 0) {
    delete review.tags;
  } else {
    review.tags = result.tags;
  }
  review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  writeReview(review);
  return { ok: true, review };
}

// src/service/ast.ts
import fs4 from "node:fs";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/web-tree-sitter/tree-sitter.js
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var SIZE_OF_SHORT = 2;
var SIZE_OF_INT = 4;
var SIZE_OF_CURSOR = 4 * SIZE_OF_INT;
var SIZE_OF_NODE = 5 * SIZE_OF_INT;
var SIZE_OF_POINT = 2 * SIZE_OF_INT;
var SIZE_OF_RANGE = 2 * SIZE_OF_INT + 2 * SIZE_OF_POINT;
var ZERO_POINT = { row: 0, column: 0 };
var INTERNAL = /* @__PURE__ */ Symbol("INTERNAL");
function assertInternal(x) {
  if (x !== INTERNAL) throw new Error("Illegal constructor");
}
__name(assertInternal, "assertInternal");
function isPoint(point) {
  return !!point && typeof point.row === "number" && typeof point.column === "number";
}
__name(isPoint, "isPoint");
function setModule(module2) {
  C = module2;
}
__name(setModule, "setModule");
var C;
var LookaheadIterator = class {
  static {
    __name(this, "LookaheadIterator");
  }
  /** @internal */
  [0] = 0;
  // Internal handle for WASM
  /** @internal */
  language;
  /** @internal */
  constructor(internal, address, language) {
    assertInternal(internal);
    this[0] = address;
    this.language = language;
  }
  /** Get the current symbol of the lookahead iterator. */
  get currentTypeId() {
    return C._ts_lookahead_iterator_current_symbol(this[0]);
  }
  /** Get the current symbol name of the lookahead iterator. */
  get currentType() {
    return this.language.types[this.currentTypeId] || "ERROR";
  }
  /** Delete the lookahead iterator, freeing its resources. */
  delete() {
    C._ts_lookahead_iterator_delete(this[0]);
    this[0] = 0;
  }
  /**
   * Reset the lookahead iterator.
   *
   * This returns `true` if the language was set successfully and `false`
   * otherwise.
   */
  reset(language, stateId) {
    if (C._ts_lookahead_iterator_reset(this[0], language[0], stateId)) {
      this.language = language;
      return true;
    }
    return false;
  }
  /**
   * Reset the lookahead iterator to another state.
   *
   * This returns `true` if the iterator was reset to the given state and
   * `false` otherwise.
   */
  resetState(stateId) {
    return Boolean(C._ts_lookahead_iterator_reset_state(this[0], stateId));
  }
  /**
   * Returns an iterator that iterates over the symbols of the lookahead iterator.
   *
   * The iterator will yield the current symbol name as a string for each step
   * until there are no more symbols to iterate over.
   */
  [Symbol.iterator]() {
    return {
      next: /* @__PURE__ */ __name(() => {
        if (C._ts_lookahead_iterator_next(this[0])) {
          return { done: false, value: this.currentType };
        }
        return { done: true, value: "" };
      }, "next")
    };
  }
};
function getText(tree, startIndex, endIndex, startPosition) {
  const length = endIndex - startIndex;
  let result = tree.textCallback(startIndex, startPosition);
  if (result) {
    startIndex += result.length;
    while (startIndex < endIndex) {
      const string = tree.textCallback(startIndex, startPosition);
      if (string && string.length > 0) {
        startIndex += string.length;
        result += string;
      } else {
        break;
      }
    }
    if (startIndex > endIndex) {
      result = result.slice(0, length);
    }
  }
  return result ?? "";
}
__name(getText, "getText");
var Tree = class _Tree {
  static {
    __name(this, "Tree");
  }
  /** @internal */
  [0] = 0;
  // Internal handle for WASM
  /** @internal */
  textCallback;
  /** The language that was used to parse the syntax tree. */
  language;
  /** @internal */
  constructor(internal, address, language, textCallback) {
    assertInternal(internal);
    this[0] = address;
    this.language = language;
    this.textCallback = textCallback;
  }
  /** Create a shallow copy of the syntax tree. This is very fast. */
  copy() {
    const address = C._ts_tree_copy(this[0]);
    return new _Tree(INTERNAL, address, this.language, this.textCallback);
  }
  /** Delete the syntax tree, freeing its resources. */
  delete() {
    C._ts_tree_delete(this[0]);
    this[0] = 0;
  }
  /** Get the root node of the syntax tree. */
  get rootNode() {
    C._ts_tree_root_node_wasm(this[0]);
    return unmarshalNode(this);
  }
  /**
   * Get the root node of the syntax tree, but with its position shifted
   * forward by the given offset.
   */
  rootNodeWithOffset(offsetBytes, offsetExtent) {
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    C.setValue(address, offsetBytes, "i32");
    marshalPoint(address + SIZE_OF_INT, offsetExtent);
    C._ts_tree_root_node_with_offset_wasm(this[0]);
    return unmarshalNode(this);
  }
  /**
   * Edit the syntax tree to keep it in sync with source code that has been
   * edited.
   *
   * You must describe the edit both in terms of byte offsets and in terms of
   * row/column coordinates.
   */
  edit(edit) {
    marshalEdit(edit);
    C._ts_tree_edit_wasm(this[0]);
  }
  /** Create a new {@link TreeCursor} starting from the root of the tree. */
  walk() {
    return this.rootNode.walk();
  }
  /**
   * Compare this old edited syntax tree to a new syntax tree representing
   * the same document, returning a sequence of ranges whose syntactic
   * structure has changed.
   *
   * For this to work correctly, this syntax tree must have been edited such
   * that its ranges match up to the new tree. Generally, you'll want to
   * call this method right after calling one of the [`Parser::parse`]
   * functions. Call it on the old tree that was passed to parse, and
   * pass the new tree that was returned from `parse`.
   */
  getChangedRanges(other) {
    if (!(other instanceof _Tree)) {
      throw new TypeError("Argument must be a Tree");
    }
    C._ts_tree_get_changed_ranges_wasm(this[0], other[0]);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = unmarshalRange(address);
        address += SIZE_OF_RANGE;
      }
      C._free(buffer);
    }
    return result;
  }
  /** Get the included ranges that were used to parse the syntax tree. */
  getIncludedRanges() {
    C._ts_tree_included_ranges_wasm(this[0]);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = unmarshalRange(address);
        address += SIZE_OF_RANGE;
      }
      C._free(buffer);
    }
    return result;
  }
};
var TreeCursor = class _TreeCursor {
  static {
    __name(this, "TreeCursor");
  }
  /** @internal */
  // @ts-expect-error: never read
  [0] = 0;
  // Internal handle for Wasm
  /** @internal */
  // @ts-expect-error: never read
  [1] = 0;
  // Internal handle for Wasm
  /** @internal */
  // @ts-expect-error: never read
  [2] = 0;
  // Internal handle for Wasm
  /** @internal */
  // @ts-expect-error: never read
  [3] = 0;
  // Internal handle for Wasm
  /** @internal */
  tree;
  /** @internal */
  constructor(internal, tree) {
    assertInternal(internal);
    this.tree = tree;
    unmarshalTreeCursor(this);
  }
  /** Creates a deep copy of the tree cursor. This allocates new memory. */
  copy() {
    const copy = new _TreeCursor(INTERNAL, this.tree);
    C._ts_tree_cursor_copy_wasm(this.tree[0]);
    unmarshalTreeCursor(copy);
    return copy;
  }
  /** Delete the tree cursor, freeing its resources. */
  delete() {
    marshalTreeCursor(this);
    C._ts_tree_cursor_delete_wasm(this.tree[0]);
    this[0] = this[1] = this[2] = 0;
  }
  /** Get the tree cursor's current {@link Node}. */
  get currentNode() {
    marshalTreeCursor(this);
    C._ts_tree_cursor_current_node_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /**
   * Get the numerical field id of this tree cursor's current node.
   *
   * See also {@link TreeCursor#currentFieldName}.
   */
  get currentFieldId() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_field_id_wasm(this.tree[0]);
  }
  /** Get the field name of this tree cursor's current node. */
  get currentFieldName() {
    return this.tree.language.fields[this.currentFieldId];
  }
  /**
   * Get the depth of the cursor's current node relative to the original
   * node that the cursor was constructed with.
   */
  get currentDepth() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_depth_wasm(this.tree[0]);
  }
  /**
   * Get the index of the cursor's current node out of all of the
   * descendants of the original node that the cursor was constructed with.
   */
  get currentDescendantIndex() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_descendant_index_wasm(this.tree[0]);
  }
  /** Get the type of the cursor's current node. */
  get nodeType() {
    return this.tree.language.types[this.nodeTypeId] || "ERROR";
  }
  /** Get the type id of the cursor's current node. */
  get nodeTypeId() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_node_type_id_wasm(this.tree[0]);
  }
  /** Get the state id of the cursor's current node. */
  get nodeStateId() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_node_state_id_wasm(this.tree[0]);
  }
  /** Get the id of the cursor's current node. */
  get nodeId() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_node_id_wasm(this.tree[0]);
  }
  /**
   * Check if the cursor's current node is *named*.
   *
   * Named nodes correspond to named rules in the grammar, whereas
   * *anonymous* nodes correspond to string literals in the grammar.
   */
  get nodeIsNamed() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_node_is_named_wasm(this.tree[0]) === 1;
  }
  /**
   * Check if the cursor's current node is *missing*.
   *
   * Missing nodes are inserted by the parser in order to recover from
   * certain kinds of syntax errors.
   */
  get nodeIsMissing() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_current_node_is_missing_wasm(this.tree[0]) === 1;
  }
  /** Get the string content of the cursor's current node. */
  get nodeText() {
    marshalTreeCursor(this);
    const startIndex = C._ts_tree_cursor_start_index_wasm(this.tree[0]);
    const endIndex = C._ts_tree_cursor_end_index_wasm(this.tree[0]);
    C._ts_tree_cursor_start_position_wasm(this.tree[0]);
    const startPosition = unmarshalPoint(TRANSFER_BUFFER);
    return getText(this.tree, startIndex, endIndex, startPosition);
  }
  /** Get the start position of the cursor's current node. */
  get startPosition() {
    marshalTreeCursor(this);
    C._ts_tree_cursor_start_position_wasm(this.tree[0]);
    return unmarshalPoint(TRANSFER_BUFFER);
  }
  /** Get the end position of the cursor's current node. */
  get endPosition() {
    marshalTreeCursor(this);
    C._ts_tree_cursor_end_position_wasm(this.tree[0]);
    return unmarshalPoint(TRANSFER_BUFFER);
  }
  /** Get the start index of the cursor's current node. */
  get startIndex() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_start_index_wasm(this.tree[0]);
  }
  /** Get the end index of the cursor's current node. */
  get endIndex() {
    marshalTreeCursor(this);
    return C._ts_tree_cursor_end_index_wasm(this.tree[0]);
  }
  /**
   * Move this cursor to the first child of its current node.
   *
   * This returns `true` if the cursor successfully moved, and returns
   * `false` if there were no children.
   */
  gotoFirstChild() {
    marshalTreeCursor(this);
    const result = C._ts_tree_cursor_goto_first_child_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move this cursor to the last child of its current node.
   *
   * This returns `true` if the cursor successfully moved, and returns
   * `false` if there were no children.
   *
   * Note that this function may be slower than
   * {@link TreeCursor#gotoFirstChild} because it needs to
   * iterate through all the children to compute the child's position.
   */
  gotoLastChild() {
    marshalTreeCursor(this);
    const result = C._ts_tree_cursor_goto_last_child_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move this cursor to the parent of its current node.
   *
   * This returns `true` if the cursor successfully moved, and returns
   * `false` if there was no parent node (the cursor was already on the
   * root node).
   *
   * Note that the node the cursor was constructed with is considered the root
   * of the cursor, and the cursor cannot walk outside this node.
   */
  gotoParent() {
    marshalTreeCursor(this);
    const result = C._ts_tree_cursor_goto_parent_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move this cursor to the next sibling of its current node.
   *
   * This returns `true` if the cursor successfully moved, and returns
   * `false` if there was no next sibling node.
   *
   * Note that the node the cursor was constructed with is considered the root
   * of the cursor, and the cursor cannot walk outside this node.
   */
  gotoNextSibling() {
    marshalTreeCursor(this);
    const result = C._ts_tree_cursor_goto_next_sibling_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move this cursor to the previous sibling of its current node.
   *
   * This returns `true` if the cursor successfully moved, and returns
   * `false` if there was no previous sibling node.
   *
   * Note that this function may be slower than
   * {@link TreeCursor#gotoNextSibling} due to how node
   * positions are stored. In the worst case, this will need to iterate
   * through all the children up to the previous sibling node to recalculate
   * its position. Also note that the node the cursor was constructed with is
   * considered the root of the cursor, and the cursor cannot walk outside this node.
   */
  gotoPreviousSibling() {
    marshalTreeCursor(this);
    const result = C._ts_tree_cursor_goto_previous_sibling_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move the cursor to the node that is the nth descendant of
   * the original node that the cursor was constructed with, where
   * zero represents the original node itself.
   */
  gotoDescendant(goalDescendantIndex) {
    marshalTreeCursor(this);
    C._ts_tree_cursor_goto_descendant_wasm(this.tree[0], goalDescendantIndex);
    unmarshalTreeCursor(this);
  }
  /**
   * Move this cursor to the first child of its current node that contains or
   * starts after the given byte offset.
   *
   * This returns `true` if the cursor successfully moved to a child node, and returns
   * `false` if no such child was found.
   */
  gotoFirstChildForIndex(goalIndex) {
    marshalTreeCursor(this);
    C.setValue(TRANSFER_BUFFER + SIZE_OF_CURSOR, goalIndex, "i32");
    const result = C._ts_tree_cursor_goto_first_child_for_index_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Move this cursor to the first child of its current node that contains or
   * starts after the given byte offset.
   *
   * This returns the index of the child node if one was found, and returns
   * `null` if no such child was found.
   */
  gotoFirstChildForPosition(goalPosition) {
    marshalTreeCursor(this);
    marshalPoint(TRANSFER_BUFFER + SIZE_OF_CURSOR, goalPosition);
    const result = C._ts_tree_cursor_goto_first_child_for_position_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
    return result === 1;
  }
  /**
   * Re-initialize this tree cursor to start at the original node that the
   * cursor was constructed with.
   */
  reset(node) {
    marshalNode(node);
    marshalTreeCursor(this, TRANSFER_BUFFER + SIZE_OF_NODE);
    C._ts_tree_cursor_reset_wasm(this.tree[0]);
    unmarshalTreeCursor(this);
  }
  /**
   * Re-initialize a tree cursor to the same position as another cursor.
   *
   * Unlike {@link TreeCursor#reset}, this will not lose parent
   * information and allows reusing already created cursors.
   */
  resetTo(cursor) {
    marshalTreeCursor(this, TRANSFER_BUFFER);
    marshalTreeCursor(cursor, TRANSFER_BUFFER + SIZE_OF_CURSOR);
    C._ts_tree_cursor_reset_to_wasm(this.tree[0], cursor.tree[0]);
    unmarshalTreeCursor(this);
  }
};
var Node = class {
  static {
    __name(this, "Node");
  }
  /** @internal */
  // @ts-expect-error: never read
  [0] = 0;
  // Internal handle for Wasm
  /** @internal */
  _children;
  /** @internal */
  _namedChildren;
  /** @internal */
  constructor(internal, {
    id,
    tree,
    startIndex,
    startPosition,
    other
  }) {
    assertInternal(internal);
    this[0] = other;
    this.id = id;
    this.tree = tree;
    this.startIndex = startIndex;
    this.startPosition = startPosition;
  }
  /**
   * The numeric id for this node that is unique.
   *
   * Within a given syntax tree, no two nodes have the same id. However:
   *
   * * If a new tree is created based on an older tree, and a node from the old tree is reused in
   *   the process, then that node will have the same id in both trees.
   *
   * * A node not marked as having changes does not guarantee it was reused.
   *
   * * If a node is marked as having changed in the old tree, it will not be reused.
   */
  id;
  /** The byte index where this node starts. */
  startIndex;
  /** The position where this node starts. */
  startPosition;
  /** The tree that this node belongs to. */
  tree;
  /** Get this node's type as a numerical id. */
  get typeId() {
    marshalNode(this);
    return C._ts_node_symbol_wasm(this.tree[0]);
  }
  /**
   * Get the node's type as a numerical id as it appears in the grammar,
   * ignoring aliases.
   */
  get grammarId() {
    marshalNode(this);
    return C._ts_node_grammar_symbol_wasm(this.tree[0]);
  }
  /** Get this node's type as a string. */
  get type() {
    return this.tree.language.types[this.typeId] || "ERROR";
  }
  /**
   * Get this node's symbol name as it appears in the grammar, ignoring
   * aliases as a string.
   */
  get grammarType() {
    return this.tree.language.types[this.grammarId] || "ERROR";
  }
  /**
   * Check if this node is *named*.
   *
   * Named nodes correspond to named rules in the grammar, whereas
   * *anonymous* nodes correspond to string literals in the grammar.
   */
  get isNamed() {
    marshalNode(this);
    return C._ts_node_is_named_wasm(this.tree[0]) === 1;
  }
  /**
   * Check if this node is *extra*.
   *
   * Extra nodes represent things like comments, which are not required
   * by the grammar, but can appear anywhere.
   */
  get isExtra() {
    marshalNode(this);
    return C._ts_node_is_extra_wasm(this.tree[0]) === 1;
  }
  /**
   * Check if this node represents a syntax error.
   *
   * Syntax errors represent parts of the code that could not be incorporated
   * into a valid syntax tree.
   */
  get isError() {
    marshalNode(this);
    return C._ts_node_is_error_wasm(this.tree[0]) === 1;
  }
  /**
   * Check if this node is *missing*.
   *
   * Missing nodes are inserted by the parser in order to recover from
   * certain kinds of syntax errors.
   */
  get isMissing() {
    marshalNode(this);
    return C._ts_node_is_missing_wasm(this.tree[0]) === 1;
  }
  /** Check if this node has been edited. */
  get hasChanges() {
    marshalNode(this);
    return C._ts_node_has_changes_wasm(this.tree[0]) === 1;
  }
  /**
   * Check if this node represents a syntax error or contains any syntax
   * errors anywhere within it.
   */
  get hasError() {
    marshalNode(this);
    return C._ts_node_has_error_wasm(this.tree[0]) === 1;
  }
  /** Get the byte index where this node ends. */
  get endIndex() {
    marshalNode(this);
    return C._ts_node_end_index_wasm(this.tree[0]);
  }
  /** Get the position where this node ends. */
  get endPosition() {
    marshalNode(this);
    C._ts_node_end_point_wasm(this.tree[0]);
    return unmarshalPoint(TRANSFER_BUFFER);
  }
  /** Get the string content of this node. */
  get text() {
    return getText(this.tree, this.startIndex, this.endIndex, this.startPosition);
  }
  /** Get this node's parse state. */
  get parseState() {
    marshalNode(this);
    return C._ts_node_parse_state_wasm(this.tree[0]);
  }
  /** Get the parse state after this node. */
  get nextParseState() {
    marshalNode(this);
    return C._ts_node_next_parse_state_wasm(this.tree[0]);
  }
  /** Check if this node is equal to another node. */
  equals(other) {
    return this.tree === other.tree && this.id === other.id;
  }
  /**
   * Get the node's child at the given index, where zero represents the first child.
   *
   * This method is fairly fast, but its cost is technically log(n), so if
   * you might be iterating over a long list of children, you should use
   * {@link Node#children} instead.
   */
  child(index) {
    marshalNode(this);
    C._ts_node_child_wasm(this.tree[0], index);
    return unmarshalNode(this.tree);
  }
  /**
   * Get this node's *named* child at the given index.
   *
   * See also {@link Node#isNamed}.
   * This method is fairly fast, but its cost is technically log(n), so if
   * you might be iterating over a long list of children, you should use
   * {@link Node#namedChildren} instead.
   */
  namedChild(index) {
    marshalNode(this);
    C._ts_node_named_child_wasm(this.tree[0], index);
    return unmarshalNode(this.tree);
  }
  /**
   * Get this node's child with the given numerical field id.
   *
   * See also {@link Node#childForFieldName}. You can
   * convert a field name to an id using {@link Language#fieldIdForName}.
   */
  childForFieldId(fieldId) {
    marshalNode(this);
    C._ts_node_child_by_field_id_wasm(this.tree[0], fieldId);
    return unmarshalNode(this.tree);
  }
  /**
   * Get the first child with the given field name.
   *
   * If multiple children may have the same field name, access them using
   * {@link Node#childrenForFieldName}.
   */
  childForFieldName(fieldName) {
    const fieldId = this.tree.language.fields.indexOf(fieldName);
    if (fieldId !== -1) return this.childForFieldId(fieldId);
    return null;
  }
  /** Get the field name of this node's child at the given index. */
  fieldNameForChild(index) {
    marshalNode(this);
    const address = C._ts_node_field_name_for_child_wasm(this.tree[0], index);
    if (!address) return null;
    return C.AsciiToString(address);
  }
  /** Get the field name of this node's named child at the given index. */
  fieldNameForNamedChild(index) {
    marshalNode(this);
    const address = C._ts_node_field_name_for_named_child_wasm(this.tree[0], index);
    if (!address) return null;
    return C.AsciiToString(address);
  }
  /**
   * Get an array of this node's children with a given field name.
   *
   * See also {@link Node#children}.
   */
  childrenForFieldName(fieldName) {
    const fieldId = this.tree.language.fields.indexOf(fieldName);
    if (fieldId !== -1 && fieldId !== 0) return this.childrenForFieldId(fieldId);
    return [];
  }
  /**
    * Get an array of this node's children with a given field id.
    *
    * See also {@link Node#childrenForFieldName}.
    */
  childrenForFieldId(fieldId) {
    marshalNode(this);
    C._ts_node_children_by_field_id_wasm(this.tree[0], fieldId);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = unmarshalNode(this.tree, address);
        address += SIZE_OF_NODE;
      }
      C._free(buffer);
    }
    return result;
  }
  /** Get the node's first child that contains or starts after the given byte offset. */
  firstChildForIndex(index) {
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    C.setValue(address, index, "i32");
    C._ts_node_first_child_for_byte_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the node's first named child that contains or starts after the given byte offset. */
  firstNamedChildForIndex(index) {
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    C.setValue(address, index, "i32");
    C._ts_node_first_named_child_for_byte_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get this node's number of children. */
  get childCount() {
    marshalNode(this);
    return C._ts_node_child_count_wasm(this.tree[0]);
  }
  /**
   * Get this node's number of *named* children.
   *
   * See also {@link Node#isNamed}.
   */
  get namedChildCount() {
    marshalNode(this);
    return C._ts_node_named_child_count_wasm(this.tree[0]);
  }
  /** Get this node's first child. */
  get firstChild() {
    return this.child(0);
  }
  /**
   * Get this node's first named child.
   *
   * See also {@link Node#isNamed}.
   */
  get firstNamedChild() {
    return this.namedChild(0);
  }
  /** Get this node's last child. */
  get lastChild() {
    return this.child(this.childCount - 1);
  }
  /**
   * Get this node's last named child.
   *
   * See also {@link Node#isNamed}.
   */
  get lastNamedChild() {
    return this.namedChild(this.namedChildCount - 1);
  }
  /**
   * Iterate over this node's children.
   *
   * If you're walking the tree recursively, you may want to use the
   * {@link TreeCursor} APIs directly instead.
   */
  get children() {
    if (!this._children) {
      marshalNode(this);
      C._ts_node_children_wasm(this.tree[0]);
      const count = C.getValue(TRANSFER_BUFFER, "i32");
      const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
      this._children = new Array(count);
      if (count > 0) {
        let address = buffer;
        for (let i2 = 0; i2 < count; i2++) {
          this._children[i2] = unmarshalNode(this.tree, address);
          address += SIZE_OF_NODE;
        }
        C._free(buffer);
      }
    }
    return this._children;
  }
  /**
   * Iterate over this node's named children.
   *
   * See also {@link Node#children}.
   */
  get namedChildren() {
    if (!this._namedChildren) {
      marshalNode(this);
      C._ts_node_named_children_wasm(this.tree[0]);
      const count = C.getValue(TRANSFER_BUFFER, "i32");
      const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
      this._namedChildren = new Array(count);
      if (count > 0) {
        let address = buffer;
        for (let i2 = 0; i2 < count; i2++) {
          this._namedChildren[i2] = unmarshalNode(this.tree, address);
          address += SIZE_OF_NODE;
        }
        C._free(buffer);
      }
    }
    return this._namedChildren;
  }
  /**
   * Get the descendants of this node that are the given type, or in the given types array.
   *
   * The types array should contain node type strings, which can be retrieved from {@link Language#types}.
   *
   * Additionally, a `startPosition` and `endPosition` can be passed in to restrict the search to a byte range.
   */
  descendantsOfType(types, startPosition = ZERO_POINT, endPosition = ZERO_POINT) {
    if (!Array.isArray(types)) types = [types];
    const symbols = [];
    const typesBySymbol = this.tree.language.types;
    for (const node_type of types) {
      if (node_type == "ERROR") {
        symbols.push(65535);
      }
    }
    for (let i2 = 0, n = typesBySymbol.length; i2 < n; i2++) {
      if (types.includes(typesBySymbol[i2])) {
        symbols.push(i2);
      }
    }
    const symbolsAddress = C._malloc(SIZE_OF_INT * symbols.length);
    for (let i2 = 0, n = symbols.length; i2 < n; i2++) {
      C.setValue(symbolsAddress + i2 * SIZE_OF_INT, symbols[i2], "i32");
    }
    marshalNode(this);
    C._ts_node_descendants_of_type_wasm(
      this.tree[0],
      symbolsAddress,
      symbols.length,
      startPosition.row,
      startPosition.column,
      endPosition.row,
      endPosition.column
    );
    const descendantCount = C.getValue(TRANSFER_BUFFER, "i32");
    const descendantAddress = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(descendantCount);
    if (descendantCount > 0) {
      let address = descendantAddress;
      for (let i2 = 0; i2 < descendantCount; i2++) {
        result[i2] = unmarshalNode(this.tree, address);
        address += SIZE_OF_NODE;
      }
    }
    C._free(descendantAddress);
    C._free(symbolsAddress);
    return result;
  }
  /** Get this node's next sibling. */
  get nextSibling() {
    marshalNode(this);
    C._ts_node_next_sibling_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get this node's previous sibling. */
  get previousSibling() {
    marshalNode(this);
    C._ts_node_prev_sibling_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /**
   * Get this node's next *named* sibling.
   *
   * See also {@link Node#isNamed}.
   */
  get nextNamedSibling() {
    marshalNode(this);
    C._ts_node_next_named_sibling_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /**
   * Get this node's previous *named* sibling.
   *
   * See also {@link Node#isNamed}.
   */
  get previousNamedSibling() {
    marshalNode(this);
    C._ts_node_prev_named_sibling_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the node's number of descendants, including one for the node itself. */
  get descendantCount() {
    marshalNode(this);
    return C._ts_node_descendant_count_wasm(this.tree[0]);
  }
  /**
   * Get this node's immediate parent.
   * Prefer {@link Node#childWithDescendant} for iterating over this node's ancestors.
   */
  get parent() {
    marshalNode(this);
    C._ts_node_parent_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /**
   * Get the node that contains `descendant`.
   *
   * Note that this can return `descendant` itself.
   */
  childWithDescendant(descendant) {
    marshalNode(this);
    marshalNode(descendant, 1);
    C._ts_node_child_with_descendant_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the smallest node within this node that spans the given byte range. */
  descendantForIndex(start2, end = start2) {
    if (typeof start2 !== "number" || typeof end !== "number") {
      throw new Error("Arguments must be numbers");
    }
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    C.setValue(address, start2, "i32");
    C.setValue(address + SIZE_OF_INT, end, "i32");
    C._ts_node_descendant_for_index_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the smallest named node within this node that spans the given byte range. */
  namedDescendantForIndex(start2, end = start2) {
    if (typeof start2 !== "number" || typeof end !== "number") {
      throw new Error("Arguments must be numbers");
    }
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    C.setValue(address, start2, "i32");
    C.setValue(address + SIZE_OF_INT, end, "i32");
    C._ts_node_named_descendant_for_index_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the smallest node within this node that spans the given point range. */
  descendantForPosition(start2, end = start2) {
    if (!isPoint(start2) || !isPoint(end)) {
      throw new Error("Arguments must be {row, column} objects");
    }
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    marshalPoint(address, start2);
    marshalPoint(address + SIZE_OF_POINT, end);
    C._ts_node_descendant_for_position_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /** Get the smallest named node within this node that spans the given point range. */
  namedDescendantForPosition(start2, end = start2) {
    if (!isPoint(start2) || !isPoint(end)) {
      throw new Error("Arguments must be {row, column} objects");
    }
    marshalNode(this);
    const address = TRANSFER_BUFFER + SIZE_OF_NODE;
    marshalPoint(address, start2);
    marshalPoint(address + SIZE_OF_POINT, end);
    C._ts_node_named_descendant_for_position_wasm(this.tree[0]);
    return unmarshalNode(this.tree);
  }
  /**
   * Create a new {@link TreeCursor} starting from this node.
   *
   * Note that the given node is considered the root of the cursor,
   * and the cursor cannot walk outside this node.
   */
  walk() {
    marshalNode(this);
    C._ts_tree_cursor_new_wasm(this.tree[0]);
    return new TreeCursor(INTERNAL, this.tree);
  }
  /**
   * Edit this node to keep it in-sync with source code that has been edited.
   *
   * This function is only rarely needed. When you edit a syntax tree with
   * the {@link Tree#edit} method, all of the nodes that you retrieve from
   * the tree afterward will already reflect the edit. You only need to
   * use {@link Node#edit} when you have a specific {@link Node} instance that
   * you want to keep and continue to use after an edit.
   */
  edit(edit) {
    if (this.startIndex >= edit.oldEndIndex) {
      this.startIndex = edit.newEndIndex + (this.startIndex - edit.oldEndIndex);
      let subbedPointRow;
      let subbedPointColumn;
      if (this.startPosition.row > edit.oldEndPosition.row) {
        subbedPointRow = this.startPosition.row - edit.oldEndPosition.row;
        subbedPointColumn = this.startPosition.column;
      } else {
        subbedPointRow = 0;
        subbedPointColumn = this.startPosition.column;
        if (this.startPosition.column >= edit.oldEndPosition.column) {
          subbedPointColumn = this.startPosition.column - edit.oldEndPosition.column;
        }
      }
      if (subbedPointRow > 0) {
        this.startPosition.row += subbedPointRow;
        this.startPosition.column = subbedPointColumn;
      } else {
        this.startPosition.column += subbedPointColumn;
      }
    } else if (this.startIndex > edit.startIndex) {
      this.startIndex = edit.newEndIndex;
      this.startPosition.row = edit.newEndPosition.row;
      this.startPosition.column = edit.newEndPosition.column;
    }
  }
  /** Get the S-expression representation of this node. */
  toString() {
    marshalNode(this);
    const address = C._ts_node_to_string_wasm(this.tree[0]);
    const result = C.AsciiToString(address);
    C._free(address);
    return result;
  }
};
function unmarshalCaptures(query, tree, address, patternIndex, result) {
  for (let i2 = 0, n = result.length; i2 < n; i2++) {
    const captureIndex = C.getValue(address, "i32");
    address += SIZE_OF_INT;
    const node = unmarshalNode(tree, address);
    address += SIZE_OF_NODE;
    result[i2] = { patternIndex, name: query.captureNames[captureIndex], node };
  }
  return address;
}
__name(unmarshalCaptures, "unmarshalCaptures");
function marshalNode(node, index = 0) {
  let address = TRANSFER_BUFFER + index * SIZE_OF_NODE;
  C.setValue(address, node.id, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, node.startIndex, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, node.startPosition.row, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, node.startPosition.column, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, node[0], "i32");
}
__name(marshalNode, "marshalNode");
function unmarshalNode(tree, address = TRANSFER_BUFFER) {
  const id = C.getValue(address, "i32");
  address += SIZE_OF_INT;
  if (id === 0) return null;
  const index = C.getValue(address, "i32");
  address += SIZE_OF_INT;
  const row = C.getValue(address, "i32");
  address += SIZE_OF_INT;
  const column = C.getValue(address, "i32");
  address += SIZE_OF_INT;
  const other = C.getValue(address, "i32");
  const result = new Node(INTERNAL, {
    id,
    tree,
    startIndex: index,
    startPosition: { row, column },
    other
  });
  return result;
}
__name(unmarshalNode, "unmarshalNode");
function marshalTreeCursor(cursor, address = TRANSFER_BUFFER) {
  C.setValue(address + 0 * SIZE_OF_INT, cursor[0], "i32");
  C.setValue(address + 1 * SIZE_OF_INT, cursor[1], "i32");
  C.setValue(address + 2 * SIZE_OF_INT, cursor[2], "i32");
  C.setValue(address + 3 * SIZE_OF_INT, cursor[3], "i32");
}
__name(marshalTreeCursor, "marshalTreeCursor");
function unmarshalTreeCursor(cursor) {
  cursor[0] = C.getValue(TRANSFER_BUFFER + 0 * SIZE_OF_INT, "i32");
  cursor[1] = C.getValue(TRANSFER_BUFFER + 1 * SIZE_OF_INT, "i32");
  cursor[2] = C.getValue(TRANSFER_BUFFER + 2 * SIZE_OF_INT, "i32");
  cursor[3] = C.getValue(TRANSFER_BUFFER + 3 * SIZE_OF_INT, "i32");
}
__name(unmarshalTreeCursor, "unmarshalTreeCursor");
function marshalPoint(address, point) {
  C.setValue(address, point.row, "i32");
  C.setValue(address + SIZE_OF_INT, point.column, "i32");
}
__name(marshalPoint, "marshalPoint");
function unmarshalPoint(address) {
  const result = {
    row: C.getValue(address, "i32") >>> 0,
    column: C.getValue(address + SIZE_OF_INT, "i32") >>> 0
  };
  return result;
}
__name(unmarshalPoint, "unmarshalPoint");
function marshalRange(address, range) {
  marshalPoint(address, range.startPosition);
  address += SIZE_OF_POINT;
  marshalPoint(address, range.endPosition);
  address += SIZE_OF_POINT;
  C.setValue(address, range.startIndex, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, range.endIndex, "i32");
  address += SIZE_OF_INT;
}
__name(marshalRange, "marshalRange");
function unmarshalRange(address) {
  const result = {};
  result.startPosition = unmarshalPoint(address);
  address += SIZE_OF_POINT;
  result.endPosition = unmarshalPoint(address);
  address += SIZE_OF_POINT;
  result.startIndex = C.getValue(address, "i32") >>> 0;
  address += SIZE_OF_INT;
  result.endIndex = C.getValue(address, "i32") >>> 0;
  return result;
}
__name(unmarshalRange, "unmarshalRange");
function marshalEdit(edit, address = TRANSFER_BUFFER) {
  marshalPoint(address, edit.startPosition);
  address += SIZE_OF_POINT;
  marshalPoint(address, edit.oldEndPosition);
  address += SIZE_OF_POINT;
  marshalPoint(address, edit.newEndPosition);
  address += SIZE_OF_POINT;
  C.setValue(address, edit.startIndex, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, edit.oldEndIndex, "i32");
  address += SIZE_OF_INT;
  C.setValue(address, edit.newEndIndex, "i32");
  address += SIZE_OF_INT;
}
__name(marshalEdit, "marshalEdit");
function unmarshalLanguageMetadata(address) {
  const major_version = C.getValue(address, "i32");
  const minor_version = C.getValue(address += SIZE_OF_INT, "i32");
  const patch_version = C.getValue(address += SIZE_OF_INT, "i32");
  return { major_version, minor_version, patch_version };
}
__name(unmarshalLanguageMetadata, "unmarshalLanguageMetadata");
var PREDICATE_STEP_TYPE_CAPTURE = 1;
var PREDICATE_STEP_TYPE_STRING = 2;
var QUERY_WORD_REGEX = /[\w-]+/g;
var CaptureQuantifier = {
  Zero: 0,
  ZeroOrOne: 1,
  ZeroOrMore: 2,
  One: 3,
  OneOrMore: 4
};
var isCaptureStep = /* @__PURE__ */ __name((step) => step.type === "capture", "isCaptureStep");
var isStringStep = /* @__PURE__ */ __name((step) => step.type === "string", "isStringStep");
var QueryErrorKind = {
  Syntax: 1,
  NodeName: 2,
  FieldName: 3,
  CaptureName: 4,
  PatternStructure: 5
};
var QueryError = class _QueryError extends Error {
  constructor(kind, info2, index, length) {
    super(_QueryError.formatMessage(kind, info2));
    this.kind = kind;
    this.info = info2;
    this.index = index;
    this.length = length;
    this.name = "QueryError";
  }
  static {
    __name(this, "QueryError");
  }
  /** Formats an error message based on the error kind and info */
  static formatMessage(kind, info2) {
    switch (kind) {
      case QueryErrorKind.NodeName:
        return `Bad node name '${info2.word}'`;
      case QueryErrorKind.FieldName:
        return `Bad field name '${info2.word}'`;
      case QueryErrorKind.CaptureName:
        return `Bad capture name @${info2.word}`;
      case QueryErrorKind.PatternStructure:
        return `Bad pattern structure at offset ${info2.suffix}`;
      case QueryErrorKind.Syntax:
        return `Bad syntax at offset ${info2.suffix}`;
    }
  }
};
function parseAnyPredicate(steps, index, operator, textPredicates) {
  if (steps.length !== 3) {
    throw new Error(
      `Wrong number of arguments to \`#${operator}\` predicate. Expected 2, got ${steps.length - 1}`
    );
  }
  if (!isCaptureStep(steps[1])) {
    throw new Error(
      `First argument of \`#${operator}\` predicate must be a capture. Got "${steps[1].value}"`
    );
  }
  const isPositive = operator === "eq?" || operator === "any-eq?";
  const matchAll = !operator.startsWith("any-");
  if (isCaptureStep(steps[2])) {
    const captureName1 = steps[1].name;
    const captureName2 = steps[2].name;
    textPredicates[index].push((captures) => {
      const nodes1 = [];
      const nodes2 = [];
      for (const c of captures) {
        if (c.name === captureName1) nodes1.push(c.node);
        if (c.name === captureName2) nodes2.push(c.node);
      }
      const compare = /* @__PURE__ */ __name((n1, n2, positive) => {
        return positive ? n1.text === n2.text : n1.text !== n2.text;
      }, "compare");
      return matchAll ? nodes1.every((n1) => nodes2.some((n2) => compare(n1, n2, isPositive))) : nodes1.some((n1) => nodes2.some((n2) => compare(n1, n2, isPositive)));
    });
  } else {
    const captureName = steps[1].name;
    const stringValue = steps[2].value;
    const matches = /* @__PURE__ */ __name((n) => n.text === stringValue, "matches");
    const doesNotMatch = /* @__PURE__ */ __name((n) => n.text !== stringValue, "doesNotMatch");
    textPredicates[index].push((captures) => {
      const nodes = [];
      for (const c of captures) {
        if (c.name === captureName) nodes.push(c.node);
      }
      const test = isPositive ? matches : doesNotMatch;
      return matchAll ? nodes.every(test) : nodes.some(test);
    });
  }
}
__name(parseAnyPredicate, "parseAnyPredicate");
function parseMatchPredicate(steps, index, operator, textPredicates) {
  if (steps.length !== 3) {
    throw new Error(
      `Wrong number of arguments to \`#${operator}\` predicate. Expected 2, got ${steps.length - 1}.`
    );
  }
  if (steps[1].type !== "capture") {
    throw new Error(
      `First argument of \`#${operator}\` predicate must be a capture. Got "${steps[1].value}".`
    );
  }
  if (steps[2].type !== "string") {
    throw new Error(
      `Second argument of \`#${operator}\` predicate must be a string. Got @${steps[2].name}.`
    );
  }
  const isPositive = operator === "match?" || operator === "any-match?";
  const matchAll = !operator.startsWith("any-");
  const captureName = steps[1].name;
  const regex = new RegExp(steps[2].value);
  textPredicates[index].push((captures) => {
    const nodes = [];
    for (const c of captures) {
      if (c.name === captureName) nodes.push(c.node.text);
    }
    const test = /* @__PURE__ */ __name((text, positive) => {
      return positive ? regex.test(text) : !regex.test(text);
    }, "test");
    if (nodes.length === 0) return !isPositive;
    return matchAll ? nodes.every((text) => test(text, isPositive)) : nodes.some((text) => test(text, isPositive));
  });
}
__name(parseMatchPredicate, "parseMatchPredicate");
function parseAnyOfPredicate(steps, index, operator, textPredicates) {
  if (steps.length < 2) {
    throw new Error(
      `Wrong number of arguments to \`#${operator}\` predicate. Expected at least 1. Got ${steps.length - 1}.`
    );
  }
  if (steps[1].type !== "capture") {
    throw new Error(
      `First argument of \`#${operator}\` predicate must be a capture. Got "${steps[1].value}".`
    );
  }
  const isPositive = operator === "any-of?";
  const captureName = steps[1].name;
  const stringSteps = steps.slice(2);
  if (!stringSteps.every(isStringStep)) {
    throw new Error(
      `Arguments to \`#${operator}\` predicate must be strings.".`
    );
  }
  const values = stringSteps.map((s) => s.value);
  textPredicates[index].push((captures) => {
    const nodes = [];
    for (const c of captures) {
      if (c.name === captureName) nodes.push(c.node.text);
    }
    if (nodes.length === 0) return !isPositive;
    return nodes.every((text) => values.includes(text)) === isPositive;
  });
}
__name(parseAnyOfPredicate, "parseAnyOfPredicate");
function parseIsPredicate(steps, index, operator, assertedProperties, refutedProperties) {
  if (steps.length < 2 || steps.length > 3) {
    throw new Error(
      `Wrong number of arguments to \`#${operator}\` predicate. Expected 1 or 2. Got ${steps.length - 1}.`
    );
  }
  if (!steps.every(isStringStep)) {
    throw new Error(
      `Arguments to \`#${operator}\` predicate must be strings.".`
    );
  }
  const properties = operator === "is?" ? assertedProperties : refutedProperties;
  if (!properties[index]) properties[index] = {};
  properties[index][steps[1].value] = steps[2]?.value ?? null;
}
__name(parseIsPredicate, "parseIsPredicate");
function parseSetDirective(steps, index, setProperties) {
  if (steps.length < 2 || steps.length > 3) {
    throw new Error(`Wrong number of arguments to \`#set!\` predicate. Expected 1 or 2. Got ${steps.length - 1}.`);
  }
  if (!steps.every(isStringStep)) {
    throw new Error(`Arguments to \`#set!\` predicate must be strings.".`);
  }
  if (!setProperties[index]) setProperties[index] = {};
  setProperties[index][steps[1].value] = steps[2]?.value ?? null;
}
__name(parseSetDirective, "parseSetDirective");
function parsePattern(index, stepType, stepValueId, captureNames, stringValues, steps, textPredicates, predicates, setProperties, assertedProperties, refutedProperties) {
  if (stepType === PREDICATE_STEP_TYPE_CAPTURE) {
    const name2 = captureNames[stepValueId];
    steps.push({ type: "capture", name: name2 });
  } else if (stepType === PREDICATE_STEP_TYPE_STRING) {
    steps.push({ type: "string", value: stringValues[stepValueId] });
  } else if (steps.length > 0) {
    if (steps[0].type !== "string") {
      throw new Error("Predicates must begin with a literal value");
    }
    const operator = steps[0].value;
    switch (operator) {
      case "any-not-eq?":
      case "not-eq?":
      case "any-eq?":
      case "eq?":
        parseAnyPredicate(steps, index, operator, textPredicates);
        break;
      case "any-not-match?":
      case "not-match?":
      case "any-match?":
      case "match?":
        parseMatchPredicate(steps, index, operator, textPredicates);
        break;
      case "not-any-of?":
      case "any-of?":
        parseAnyOfPredicate(steps, index, operator, textPredicates);
        break;
      case "is?":
      case "is-not?":
        parseIsPredicate(steps, index, operator, assertedProperties, refutedProperties);
        break;
      case "set!":
        parseSetDirective(steps, index, setProperties);
        break;
      default:
        predicates[index].push({ operator, operands: steps.slice(1) });
    }
    steps.length = 0;
  }
}
__name(parsePattern, "parsePattern");
var Query = class {
  static {
    __name(this, "Query");
  }
  /** @internal */
  [0] = 0;
  // Internal handle for WASM
  /** @internal */
  exceededMatchLimit;
  /** @internal */
  textPredicates;
  /** The names of the captures used in the query. */
  captureNames;
  /** The quantifiers of the captures used in the query. */
  captureQuantifiers;
  /**
   * The other user-defined predicates associated with the given index.
   *
   * This includes predicates with operators other than:
   * - `match?`
   * - `eq?` and `not-eq?`
   * - `any-of?` and `not-any-of?`
   * - `is?` and `is-not?`
   * - `set!`
   */
  predicates;
  /** The properties for predicates with the operator `set!`. */
  setProperties;
  /** The properties for predicates with the operator `is?`. */
  assertedProperties;
  /** The properties for predicates with the operator `is-not?`. */
  refutedProperties;
  /** The maximum number of in-progress matches for this cursor. */
  matchLimit;
  /**
   * Create a new query from a string containing one or more S-expression
   * patterns.
   *
   * The query is associated with a particular language, and can only be run
   * on syntax nodes parsed with that language. References to Queries can be
   * shared between multiple threads.
   *
   * @link {@see https://tree-sitter.github.io/tree-sitter/using-parsers/queries}
   */
  constructor(language, source) {
    const sourceLength = C.lengthBytesUTF8(source);
    const sourceAddress = C._malloc(sourceLength + 1);
    C.stringToUTF8(source, sourceAddress, sourceLength + 1);
    const address = C._ts_query_new(
      language[0],
      sourceAddress,
      sourceLength,
      TRANSFER_BUFFER,
      TRANSFER_BUFFER + SIZE_OF_INT
    );
    if (!address) {
      const errorId = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
      const errorByte = C.getValue(TRANSFER_BUFFER, "i32");
      const errorIndex = C.UTF8ToString(sourceAddress, errorByte).length;
      const suffix = source.slice(errorIndex, errorIndex + 100).split("\n")[0];
      const word = suffix.match(QUERY_WORD_REGEX)?.[0] ?? "";
      C._free(sourceAddress);
      switch (errorId) {
        case QueryErrorKind.Syntax:
          throw new QueryError(QueryErrorKind.Syntax, { suffix: `${errorIndex}: '${suffix}'...` }, errorIndex, 0);
        case QueryErrorKind.NodeName:
          throw new QueryError(errorId, { word }, errorIndex, word.length);
        case QueryErrorKind.FieldName:
          throw new QueryError(errorId, { word }, errorIndex, word.length);
        case QueryErrorKind.CaptureName:
          throw new QueryError(errorId, { word }, errorIndex, word.length);
        case QueryErrorKind.PatternStructure:
          throw new QueryError(errorId, { suffix: `${errorIndex}: '${suffix}'...` }, errorIndex, 0);
      }
    }
    const stringCount = C._ts_query_string_count(address);
    const captureCount = C._ts_query_capture_count(address);
    const patternCount = C._ts_query_pattern_count(address);
    const captureNames = new Array(captureCount);
    const captureQuantifiers = new Array(patternCount);
    const stringValues = new Array(stringCount);
    for (let i2 = 0; i2 < captureCount; i2++) {
      const nameAddress = C._ts_query_capture_name_for_id(
        address,
        i2,
        TRANSFER_BUFFER
      );
      const nameLength = C.getValue(TRANSFER_BUFFER, "i32");
      captureNames[i2] = C.UTF8ToString(nameAddress, nameLength);
    }
    for (let i2 = 0; i2 < patternCount; i2++) {
      const captureQuantifiersArray = new Array(captureCount);
      for (let j = 0; j < captureCount; j++) {
        const quantifier = C._ts_query_capture_quantifier_for_id(address, i2, j);
        captureQuantifiersArray[j] = quantifier;
      }
      captureQuantifiers[i2] = captureQuantifiersArray;
    }
    for (let i2 = 0; i2 < stringCount; i2++) {
      const valueAddress = C._ts_query_string_value_for_id(
        address,
        i2,
        TRANSFER_BUFFER
      );
      const nameLength = C.getValue(TRANSFER_BUFFER, "i32");
      stringValues[i2] = C.UTF8ToString(valueAddress, nameLength);
    }
    const setProperties = new Array(patternCount);
    const assertedProperties = new Array(patternCount);
    const refutedProperties = new Array(patternCount);
    const predicates = new Array(patternCount);
    const textPredicates = new Array(patternCount);
    for (let i2 = 0; i2 < patternCount; i2++) {
      const predicatesAddress = C._ts_query_predicates_for_pattern(address, i2, TRANSFER_BUFFER);
      const stepCount = C.getValue(TRANSFER_BUFFER, "i32");
      predicates[i2] = [];
      textPredicates[i2] = [];
      const steps = new Array();
      let stepAddress = predicatesAddress;
      for (let j = 0; j < stepCount; j++) {
        const stepType = C.getValue(stepAddress, "i32");
        stepAddress += SIZE_OF_INT;
        const stepValueId = C.getValue(stepAddress, "i32");
        stepAddress += SIZE_OF_INT;
        parsePattern(
          i2,
          stepType,
          stepValueId,
          captureNames,
          stringValues,
          steps,
          textPredicates,
          predicates,
          setProperties,
          assertedProperties,
          refutedProperties
        );
      }
      Object.freeze(textPredicates[i2]);
      Object.freeze(predicates[i2]);
      Object.freeze(setProperties[i2]);
      Object.freeze(assertedProperties[i2]);
      Object.freeze(refutedProperties[i2]);
    }
    C._free(sourceAddress);
    this[0] = address;
    this.captureNames = captureNames;
    this.captureQuantifiers = captureQuantifiers;
    this.textPredicates = textPredicates;
    this.predicates = predicates;
    this.setProperties = setProperties;
    this.assertedProperties = assertedProperties;
    this.refutedProperties = refutedProperties;
    this.exceededMatchLimit = false;
  }
  /** Delete the query, freeing its resources. */
  delete() {
    C._ts_query_delete(this[0]);
    this[0] = 0;
  }
  /**
   * Iterate over all of the matches in the order that they were found.
   *
   * Each match contains the index of the pattern that matched, and a list of
   * captures. Because multiple patterns can match the same set of nodes,
   * one match may contain captures that appear *before* some of the
   * captures from a previous match.
   *
   * @param {Node} node - The node to execute the query on.
   *
   * @param {QueryOptions} options - Options for query execution.
   */
  matches(node, options = {}) {
    const startPosition = options.startPosition ?? ZERO_POINT;
    const endPosition = options.endPosition ?? ZERO_POINT;
    const startIndex = options.startIndex ?? 0;
    const endIndex = options.endIndex ?? 0;
    const matchLimit = options.matchLimit ?? 4294967295;
    const maxStartDepth = options.maxStartDepth ?? 4294967295;
    const timeoutMicros = options.timeoutMicros ?? 0;
    const progressCallback = options.progressCallback;
    if (typeof matchLimit !== "number") {
      throw new Error("Arguments must be numbers");
    }
    this.matchLimit = matchLimit;
    if (endIndex !== 0 && startIndex > endIndex) {
      throw new Error("`startIndex` cannot be greater than `endIndex`");
    }
    if (endPosition !== ZERO_POINT && (startPosition.row > endPosition.row || startPosition.row === endPosition.row && startPosition.column > endPosition.column)) {
      throw new Error("`startPosition` cannot be greater than `endPosition`");
    }
    if (progressCallback) {
      C.currentQueryProgressCallback = progressCallback;
    }
    marshalNode(node);
    C._ts_query_matches_wasm(
      this[0],
      node.tree[0],
      startPosition.row,
      startPosition.column,
      endPosition.row,
      endPosition.column,
      startIndex,
      endIndex,
      matchLimit,
      maxStartDepth,
      timeoutMicros
    );
    const rawCount = C.getValue(TRANSFER_BUFFER, "i32");
    const startAddress = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const didExceedMatchLimit = C.getValue(TRANSFER_BUFFER + 2 * SIZE_OF_INT, "i32");
    const result = new Array(rawCount);
    this.exceededMatchLimit = Boolean(didExceedMatchLimit);
    let filteredCount = 0;
    let address = startAddress;
    for (let i2 = 0; i2 < rawCount; i2++) {
      const patternIndex = C.getValue(address, "i32");
      address += SIZE_OF_INT;
      const captureCount = C.getValue(address, "i32");
      address += SIZE_OF_INT;
      const captures = new Array(captureCount);
      address = unmarshalCaptures(this, node.tree, address, patternIndex, captures);
      if (this.textPredicates[patternIndex].every((p) => p(captures))) {
        result[filteredCount] = { pattern: patternIndex, patternIndex, captures };
        const setProperties = this.setProperties[patternIndex];
        result[filteredCount].setProperties = setProperties;
        const assertedProperties = this.assertedProperties[patternIndex];
        result[filteredCount].assertedProperties = assertedProperties;
        const refutedProperties = this.refutedProperties[patternIndex];
        result[filteredCount].refutedProperties = refutedProperties;
        filteredCount++;
      }
    }
    result.length = filteredCount;
    C._free(startAddress);
    C.currentQueryProgressCallback = null;
    return result;
  }
  /**
   * Iterate over all of the individual captures in the order that they
   * appear.
   *
   * This is useful if you don't care about which pattern matched, and just
   * want a single, ordered sequence of captures.
   *
   * @param {Node} node - The node to execute the query on.
   *
   * @param {QueryOptions} options - Options for query execution.
   */
  captures(node, options = {}) {
    const startPosition = options.startPosition ?? ZERO_POINT;
    const endPosition = options.endPosition ?? ZERO_POINT;
    const startIndex = options.startIndex ?? 0;
    const endIndex = options.endIndex ?? 0;
    const matchLimit = options.matchLimit ?? 4294967295;
    const maxStartDepth = options.maxStartDepth ?? 4294967295;
    const timeoutMicros = options.timeoutMicros ?? 0;
    const progressCallback = options.progressCallback;
    if (typeof matchLimit !== "number") {
      throw new Error("Arguments must be numbers");
    }
    this.matchLimit = matchLimit;
    if (endIndex !== 0 && startIndex > endIndex) {
      throw new Error("`startIndex` cannot be greater than `endIndex`");
    }
    if (endPosition !== ZERO_POINT && (startPosition.row > endPosition.row || startPosition.row === endPosition.row && startPosition.column > endPosition.column)) {
      throw new Error("`startPosition` cannot be greater than `endPosition`");
    }
    if (progressCallback) {
      C.currentQueryProgressCallback = progressCallback;
    }
    marshalNode(node);
    C._ts_query_captures_wasm(
      this[0],
      node.tree[0],
      startPosition.row,
      startPosition.column,
      endPosition.row,
      endPosition.column,
      startIndex,
      endIndex,
      matchLimit,
      maxStartDepth,
      timeoutMicros
    );
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const startAddress = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const didExceedMatchLimit = C.getValue(TRANSFER_BUFFER + 2 * SIZE_OF_INT, "i32");
    const result = new Array();
    this.exceededMatchLimit = Boolean(didExceedMatchLimit);
    const captures = new Array();
    let address = startAddress;
    for (let i2 = 0; i2 < count; i2++) {
      const patternIndex = C.getValue(address, "i32");
      address += SIZE_OF_INT;
      const captureCount = C.getValue(address, "i32");
      address += SIZE_OF_INT;
      const captureIndex = C.getValue(address, "i32");
      address += SIZE_OF_INT;
      captures.length = captureCount;
      address = unmarshalCaptures(this, node.tree, address, patternIndex, captures);
      if (this.textPredicates[patternIndex].every((p) => p(captures))) {
        const capture = captures[captureIndex];
        const setProperties = this.setProperties[patternIndex];
        capture.setProperties = setProperties;
        const assertedProperties = this.assertedProperties[patternIndex];
        capture.assertedProperties = assertedProperties;
        const refutedProperties = this.refutedProperties[patternIndex];
        capture.refutedProperties = refutedProperties;
        result.push(capture);
      }
    }
    C._free(startAddress);
    C.currentQueryProgressCallback = null;
    return result;
  }
  /** Get the predicates for a given pattern. */
  predicatesForPattern(patternIndex) {
    return this.predicates[patternIndex];
  }
  /**
   * Disable a certain capture within a query.
   *
   * This prevents the capture from being returned in matches, and also
   * avoids any resource usage associated with recording the capture.
   */
  disableCapture(captureName) {
    const captureNameLength = C.lengthBytesUTF8(captureName);
    const captureNameAddress = C._malloc(captureNameLength + 1);
    C.stringToUTF8(captureName, captureNameAddress, captureNameLength + 1);
    C._ts_query_disable_capture(this[0], captureNameAddress, captureNameLength);
    C._free(captureNameAddress);
  }
  /**
   * Disable a certain pattern within a query.
   *
   * This prevents the pattern from matching, and also avoids any resource
   * usage associated with the pattern. This throws an error if the pattern
   * index is out of bounds.
   */
  disablePattern(patternIndex) {
    if (patternIndex >= this.predicates.length) {
      throw new Error(
        `Pattern index is ${patternIndex} but the pattern count is ${this.predicates.length}`
      );
    }
    C._ts_query_disable_pattern(this[0], patternIndex);
  }
  /**
   * Check if, on its last execution, this cursor exceeded its maximum number
   * of in-progress matches.
   */
  didExceedMatchLimit() {
    return this.exceededMatchLimit;
  }
  /** Get the byte offset where the given pattern starts in the query's source. */
  startIndexForPattern(patternIndex) {
    if (patternIndex >= this.predicates.length) {
      throw new Error(
        `Pattern index is ${patternIndex} but the pattern count is ${this.predicates.length}`
      );
    }
    return C._ts_query_start_byte_for_pattern(this[0], patternIndex);
  }
  /** Get the byte offset where the given pattern ends in the query's source. */
  endIndexForPattern(patternIndex) {
    if (patternIndex >= this.predicates.length) {
      throw new Error(
        `Pattern index is ${patternIndex} but the pattern count is ${this.predicates.length}`
      );
    }
    return C._ts_query_end_byte_for_pattern(this[0], patternIndex);
  }
  /** Get the number of patterns in the query. */
  patternCount() {
    return C._ts_query_pattern_count(this[0]);
  }
  /** Get the index for a given capture name. */
  captureIndexForName(captureName) {
    return this.captureNames.indexOf(captureName);
  }
  /** Check if a given pattern within a query has a single root node. */
  isPatternRooted(patternIndex) {
    return C._ts_query_is_pattern_rooted(this[0], patternIndex) === 1;
  }
  /** Check if a given pattern within a query has a single root node. */
  isPatternNonLocal(patternIndex) {
    return C._ts_query_is_pattern_non_local(this[0], patternIndex) === 1;
  }
  /**
   * Check if a given step in a query is 'definite'.
   *
   * A query step is 'definite' if its parent pattern will be guaranteed to
   * match successfully once it reaches the step.
   */
  isPatternGuaranteedAtStep(byteIndex) {
    return C._ts_query_is_pattern_guaranteed_at_step(this[0], byteIndex) === 1;
  }
};
var LANGUAGE_FUNCTION_REGEX = /^tree_sitter_\w+$/;
var Language = class _Language {
  static {
    __name(this, "Language");
  }
  /** @internal */
  [0] = 0;
  // Internal handle for WASM
  /**
   * A list of all node types in the language. The index of each type in this
   * array is its node type id.
   */
  types;
  /**
   * A list of all field names in the language. The index of each field name in
   * this array is its field id.
   */
  fields;
  /** @internal */
  constructor(internal, address) {
    assertInternal(internal);
    this[0] = address;
    this.types = new Array(C._ts_language_symbol_count(this[0]));
    for (let i2 = 0, n = this.types.length; i2 < n; i2++) {
      if (C._ts_language_symbol_type(this[0], i2) < 2) {
        this.types[i2] = C.UTF8ToString(C._ts_language_symbol_name(this[0], i2));
      }
    }
    this.fields = new Array(C._ts_language_field_count(this[0]) + 1);
    for (let i2 = 0, n = this.fields.length; i2 < n; i2++) {
      const fieldName = C._ts_language_field_name_for_id(this[0], i2);
      if (fieldName !== 0) {
        this.fields[i2] = C.UTF8ToString(fieldName);
      } else {
        this.fields[i2] = null;
      }
    }
  }
  /**
   * Gets the name of the language.
   */
  get name() {
    const ptr = C._ts_language_name(this[0]);
    if (ptr === 0) return null;
    return C.UTF8ToString(ptr);
  }
  /**
   * @deprecated since version 0.25.0, use {@link Language#abiVersion} instead
   * Gets the version of the language.
   */
  get version() {
    return C._ts_language_version(this[0]);
  }
  /**
   * Gets the ABI version of the language.
   */
  get abiVersion() {
    return C._ts_language_abi_version(this[0]);
  }
  /**
  * Get the metadata for this language. This information is generated by the
  * CLI, and relies on the language author providing the correct metadata in
  * the language's `tree-sitter.json` file.
  */
  get metadata() {
    C._ts_language_metadata(this[0]);
    const length = C.getValue(TRANSFER_BUFFER, "i32");
    const address = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    if (length === 0) return null;
    return unmarshalLanguageMetadata(address);
  }
  /**
   * Gets the number of fields in the language.
   */
  get fieldCount() {
    return this.fields.length - 1;
  }
  /**
   * Gets the number of states in the language.
   */
  get stateCount() {
    return C._ts_language_state_count(this[0]);
  }
  /**
   * Get the field id for a field name.
   */
  fieldIdForName(fieldName) {
    const result = this.fields.indexOf(fieldName);
    return result !== -1 ? result : null;
  }
  /**
   * Get the field name for a field id.
   */
  fieldNameForId(fieldId) {
    return this.fields[fieldId] ?? null;
  }
  /**
   * Get the node type id for a node type name.
   */
  idForNodeType(type, named) {
    const typeLength = C.lengthBytesUTF8(type);
    const typeAddress = C._malloc(typeLength + 1);
    C.stringToUTF8(type, typeAddress, typeLength + 1);
    const result = C._ts_language_symbol_for_name(this[0], typeAddress, typeLength, named ? 1 : 0);
    C._free(typeAddress);
    return result || null;
  }
  /**
   * Gets the number of node types in the language.
   */
  get nodeTypeCount() {
    return C._ts_language_symbol_count(this[0]);
  }
  /**
   * Get the node type name for a node type id.
   */
  nodeTypeForId(typeId) {
    const name2 = C._ts_language_symbol_name(this[0], typeId);
    return name2 ? C.UTF8ToString(name2) : null;
  }
  /**
   * Check if a node type is named.
   *
   * @see {@link https://tree-sitter.github.io/tree-sitter/using-parsers/2-basic-parsing.html#named-vs-anonymous-nodes}
   */
  nodeTypeIsNamed(typeId) {
    return C._ts_language_type_is_named_wasm(this[0], typeId) ? true : false;
  }
  /**
   * Check if a node type is visible.
   */
  nodeTypeIsVisible(typeId) {
    return C._ts_language_type_is_visible_wasm(this[0], typeId) ? true : false;
  }
  /**
   * Get the supertypes ids of this language.
   *
   * @see {@link https://tree-sitter.github.io/tree-sitter/using-parsers/6-static-node-types.html?highlight=supertype#supertype-nodes}
   */
  get supertypes() {
    C._ts_language_supertypes_wasm(this[0]);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = C.getValue(address, "i16");
        address += SIZE_OF_SHORT;
      }
    }
    return result;
  }
  /**
   * Get the subtype ids for a given supertype node id.
   */
  subtypes(supertype) {
    C._ts_language_subtypes_wasm(this[0], supertype);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = C.getValue(address, "i16");
        address += SIZE_OF_SHORT;
      }
    }
    return result;
  }
  /**
   * Get the next state id for a given state id and node type id.
   */
  nextState(stateId, typeId) {
    return C._ts_language_next_state(this[0], stateId, typeId);
  }
  /**
   * Create a new lookahead iterator for this language and parse state.
   *
   * This returns `null` if state is invalid for this language.
   *
   * Iterating {@link LookaheadIterator} will yield valid symbols in the given
   * parse state. Newly created lookahead iterators will return the `ERROR`
   * symbol from {@link LookaheadIterator#currentType}.
   *
   * Lookahead iterators can be useful for generating suggestions and improving
   * syntax error diagnostics. To get symbols valid in an `ERROR` node, use the
   * lookahead iterator on its first leaf node state. For `MISSING` nodes, a
   * lookahead iterator created on the previous non-extra leaf node may be
   * appropriate.
   */
  lookaheadIterator(stateId) {
    const address = C._ts_lookahead_iterator_new(this[0], stateId);
    if (address) return new LookaheadIterator(INTERNAL, address, this);
    return null;
  }
  /**
   * @deprecated since version 0.25.0, call `new` on a {@link Query} instead
   *
   * Create a new query from a string containing one or more S-expression
   * patterns.
   *
   * The query is associated with a particular language, and can only be run
   * on syntax nodes parsed with that language. References to Queries can be
   * shared between multiple threads.
   *
   * @link {@see https://tree-sitter.github.io/tree-sitter/using-parsers/queries}
   */
  query(source) {
    console.warn("Language.query is deprecated. Use new Query(language, source) instead.");
    return new Query(this, source);
  }
  /**
   * Load a language from a WebAssembly module.
   * The module can be provided as a path to a file or as a buffer.
   */
  static async load(input) {
    let bytes;
    if (input instanceof Uint8Array) {
      bytes = Promise.resolve(input);
    } else {
      if (globalThis.process?.versions.node) {
        const fs22 = await import("fs/promises");
        bytes = fs22.readFile(input);
      } else {
        bytes = fetch(input).then((response) => response.arrayBuffer().then((buffer) => {
          if (response.ok) {
            return new Uint8Array(buffer);
          } else {
            const body2 = new TextDecoder("utf-8").decode(buffer);
            throw new Error(`Language.load failed with status ${response.status}.

${body2}`);
          }
        }));
      }
    }
    const mod = await C.loadWebAssemblyModule(await bytes, { loadAsync: true });
    const symbolNames = Object.keys(mod);
    const functionName = symbolNames.find((key) => LANGUAGE_FUNCTION_REGEX.test(key) && !key.includes("external_scanner_"));
    if (!functionName) {
      console.log(`Couldn't find language function in WASM file. Symbols:
${JSON.stringify(symbolNames, null, 2)}`);
      throw new Error("Language.load failed: no language function found in WASM file");
    }
    const languageAddress = mod[functionName]();
    return new _Language(INTERNAL, languageAddress);
  }
};
var Module2 = (() => {
  var _scriptName = import.meta.url;
  return async function(moduleArg = {}) {
    var moduleRtn;
    var Module = moduleArg;
    var readyPromiseResolve, readyPromiseReject;
    var readyPromise = new Promise((resolve, reject) => {
      readyPromiseResolve = resolve;
      readyPromiseReject = reject;
    });
    var ENVIRONMENT_IS_WEB = typeof window == "object";
    var ENVIRONMENT_IS_WORKER = typeof WorkerGlobalScope != "undefined";
    var ENVIRONMENT_IS_NODE = typeof process == "object" && typeof process.versions == "object" && typeof process.versions.node == "string" && process.type != "renderer";
    var ENVIRONMENT_IS_SHELL = !ENVIRONMENT_IS_WEB && !ENVIRONMENT_IS_NODE && !ENVIRONMENT_IS_WORKER;
    if (ENVIRONMENT_IS_NODE) {
      const { createRequire } = await import("module");
      var require = createRequire(import.meta.url);
    }
    Module.currentQueryProgressCallback = null;
    Module.currentProgressCallback = null;
    Module.currentLogCallback = null;
    Module.currentParseCallback = null;
    var moduleOverrides = Object.assign({}, Module);
    var arguments_ = [];
    var thisProgram = "./this.program";
    var quit_ = /* @__PURE__ */ __name((status, toThrow) => {
      throw toThrow;
    }, "quit_");
    var scriptDirectory = "";
    function locateFile(path5) {
      if (Module["locateFile"]) {
        return Module["locateFile"](path5, scriptDirectory);
      }
      return scriptDirectory + path5;
    }
    __name(locateFile, "locateFile");
    var readAsync, readBinary;
    if (ENVIRONMENT_IS_NODE) {
      var fs = require("fs");
      var nodePath = require("path");
      if (!import.meta.url.startsWith("data:")) {
        scriptDirectory = nodePath.dirname(require("url").fileURLToPath(import.meta.url)) + "/";
      }
      readBinary = /* @__PURE__ */ __name((filename) => {
        filename = isFileURI(filename) ? new URL(filename) : filename;
        var ret = fs.readFileSync(filename);
        return ret;
      }, "readBinary");
      readAsync = /* @__PURE__ */ __name(async (filename, binary2 = true) => {
        filename = isFileURI(filename) ? new URL(filename) : filename;
        var ret = fs.readFileSync(filename, binary2 ? void 0 : "utf8");
        return ret;
      }, "readAsync");
      if (!Module["thisProgram"] && process.argv.length > 1) {
        thisProgram = process.argv[1].replace(/\\/g, "/");
      }
      arguments_ = process.argv.slice(2);
      quit_ = /* @__PURE__ */ __name((status, toThrow) => {
        process.exitCode = status;
        throw toThrow;
      }, "quit_");
    } else if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
      if (ENVIRONMENT_IS_WORKER) {
        scriptDirectory = self.location.href;
      } else if (typeof document != "undefined" && document.currentScript) {
        scriptDirectory = document.currentScript.src;
      }
      if (_scriptName) {
        scriptDirectory = _scriptName;
      }
      if (scriptDirectory.startsWith("blob:")) {
        scriptDirectory = "";
      } else {
        scriptDirectory = scriptDirectory.slice(0, scriptDirectory.replace(/[?#].*/, "").lastIndexOf("/") + 1);
      }
      {
        if (ENVIRONMENT_IS_WORKER) {
          readBinary = /* @__PURE__ */ __name((url) => {
            var xhr = new XMLHttpRequest();
            xhr.open("GET", url, false);
            xhr.responseType = "arraybuffer";
            xhr.send(null);
            return new Uint8Array(
              /** @type{!ArrayBuffer} */
              xhr.response
            );
          }, "readBinary");
        }
        readAsync = /* @__PURE__ */ __name(async (url) => {
          if (isFileURI(url)) {
            return new Promise((resolve, reject) => {
              var xhr = new XMLHttpRequest();
              xhr.open("GET", url, true);
              xhr.responseType = "arraybuffer";
              xhr.onload = () => {
                if (xhr.status == 200 || xhr.status == 0 && xhr.response) {
                  resolve(xhr.response);
                  return;
                }
                reject(xhr.status);
              };
              xhr.onerror = reject;
              xhr.send(null);
            });
          }
          var response = await fetch(url, {
            credentials: "same-origin"
          });
          if (response.ok) {
            return response.arrayBuffer();
          }
          throw new Error(response.status + " : " + response.url);
        }, "readAsync");
      }
    } else {
    }
    var out = Module["print"] || console.log.bind(console);
    var err = Module["printErr"] || console.error.bind(console);
    Object.assign(Module, moduleOverrides);
    moduleOverrides = null;
    if (Module["arguments"]) arguments_ = Module["arguments"];
    if (Module["thisProgram"]) thisProgram = Module["thisProgram"];
    var dynamicLibraries = Module["dynamicLibraries"] || [];
    var wasmBinary = Module["wasmBinary"];
    var wasmMemory;
    var ABORT = false;
    var EXITSTATUS;
    function assert(condition, text) {
      if (!condition) {
        abort(text);
      }
    }
    __name(assert, "assert");
    var HEAP, HEAP8, HEAPU8, HEAP16, HEAPU16, HEAP32, HEAPU32, HEAPF32, HEAP64, HEAPU64, HEAPF64;
    var HEAP_DATA_VIEW;
    var runtimeInitialized = false;
    var isFileURI = /* @__PURE__ */ __name((filename) => filename.startsWith("file://"), "isFileURI");
    function updateMemoryViews() {
      var b = wasmMemory.buffer;
      Module["HEAP_DATA_VIEW"] = HEAP_DATA_VIEW = new DataView(b);
      Module["HEAP8"] = HEAP8 = new Int8Array(b);
      Module["HEAP16"] = HEAP16 = new Int16Array(b);
      Module["HEAPU8"] = HEAPU8 = new Uint8Array(b);
      Module["HEAPU16"] = HEAPU16 = new Uint16Array(b);
      Module["HEAP32"] = HEAP32 = new Int32Array(b);
      Module["HEAPU32"] = HEAPU32 = new Uint32Array(b);
      Module["HEAPF32"] = HEAPF32 = new Float32Array(b);
      Module["HEAPF64"] = HEAPF64 = new Float64Array(b);
      Module["HEAP64"] = HEAP64 = new BigInt64Array(b);
      Module["HEAPU64"] = HEAPU64 = new BigUint64Array(b);
    }
    __name(updateMemoryViews, "updateMemoryViews");
    if (Module["wasmMemory"]) {
      wasmMemory = Module["wasmMemory"];
    } else {
      var INITIAL_MEMORY = Module["INITIAL_MEMORY"] || 33554432;
      wasmMemory = new WebAssembly.Memory({
        "initial": INITIAL_MEMORY / 65536,
        // In theory we should not need to emit the maximum if we want "unlimited"
        // or 4GB of memory, but VMs error on that atm, see
        // https://github.com/emscripten-core/emscripten/issues/14130
        // And in the pthreads case we definitely need to emit a maximum. So
        // always emit one.
        "maximum": 32768
      });
    }
    updateMemoryViews();
    var __RELOC_FUNCS__ = [];
    function preRun() {
      if (Module["preRun"]) {
        if (typeof Module["preRun"] == "function") Module["preRun"] = [Module["preRun"]];
        while (Module["preRun"].length) {
          addOnPreRun(Module["preRun"].shift());
        }
      }
      callRuntimeCallbacks(onPreRuns);
    }
    __name(preRun, "preRun");
    function initRuntime() {
      runtimeInitialized = true;
      callRuntimeCallbacks(__RELOC_FUNCS__);
      wasmExports["__wasm_call_ctors"]();
      callRuntimeCallbacks(onPostCtors);
    }
    __name(initRuntime, "initRuntime");
    function preMain() {
    }
    __name(preMain, "preMain");
    function postRun() {
      if (Module["postRun"]) {
        if (typeof Module["postRun"] == "function") Module["postRun"] = [Module["postRun"]];
        while (Module["postRun"].length) {
          addOnPostRun(Module["postRun"].shift());
        }
      }
      callRuntimeCallbacks(onPostRuns);
    }
    __name(postRun, "postRun");
    var runDependencies = 0;
    var dependenciesFulfilled = null;
    function getUniqueRunDependency(id) {
      return id;
    }
    __name(getUniqueRunDependency, "getUniqueRunDependency");
    function addRunDependency(id) {
      runDependencies++;
      Module["monitorRunDependencies"]?.(runDependencies);
    }
    __name(addRunDependency, "addRunDependency");
    function removeRunDependency(id) {
      runDependencies--;
      Module["monitorRunDependencies"]?.(runDependencies);
      if (runDependencies == 0) {
        if (dependenciesFulfilled) {
          var callback = dependenciesFulfilled;
          dependenciesFulfilled = null;
          callback();
        }
      }
    }
    __name(removeRunDependency, "removeRunDependency");
    function abort(what) {
      Module["onAbort"]?.(what);
      what = "Aborted(" + what + ")";
      err(what);
      ABORT = true;
      what += ". Build with -sASSERTIONS for more info.";
      var e = new WebAssembly.RuntimeError(what);
      readyPromiseReject(e);
      throw e;
    }
    __name(abort, "abort");
    var wasmBinaryFile;
    function findWasmBinary() {
      if (Module["locateFile"]) {
        return locateFile("tree-sitter.wasm");
      }
      return new URL("tree-sitter.wasm", import.meta.url).href;
    }
    __name(findWasmBinary, "findWasmBinary");
    function getBinarySync(file) {
      if (file == wasmBinaryFile && wasmBinary) {
        return new Uint8Array(wasmBinary);
      }
      if (readBinary) {
        return readBinary(file);
      }
      throw "both async and sync fetching of the wasm failed";
    }
    __name(getBinarySync, "getBinarySync");
    async function getWasmBinary(binaryFile) {
      if (!wasmBinary) {
        try {
          var response = await readAsync(binaryFile);
          return new Uint8Array(response);
        } catch {
        }
      }
      return getBinarySync(binaryFile);
    }
    __name(getWasmBinary, "getWasmBinary");
    async function instantiateArrayBuffer(binaryFile, imports) {
      try {
        var binary2 = await getWasmBinary(binaryFile);
        var instance2 = await WebAssembly.instantiate(binary2, imports);
        return instance2;
      } catch (reason) {
        err(`failed to asynchronously prepare wasm: ${reason}`);
        abort(reason);
      }
    }
    __name(instantiateArrayBuffer, "instantiateArrayBuffer");
    async function instantiateAsync(binary2, binaryFile, imports) {
      if (!binary2 && typeof WebAssembly.instantiateStreaming == "function" && !isFileURI(binaryFile) && !ENVIRONMENT_IS_NODE) {
        try {
          var response = fetch(binaryFile, {
            credentials: "same-origin"
          });
          var instantiationResult = await WebAssembly.instantiateStreaming(response, imports);
          return instantiationResult;
        } catch (reason) {
          err(`wasm streaming compile failed: ${reason}`);
          err("falling back to ArrayBuffer instantiation");
        }
      }
      return instantiateArrayBuffer(binaryFile, imports);
    }
    __name(instantiateAsync, "instantiateAsync");
    function getWasmImports() {
      return {
        "env": wasmImports,
        "wasi_snapshot_preview1": wasmImports,
        "GOT.mem": new Proxy(wasmImports, GOTHandler),
        "GOT.func": new Proxy(wasmImports, GOTHandler)
      };
    }
    __name(getWasmImports, "getWasmImports");
    async function createWasm() {
      function receiveInstance(instance2, module2) {
        wasmExports = instance2.exports;
        wasmExports = relocateExports(wasmExports, 1024);
        var metadata2 = getDylinkMetadata(module2);
        if (metadata2.neededDynlibs) {
          dynamicLibraries = metadata2.neededDynlibs.concat(dynamicLibraries);
        }
        mergeLibSymbols(wasmExports, "main");
        LDSO.init();
        loadDylibs();
        __RELOC_FUNCS__.push(wasmExports["__wasm_apply_data_relocs"]);
        removeRunDependency("wasm-instantiate");
        return wasmExports;
      }
      __name(receiveInstance, "receiveInstance");
      addRunDependency("wasm-instantiate");
      function receiveInstantiationResult(result2) {
        return receiveInstance(result2["instance"], result2["module"]);
      }
      __name(receiveInstantiationResult, "receiveInstantiationResult");
      var info2 = getWasmImports();
      if (Module["instantiateWasm"]) {
        return new Promise((resolve, reject) => {
          Module["instantiateWasm"](info2, (mod, inst) => {
            receiveInstance(mod, inst);
            resolve(mod.exports);
          });
        });
      }
      wasmBinaryFile ??= findWasmBinary();
      try {
        var result = await instantiateAsync(wasmBinary, wasmBinaryFile, info2);
        var exports = receiveInstantiationResult(result);
        return exports;
      } catch (e) {
        readyPromiseReject(e);
        return Promise.reject(e);
      }
    }
    __name(createWasm, "createWasm");
    var ASM_CONSTS = {};
    class ExitStatus {
      static {
        __name(this, "ExitStatus");
      }
      name = "ExitStatus";
      constructor(status) {
        this.message = `Program terminated with exit(${status})`;
        this.status = status;
      }
    }
    var GOT = {};
    var currentModuleWeakSymbols = /* @__PURE__ */ new Set([]);
    var GOTHandler = {
      get(obj, symName) {
        var rtn = GOT[symName];
        if (!rtn) {
          rtn = GOT[symName] = new WebAssembly.Global({
            "value": "i32",
            "mutable": true
          });
        }
        if (!currentModuleWeakSymbols.has(symName)) {
          rtn.required = true;
        }
        return rtn;
      }
    };
    var LE_HEAP_LOAD_F32 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getFloat32(byteOffset, true), "LE_HEAP_LOAD_F32");
    var LE_HEAP_LOAD_F64 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getFloat64(byteOffset, true), "LE_HEAP_LOAD_F64");
    var LE_HEAP_LOAD_I16 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getInt16(byteOffset, true), "LE_HEAP_LOAD_I16");
    var LE_HEAP_LOAD_I32 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getInt32(byteOffset, true), "LE_HEAP_LOAD_I32");
    var LE_HEAP_LOAD_U16 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getUint16(byteOffset, true), "LE_HEAP_LOAD_U16");
    var LE_HEAP_LOAD_U32 = /* @__PURE__ */ __name((byteOffset) => HEAP_DATA_VIEW.getUint32(byteOffset, true), "LE_HEAP_LOAD_U32");
    var LE_HEAP_STORE_F32 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setFloat32(byteOffset, value, true), "LE_HEAP_STORE_F32");
    var LE_HEAP_STORE_F64 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setFloat64(byteOffset, value, true), "LE_HEAP_STORE_F64");
    var LE_HEAP_STORE_I16 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setInt16(byteOffset, value, true), "LE_HEAP_STORE_I16");
    var LE_HEAP_STORE_I32 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setInt32(byteOffset, value, true), "LE_HEAP_STORE_I32");
    var LE_HEAP_STORE_U16 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setUint16(byteOffset, value, true), "LE_HEAP_STORE_U16");
    var LE_HEAP_STORE_U32 = /* @__PURE__ */ __name((byteOffset, value) => HEAP_DATA_VIEW.setUint32(byteOffset, value, true), "LE_HEAP_STORE_U32");
    var callRuntimeCallbacks = /* @__PURE__ */ __name((callbacks) => {
      while (callbacks.length > 0) {
        callbacks.shift()(Module);
      }
    }, "callRuntimeCallbacks");
    var onPostRuns = [];
    var addOnPostRun = /* @__PURE__ */ __name((cb) => onPostRuns.unshift(cb), "addOnPostRun");
    var onPreRuns = [];
    var addOnPreRun = /* @__PURE__ */ __name((cb) => onPreRuns.unshift(cb), "addOnPreRun");
    var UTF8Decoder = typeof TextDecoder != "undefined" ? new TextDecoder() : void 0;
    var UTF8ArrayToString = /* @__PURE__ */ __name((heapOrArray, idx = 0, maxBytesToRead = NaN) => {
      var endIdx = idx + maxBytesToRead;
      var endPtr = idx;
      while (heapOrArray[endPtr] && !(endPtr >= endIdx)) ++endPtr;
      if (endPtr - idx > 16 && heapOrArray.buffer && UTF8Decoder) {
        return UTF8Decoder.decode(heapOrArray.subarray(idx, endPtr));
      }
      var str = "";
      while (idx < endPtr) {
        var u0 = heapOrArray[idx++];
        if (!(u0 & 128)) {
          str += String.fromCharCode(u0);
          continue;
        }
        var u1 = heapOrArray[idx++] & 63;
        if ((u0 & 224) == 192) {
          str += String.fromCharCode((u0 & 31) << 6 | u1);
          continue;
        }
        var u2 = heapOrArray[idx++] & 63;
        if ((u0 & 240) == 224) {
          u0 = (u0 & 15) << 12 | u1 << 6 | u2;
        } else {
          u0 = (u0 & 7) << 18 | u1 << 12 | u2 << 6 | heapOrArray[idx++] & 63;
        }
        if (u0 < 65536) {
          str += String.fromCharCode(u0);
        } else {
          var ch = u0 - 65536;
          str += String.fromCharCode(55296 | ch >> 10, 56320 | ch & 1023);
        }
      }
      return str;
    }, "UTF8ArrayToString");
    var getDylinkMetadata = /* @__PURE__ */ __name((binary2) => {
      var offset = 0;
      var end = 0;
      function getU8() {
        return binary2[offset++];
      }
      __name(getU8, "getU8");
      function getLEB() {
        var ret = 0;
        var mul = 1;
        while (1) {
          var byte = binary2[offset++];
          ret += (byte & 127) * mul;
          mul *= 128;
          if (!(byte & 128)) break;
        }
        return ret;
      }
      __name(getLEB, "getLEB");
      function getString() {
        var len = getLEB();
        offset += len;
        return UTF8ArrayToString(binary2, offset - len, len);
      }
      __name(getString, "getString");
      function failIf(condition, message) {
        if (condition) throw new Error(message);
      }
      __name(failIf, "failIf");
      var name2 = "dylink.0";
      if (binary2 instanceof WebAssembly.Module) {
        var dylinkSection = WebAssembly.Module.customSections(binary2, name2);
        if (dylinkSection.length === 0) {
          name2 = "dylink";
          dylinkSection = WebAssembly.Module.customSections(binary2, name2);
        }
        failIf(dylinkSection.length === 0, "need dylink section");
        binary2 = new Uint8Array(dylinkSection[0]);
        end = binary2.length;
      } else {
        var int32View = new Uint32Array(new Uint8Array(binary2.subarray(0, 24)).buffer);
        var magicNumberFound = int32View[0] == 1836278016 || int32View[0] == 6386541;
        failIf(!magicNumberFound, "need to see wasm magic number");
        failIf(binary2[8] !== 0, "need the dylink section to be first");
        offset = 9;
        var section_size = getLEB();
        end = offset + section_size;
        name2 = getString();
      }
      var customSection = {
        neededDynlibs: [],
        tlsExports: /* @__PURE__ */ new Set(),
        weakImports: /* @__PURE__ */ new Set()
      };
      if (name2 == "dylink") {
        customSection.memorySize = getLEB();
        customSection.memoryAlign = getLEB();
        customSection.tableSize = getLEB();
        customSection.tableAlign = getLEB();
        var neededDynlibsCount = getLEB();
        for (var i2 = 0; i2 < neededDynlibsCount; ++i2) {
          var libname = getString();
          customSection.neededDynlibs.push(libname);
        }
      } else {
        failIf(name2 !== "dylink.0");
        var WASM_DYLINK_MEM_INFO = 1;
        var WASM_DYLINK_NEEDED = 2;
        var WASM_DYLINK_EXPORT_INFO = 3;
        var WASM_DYLINK_IMPORT_INFO = 4;
        var WASM_SYMBOL_TLS = 256;
        var WASM_SYMBOL_BINDING_MASK = 3;
        var WASM_SYMBOL_BINDING_WEAK = 1;
        while (offset < end) {
          var subsectionType = getU8();
          var subsectionSize = getLEB();
          if (subsectionType === WASM_DYLINK_MEM_INFO) {
            customSection.memorySize = getLEB();
            customSection.memoryAlign = getLEB();
            customSection.tableSize = getLEB();
            customSection.tableAlign = getLEB();
          } else if (subsectionType === WASM_DYLINK_NEEDED) {
            var neededDynlibsCount = getLEB();
            for (var i2 = 0; i2 < neededDynlibsCount; ++i2) {
              libname = getString();
              customSection.neededDynlibs.push(libname);
            }
          } else if (subsectionType === WASM_DYLINK_EXPORT_INFO) {
            var count = getLEB();
            while (count--) {
              var symname = getString();
              var flags2 = getLEB();
              if (flags2 & WASM_SYMBOL_TLS) {
                customSection.tlsExports.add(symname);
              }
            }
          } else if (subsectionType === WASM_DYLINK_IMPORT_INFO) {
            var count = getLEB();
            while (count--) {
              var modname = getString();
              var symname = getString();
              var flags2 = getLEB();
              if ((flags2 & WASM_SYMBOL_BINDING_MASK) == WASM_SYMBOL_BINDING_WEAK) {
                customSection.weakImports.add(symname);
              }
            }
          } else {
            offset += subsectionSize;
          }
        }
      }
      return customSection;
    }, "getDylinkMetadata");
    function getValue(ptr, type = "i8") {
      if (type.endsWith("*")) type = "*";
      switch (type) {
        case "i1":
          return HEAP8[ptr];
        case "i8":
          return HEAP8[ptr];
        case "i16":
          return LE_HEAP_LOAD_I16((ptr >> 1) * 2);
        case "i32":
          return LE_HEAP_LOAD_I32((ptr >> 2) * 4);
        case "i64":
          return HEAP64[ptr >> 3];
        case "float":
          return LE_HEAP_LOAD_F32((ptr >> 2) * 4);
        case "double":
          return LE_HEAP_LOAD_F64((ptr >> 3) * 8);
        case "*":
          return LE_HEAP_LOAD_U32((ptr >> 2) * 4);
        default:
          abort(`invalid type for getValue: ${type}`);
      }
    }
    __name(getValue, "getValue");
    var newDSO = /* @__PURE__ */ __name((name2, handle2, syms) => {
      var dso = {
        refcount: Infinity,
        name: name2,
        exports: syms,
        global: true
      };
      LDSO.loadedLibsByName[name2] = dso;
      if (handle2 != void 0) {
        LDSO.loadedLibsByHandle[handle2] = dso;
      }
      return dso;
    }, "newDSO");
    var LDSO = {
      loadedLibsByName: {},
      loadedLibsByHandle: {},
      init() {
        newDSO("__main__", 0, wasmImports);
      }
    };
    var ___heap_base = 78224;
    var alignMemory = /* @__PURE__ */ __name((size, alignment) => Math.ceil(size / alignment) * alignment, "alignMemory");
    var getMemory = /* @__PURE__ */ __name((size) => {
      if (runtimeInitialized) {
        return _calloc(size, 1);
      }
      var ret = ___heap_base;
      var end = ret + alignMemory(size, 16);
      ___heap_base = end;
      GOT["__heap_base"].value = end;
      return ret;
    }, "getMemory");
    var isInternalSym = /* @__PURE__ */ __name((symName) => ["__cpp_exception", "__c_longjmp", "__wasm_apply_data_relocs", "__dso_handle", "__tls_size", "__tls_align", "__set_stack_limits", "_emscripten_tls_init", "__wasm_init_tls", "__wasm_call_ctors", "__start_em_asm", "__stop_em_asm", "__start_em_js", "__stop_em_js"].includes(symName) || symName.startsWith("__em_js__"), "isInternalSym");
    var uleb128Encode = /* @__PURE__ */ __name((n, target) => {
      if (n < 128) {
        target.push(n);
      } else {
        target.push(n % 128 | 128, n >> 7);
      }
    }, "uleb128Encode");
    var sigToWasmTypes = /* @__PURE__ */ __name((sig) => {
      var typeNames = {
        "i": "i32",
        "j": "i64",
        "f": "f32",
        "d": "f64",
        "e": "externref",
        "p": "i32"
      };
      var type = {
        parameters: [],
        results: sig[0] == "v" ? [] : [typeNames[sig[0]]]
      };
      for (var i2 = 1; i2 < sig.length; ++i2) {
        type.parameters.push(typeNames[sig[i2]]);
      }
      return type;
    }, "sigToWasmTypes");
    var generateFuncType = /* @__PURE__ */ __name((sig, target) => {
      var sigRet = sig.slice(0, 1);
      var sigParam = sig.slice(1);
      var typeCodes = {
        "i": 127,
        // i32
        "p": 127,
        // i32
        "j": 126,
        // i64
        "f": 125,
        // f32
        "d": 124,
        // f64
        "e": 111
      };
      target.push(96);
      uleb128Encode(sigParam.length, target);
      for (var i2 = 0; i2 < sigParam.length; ++i2) {
        target.push(typeCodes[sigParam[i2]]);
      }
      if (sigRet == "v") {
        target.push(0);
      } else {
        target.push(1, typeCodes[sigRet]);
      }
    }, "generateFuncType");
    var convertJsFunctionToWasm = /* @__PURE__ */ __name((func2, sig) => {
      if (typeof WebAssembly.Function == "function") {
        return new WebAssembly.Function(sigToWasmTypes(sig), func2);
      }
      var typeSectionBody = [1];
      generateFuncType(sig, typeSectionBody);
      var bytes = [
        0,
        97,
        115,
        109,
        // magic ("\0asm")
        1,
        0,
        0,
        0,
        // version: 1
        1
      ];
      uleb128Encode(typeSectionBody.length, bytes);
      bytes.push(...typeSectionBody);
      bytes.push(
        2,
        7,
        // import section
        // (import "e" "f" (func 0 (type 0)))
        1,
        1,
        101,
        1,
        102,
        0,
        0,
        7,
        5,
        // export section
        // (export "f" (func 0 (type 0)))
        1,
        1,
        102,
        0,
        0
      );
      var module2 = new WebAssembly.Module(new Uint8Array(bytes));
      var instance2 = new WebAssembly.Instance(module2, {
        "e": {
          "f": func2
        }
      });
      var wrappedFunc = instance2.exports["f"];
      return wrappedFunc;
    }, "convertJsFunctionToWasm");
    var wasmTableMirror = [];
    var wasmTable = new WebAssembly.Table({
      "initial": 31,
      "element": "anyfunc"
    });
    var getWasmTableEntry = /* @__PURE__ */ __name((funcPtr) => {
      var func2 = wasmTableMirror[funcPtr];
      if (!func2) {
        if (funcPtr >= wasmTableMirror.length) wasmTableMirror.length = funcPtr + 1;
        wasmTableMirror[funcPtr] = func2 = wasmTable.get(funcPtr);
      }
      return func2;
    }, "getWasmTableEntry");
    var updateTableMap = /* @__PURE__ */ __name((offset, count) => {
      if (functionsInTableMap) {
        for (var i2 = offset; i2 < offset + count; i2++) {
          var item = getWasmTableEntry(i2);
          if (item) {
            functionsInTableMap.set(item, i2);
          }
        }
      }
    }, "updateTableMap");
    var functionsInTableMap;
    var getFunctionAddress = /* @__PURE__ */ __name((func2) => {
      if (!functionsInTableMap) {
        functionsInTableMap = /* @__PURE__ */ new WeakMap();
        updateTableMap(0, wasmTable.length);
      }
      return functionsInTableMap.get(func2) || 0;
    }, "getFunctionAddress");
    var freeTableIndexes = [];
    var getEmptyTableSlot = /* @__PURE__ */ __name(() => {
      if (freeTableIndexes.length) {
        return freeTableIndexes.pop();
      }
      try {
        wasmTable.grow(1);
      } catch (err2) {
        if (!(err2 instanceof RangeError)) {
          throw err2;
        }
        throw "Unable to grow wasm table. Set ALLOW_TABLE_GROWTH.";
      }
      return wasmTable.length - 1;
    }, "getEmptyTableSlot");
    var setWasmTableEntry = /* @__PURE__ */ __name((idx, func2) => {
      wasmTable.set(idx, func2);
      wasmTableMirror[idx] = wasmTable.get(idx);
    }, "setWasmTableEntry");
    var addFunction = /* @__PURE__ */ __name((func2, sig) => {
      var rtn = getFunctionAddress(func2);
      if (rtn) {
        return rtn;
      }
      var ret = getEmptyTableSlot();
      try {
        setWasmTableEntry(ret, func2);
      } catch (err2) {
        if (!(err2 instanceof TypeError)) {
          throw err2;
        }
        var wrapped = convertJsFunctionToWasm(func2, sig);
        setWasmTableEntry(ret, wrapped);
      }
      functionsInTableMap.set(func2, ret);
      return ret;
    }, "addFunction");
    var updateGOT = /* @__PURE__ */ __name((exports, replace) => {
      for (var symName in exports) {
        if (isInternalSym(symName)) {
          continue;
        }
        var value = exports[symName];
        GOT[symName] ||= new WebAssembly.Global({
          "value": "i32",
          "mutable": true
        });
        if (replace || GOT[symName].value == 0) {
          if (typeof value == "function") {
            GOT[symName].value = addFunction(value);
          } else if (typeof value == "number") {
            GOT[symName].value = value;
          } else {
            err(`unhandled export type for '${symName}': ${typeof value}`);
          }
        }
      }
    }, "updateGOT");
    var relocateExports = /* @__PURE__ */ __name((exports, memoryBase2, replace) => {
      var relocated = {};
      for (var e in exports) {
        var value = exports[e];
        if (typeof value == "object") {
          value = value.value;
        }
        if (typeof value == "number") {
          value += memoryBase2;
        }
        relocated[e] = value;
      }
      updateGOT(relocated, replace);
      return relocated;
    }, "relocateExports");
    var isSymbolDefined = /* @__PURE__ */ __name((symName) => {
      var existing = wasmImports[symName];
      if (!existing || existing.stub) {
        return false;
      }
      return true;
    }, "isSymbolDefined");
    var dynCall = /* @__PURE__ */ __name((sig, ptr, args2 = []) => {
      var rtn = getWasmTableEntry(ptr)(...args2);
      return rtn;
    }, "dynCall");
    var stackSave = /* @__PURE__ */ __name(() => _emscripten_stack_get_current(), "stackSave");
    var stackRestore = /* @__PURE__ */ __name((val) => __emscripten_stack_restore(val), "stackRestore");
    var createInvokeFunction = /* @__PURE__ */ __name((sig) => (ptr, ...args2) => {
      var sp = stackSave();
      try {
        return dynCall(sig, ptr, args2);
      } catch (e) {
        stackRestore(sp);
        if (e !== e + 0) throw e;
        _setThrew(1, 0);
        if (sig[0] == "j") return 0n;
      }
    }, "createInvokeFunction");
    var resolveGlobalSymbol = /* @__PURE__ */ __name((symName, direct = false) => {
      var sym;
      if (isSymbolDefined(symName)) {
        sym = wasmImports[symName];
      } else if (symName.startsWith("invoke_")) {
        sym = wasmImports[symName] = createInvokeFunction(symName.split("_")[1]);
      }
      return {
        sym,
        name: symName
      };
    }, "resolveGlobalSymbol");
    var onPostCtors = [];
    var addOnPostCtor = /* @__PURE__ */ __name((cb) => onPostCtors.unshift(cb), "addOnPostCtor");
    var UTF8ToString = /* @__PURE__ */ __name((ptr, maxBytesToRead) => ptr ? UTF8ArrayToString(HEAPU8, ptr, maxBytesToRead) : "", "UTF8ToString");
    var loadWebAssemblyModule = /* @__PURE__ */ __name((binary, flags, libName, localScope, handle) => {
      var metadata = getDylinkMetadata(binary);
      currentModuleWeakSymbols = metadata.weakImports;
      function loadModule() {
        var memAlign = Math.pow(2, metadata.memoryAlign);
        var memoryBase = metadata.memorySize ? alignMemory(getMemory(metadata.memorySize + memAlign), memAlign) : 0;
        var tableBase = metadata.tableSize ? wasmTable.length : 0;
        if (handle) {
          HEAP8[handle + 8] = 1;
          LE_HEAP_STORE_U32((handle + 12 >> 2) * 4, memoryBase);
          LE_HEAP_STORE_I32((handle + 16 >> 2) * 4, metadata.memorySize);
          LE_HEAP_STORE_U32((handle + 20 >> 2) * 4, tableBase);
          LE_HEAP_STORE_I32((handle + 24 >> 2) * 4, metadata.tableSize);
        }
        if (metadata.tableSize) {
          wasmTable.grow(metadata.tableSize);
        }
        var moduleExports;
        function resolveSymbol(sym) {
          var resolved = resolveGlobalSymbol(sym).sym;
          if (!resolved && localScope) {
            resolved = localScope[sym];
          }
          if (!resolved) {
            resolved = moduleExports[sym];
          }
          return resolved;
        }
        __name(resolveSymbol, "resolveSymbol");
        var proxyHandler = {
          get(stubs, prop) {
            switch (prop) {
              case "__memory_base":
                return memoryBase;
              case "__table_base":
                return tableBase;
            }
            if (prop in wasmImports && !wasmImports[prop].stub) {
              var res = wasmImports[prop];
              return res;
            }
            if (!(prop in stubs)) {
              var resolved;
              stubs[prop] = (...args2) => {
                resolved ||= resolveSymbol(prop);
                return resolved(...args2);
              };
            }
            return stubs[prop];
          }
        };
        var proxy = new Proxy({}, proxyHandler);
        var info = {
          "GOT.mem": new Proxy({}, GOTHandler),
          "GOT.func": new Proxy({}, GOTHandler),
          "env": proxy,
          "wasi_snapshot_preview1": proxy
        };
        function postInstantiation(module, instance) {
          updateTableMap(tableBase, metadata.tableSize);
          moduleExports = relocateExports(instance.exports, memoryBase);
          if (!flags.allowUndefined) {
            reportUndefinedSymbols();
          }
          function addEmAsm(addr, body) {
            var args = [];
            var arity = 0;
            for (; arity < 16; arity++) {
              if (body.indexOf("$" + arity) != -1) {
                args.push("$" + arity);
              } else {
                break;
              }
            }
            args = args.join(",");
            var func = `(${args}) => { ${body} };`;
            ASM_CONSTS[start] = eval(func);
          }
          __name(addEmAsm, "addEmAsm");
          if ("__start_em_asm" in moduleExports) {
            var start = moduleExports["__start_em_asm"];
            var stop = moduleExports["__stop_em_asm"];
            while (start < stop) {
              var jsString = UTF8ToString(start);
              addEmAsm(start, jsString);
              start = HEAPU8.indexOf(0, start) + 1;
            }
          }
          function addEmJs(name, cSig, body) {
            var jsArgs = [];
            cSig = cSig.slice(1, -1);
            if (cSig != "void") {
              cSig = cSig.split(",");
              for (var i in cSig) {
                var jsArg = cSig[i].split(" ").pop();
                jsArgs.push(jsArg.replace("*", ""));
              }
            }
            var func = `(${jsArgs}) => ${body};`;
            moduleExports[name] = eval(func);
          }
          __name(addEmJs, "addEmJs");
          for (var name in moduleExports) {
            if (name.startsWith("__em_js__")) {
              var start = moduleExports[name];
              var jsString = UTF8ToString(start);
              var parts = jsString.split("<::>");
              addEmJs(name.replace("__em_js__", ""), parts[0], parts[1]);
              delete moduleExports[name];
            }
          }
          var applyRelocs = moduleExports["__wasm_apply_data_relocs"];
          if (applyRelocs) {
            if (runtimeInitialized) {
              applyRelocs();
            } else {
              __RELOC_FUNCS__.push(applyRelocs);
            }
          }
          var init = moduleExports["__wasm_call_ctors"];
          if (init) {
            if (runtimeInitialized) {
              init();
            } else {
              addOnPostCtor(init);
            }
          }
          return moduleExports;
        }
        __name(postInstantiation, "postInstantiation");
        if (flags.loadAsync) {
          if (binary instanceof WebAssembly.Module) {
            var instance = new WebAssembly.Instance(binary, info);
            return Promise.resolve(postInstantiation(binary, instance));
          }
          return WebAssembly.instantiate(binary, info).then((result) => postInstantiation(result.module, result.instance));
        }
        var module = binary instanceof WebAssembly.Module ? binary : new WebAssembly.Module(binary);
        var instance = new WebAssembly.Instance(module, info);
        return postInstantiation(module, instance);
      }
      __name(loadModule, "loadModule");
      if (flags.loadAsync) {
        return metadata.neededDynlibs.reduce((chain, dynNeeded) => chain.then(() => loadDynamicLibrary(dynNeeded, flags, localScope)), Promise.resolve()).then(loadModule);
      }
      metadata.neededDynlibs.forEach((needed) => loadDynamicLibrary(needed, flags, localScope));
      return loadModule();
    }, "loadWebAssemblyModule");
    var mergeLibSymbols = /* @__PURE__ */ __name((exports, libName2) => {
      for (var [sym, exp] of Object.entries(exports)) {
        const setImport = /* @__PURE__ */ __name((target) => {
          if (!isSymbolDefined(target)) {
            wasmImports[target] = exp;
          }
        }, "setImport");
        setImport(sym);
        const main_alias = "__main_argc_argv";
        if (sym == "main") {
          setImport(main_alias);
        }
        if (sym == main_alias) {
          setImport("main");
        }
      }
    }, "mergeLibSymbols");
    var asyncLoad = /* @__PURE__ */ __name(async (url) => {
      var arrayBuffer = await readAsync(url);
      return new Uint8Array(arrayBuffer);
    }, "asyncLoad");
    function loadDynamicLibrary(libName2, flags2 = {
      global: true,
      nodelete: true
    }, localScope2, handle2) {
      var dso = LDSO.loadedLibsByName[libName2];
      if (dso) {
        if (!flags2.global) {
          if (localScope2) {
            Object.assign(localScope2, dso.exports);
          }
        } else if (!dso.global) {
          dso.global = true;
          mergeLibSymbols(dso.exports, libName2);
        }
        if (flags2.nodelete && dso.refcount !== Infinity) {
          dso.refcount = Infinity;
        }
        dso.refcount++;
        if (handle2) {
          LDSO.loadedLibsByHandle[handle2] = dso;
        }
        return flags2.loadAsync ? Promise.resolve(true) : true;
      }
      dso = newDSO(libName2, handle2, "loading");
      dso.refcount = flags2.nodelete ? Infinity : 1;
      dso.global = flags2.global;
      function loadLibData() {
        if (handle2) {
          var data = LE_HEAP_LOAD_U32((handle2 + 28 >> 2) * 4);
          var dataSize = LE_HEAP_LOAD_U32((handle2 + 32 >> 2) * 4);
          if (data && dataSize) {
            var libData = HEAP8.slice(data, data + dataSize);
            return flags2.loadAsync ? Promise.resolve(libData) : libData;
          }
        }
        var libFile = locateFile(libName2);
        if (flags2.loadAsync) {
          return asyncLoad(libFile);
        }
        if (!readBinary) {
          throw new Error(`${libFile}: file not found, and synchronous loading of external files is not available`);
        }
        return readBinary(libFile);
      }
      __name(loadLibData, "loadLibData");
      function getExports() {
        if (flags2.loadAsync) {
          return loadLibData().then((libData) => loadWebAssemblyModule(libData, flags2, libName2, localScope2, handle2));
        }
        return loadWebAssemblyModule(loadLibData(), flags2, libName2, localScope2, handle2);
      }
      __name(getExports, "getExports");
      function moduleLoaded(exports) {
        if (dso.global) {
          mergeLibSymbols(exports, libName2);
        } else if (localScope2) {
          Object.assign(localScope2, exports);
        }
        dso.exports = exports;
      }
      __name(moduleLoaded, "moduleLoaded");
      if (flags2.loadAsync) {
        return getExports().then((exports) => {
          moduleLoaded(exports);
          return true;
        });
      }
      moduleLoaded(getExports());
      return true;
    }
    __name(loadDynamicLibrary, "loadDynamicLibrary");
    var reportUndefinedSymbols = /* @__PURE__ */ __name(() => {
      for (var [symName, entry] of Object.entries(GOT)) {
        if (entry.value == 0) {
          var value = resolveGlobalSymbol(symName, true).sym;
          if (!value && !entry.required) {
            continue;
          }
          if (typeof value == "function") {
            entry.value = addFunction(value, value.sig);
          } else if (typeof value == "number") {
            entry.value = value;
          } else {
            throw new Error(`bad export type for '${symName}': ${typeof value}`);
          }
        }
      }
    }, "reportUndefinedSymbols");
    var loadDylibs = /* @__PURE__ */ __name(() => {
      if (!dynamicLibraries.length) {
        reportUndefinedSymbols();
        return;
      }
      addRunDependency("loadDylibs");
      dynamicLibraries.reduce((chain, lib) => chain.then(() => loadDynamicLibrary(lib, {
        loadAsync: true,
        global: true,
        nodelete: true,
        allowUndefined: true
      })), Promise.resolve()).then(() => {
        reportUndefinedSymbols();
        removeRunDependency("loadDylibs");
      });
    }, "loadDylibs");
    var noExitRuntime = Module["noExitRuntime"] || true;
    function setValue(ptr, value, type = "i8") {
      if (type.endsWith("*")) type = "*";
      switch (type) {
        case "i1":
          HEAP8[ptr] = value;
          break;
        case "i8":
          HEAP8[ptr] = value;
          break;
        case "i16":
          LE_HEAP_STORE_I16((ptr >> 1) * 2, value);
          break;
        case "i32":
          LE_HEAP_STORE_I32((ptr >> 2) * 4, value);
          break;
        case "i64":
          HEAP64[ptr >> 3] = BigInt(value);
          break;
        case "float":
          LE_HEAP_STORE_F32((ptr >> 2) * 4, value);
          break;
        case "double":
          LE_HEAP_STORE_F64((ptr >> 3) * 8, value);
          break;
        case "*":
          LE_HEAP_STORE_U32((ptr >> 2) * 4, value);
          break;
        default:
          abort(`invalid type for setValue: ${type}`);
      }
    }
    __name(setValue, "setValue");
    var ___memory_base = new WebAssembly.Global({
      "value": "i32",
      "mutable": false
    }, 1024);
    var ___stack_pointer = new WebAssembly.Global({
      "value": "i32",
      "mutable": true
    }, 78224);
    var ___table_base = new WebAssembly.Global({
      "value": "i32",
      "mutable": false
    }, 1);
    var __abort_js = /* @__PURE__ */ __name(() => abort(""), "__abort_js");
    __abort_js.sig = "v";
    var _emscripten_get_now = /* @__PURE__ */ __name(() => performance.now(), "_emscripten_get_now");
    _emscripten_get_now.sig = "d";
    var _emscripten_date_now = /* @__PURE__ */ __name(() => Date.now(), "_emscripten_date_now");
    _emscripten_date_now.sig = "d";
    var nowIsMonotonic = 1;
    var checkWasiClock = /* @__PURE__ */ __name((clock_id) => clock_id >= 0 && clock_id <= 3, "checkWasiClock");
    var INT53_MAX = 9007199254740992;
    var INT53_MIN = -9007199254740992;
    var bigintToI53Checked = /* @__PURE__ */ __name((num) => num < INT53_MIN || num > INT53_MAX ? NaN : Number(num), "bigintToI53Checked");
    function _clock_time_get(clk_id, ignored_precision, ptime) {
      ignored_precision = bigintToI53Checked(ignored_precision);
      if (!checkWasiClock(clk_id)) {
        return 28;
      }
      var now;
      if (clk_id === 0) {
        now = _emscripten_date_now();
      } else if (nowIsMonotonic) {
        now = _emscripten_get_now();
      } else {
        return 52;
      }
      var nsec = Math.round(now * 1e3 * 1e3);
      HEAP64[ptime >> 3] = BigInt(nsec);
      return 0;
    }
    __name(_clock_time_get, "_clock_time_get");
    _clock_time_get.sig = "iijp";
    var getHeapMax = /* @__PURE__ */ __name(() => (
      // Stay one Wasm page short of 4GB: while e.g. Chrome is able to allocate
      // full 4GB Wasm memories, the size will wrap back to 0 bytes in Wasm side
      // for any code that deals with heap sizes, which would require special
      // casing all heap size related code to treat 0 specially.
      2147483648
    ), "getHeapMax");
    var growMemory = /* @__PURE__ */ __name((size) => {
      var b = wasmMemory.buffer;
      var pages = (size - b.byteLength + 65535) / 65536 | 0;
      try {
        wasmMemory.grow(pages);
        updateMemoryViews();
        return 1;
      } catch (e) {
      }
    }, "growMemory");
    var _emscripten_resize_heap = /* @__PURE__ */ __name((requestedSize) => {
      var oldSize = HEAPU8.length;
      requestedSize >>>= 0;
      var maxHeapSize = getHeapMax();
      if (requestedSize > maxHeapSize) {
        return false;
      }
      for (var cutDown = 1; cutDown <= 4; cutDown *= 2) {
        var overGrownHeapSize = oldSize * (1 + 0.2 / cutDown);
        overGrownHeapSize = Math.min(overGrownHeapSize, requestedSize + 100663296);
        var newSize = Math.min(maxHeapSize, alignMemory(Math.max(requestedSize, overGrownHeapSize), 65536));
        var replacement = growMemory(newSize);
        if (replacement) {
          return true;
        }
      }
      return false;
    }, "_emscripten_resize_heap");
    _emscripten_resize_heap.sig = "ip";
    var _fd_close = /* @__PURE__ */ __name((fd) => 52, "_fd_close");
    _fd_close.sig = "ii";
    function _fd_seek(fd, offset, whence, newOffset) {
      offset = bigintToI53Checked(offset);
      return 70;
    }
    __name(_fd_seek, "_fd_seek");
    _fd_seek.sig = "iijip";
    var printCharBuffers = [null, [], []];
    var printChar = /* @__PURE__ */ __name((stream, curr) => {
      var buffer = printCharBuffers[stream];
      if (curr === 0 || curr === 10) {
        (stream === 1 ? out : err)(UTF8ArrayToString(buffer));
        buffer.length = 0;
      } else {
        buffer.push(curr);
      }
    }, "printChar");
    var flush_NO_FILESYSTEM = /* @__PURE__ */ __name(() => {
      if (printCharBuffers[1].length) printChar(1, 10);
      if (printCharBuffers[2].length) printChar(2, 10);
    }, "flush_NO_FILESYSTEM");
    var SYSCALLS = {
      varargs: void 0,
      getStr(ptr) {
        var ret = UTF8ToString(ptr);
        return ret;
      }
    };
    var _fd_write = /* @__PURE__ */ __name((fd, iov, iovcnt, pnum) => {
      var num = 0;
      for (var i2 = 0; i2 < iovcnt; i2++) {
        var ptr = LE_HEAP_LOAD_U32((iov >> 2) * 4);
        var len = LE_HEAP_LOAD_U32((iov + 4 >> 2) * 4);
        iov += 8;
        for (var j = 0; j < len; j++) {
          printChar(fd, HEAPU8[ptr + j]);
        }
        num += len;
      }
      LE_HEAP_STORE_U32((pnum >> 2) * 4, num);
      return 0;
    }, "_fd_write");
    _fd_write.sig = "iippp";
    function _tree_sitter_log_callback(isLexMessage, messageAddress) {
      if (Module.currentLogCallback) {
        const message = UTF8ToString(messageAddress);
        Module.currentLogCallback(message, isLexMessage !== 0);
      }
    }
    __name(_tree_sitter_log_callback, "_tree_sitter_log_callback");
    function _tree_sitter_parse_callback(inputBufferAddress, index, row, column, lengthAddress) {
      const INPUT_BUFFER_SIZE = 10 * 1024;
      const string = Module.currentParseCallback(index, {
        row,
        column
      });
      if (typeof string === "string") {
        setValue(lengthAddress, string.length, "i32");
        stringToUTF16(string, inputBufferAddress, INPUT_BUFFER_SIZE);
      } else {
        setValue(lengthAddress, 0, "i32");
      }
    }
    __name(_tree_sitter_parse_callback, "_tree_sitter_parse_callback");
    function _tree_sitter_progress_callback(currentOffset, hasError) {
      if (Module.currentProgressCallback) {
        return Module.currentProgressCallback({
          currentOffset,
          hasError
        });
      }
      return false;
    }
    __name(_tree_sitter_progress_callback, "_tree_sitter_progress_callback");
    function _tree_sitter_query_progress_callback(currentOffset) {
      if (Module.currentQueryProgressCallback) {
        return Module.currentQueryProgressCallback({
          currentOffset
        });
      }
      return false;
    }
    __name(_tree_sitter_query_progress_callback, "_tree_sitter_query_progress_callback");
    var runtimeKeepaliveCounter = 0;
    var keepRuntimeAlive = /* @__PURE__ */ __name(() => noExitRuntime || runtimeKeepaliveCounter > 0, "keepRuntimeAlive");
    var _proc_exit = /* @__PURE__ */ __name((code) => {
      EXITSTATUS = code;
      if (!keepRuntimeAlive()) {
        Module["onExit"]?.(code);
        ABORT = true;
      }
      quit_(code, new ExitStatus(code));
    }, "_proc_exit");
    _proc_exit.sig = "vi";
    var exitJS = /* @__PURE__ */ __name((status, implicit) => {
      EXITSTATUS = status;
      _proc_exit(status);
    }, "exitJS");
    var handleException = /* @__PURE__ */ __name((e) => {
      if (e instanceof ExitStatus || e == "unwind") {
        return EXITSTATUS;
      }
      quit_(1, e);
    }, "handleException");
    var lengthBytesUTF8 = /* @__PURE__ */ __name((str) => {
      var len = 0;
      for (var i2 = 0; i2 < str.length; ++i2) {
        var c = str.charCodeAt(i2);
        if (c <= 127) {
          len++;
        } else if (c <= 2047) {
          len += 2;
        } else if (c >= 55296 && c <= 57343) {
          len += 4;
          ++i2;
        } else {
          len += 3;
        }
      }
      return len;
    }, "lengthBytesUTF8");
    var stringToUTF8Array = /* @__PURE__ */ __name((str, heap, outIdx, maxBytesToWrite) => {
      if (!(maxBytesToWrite > 0)) return 0;
      var startIdx = outIdx;
      var endIdx = outIdx + maxBytesToWrite - 1;
      for (var i2 = 0; i2 < str.length; ++i2) {
        var u = str.charCodeAt(i2);
        if (u >= 55296 && u <= 57343) {
          var u1 = str.charCodeAt(++i2);
          u = 65536 + ((u & 1023) << 10) | u1 & 1023;
        }
        if (u <= 127) {
          if (outIdx >= endIdx) break;
          heap[outIdx++] = u;
        } else if (u <= 2047) {
          if (outIdx + 1 >= endIdx) break;
          heap[outIdx++] = 192 | u >> 6;
          heap[outIdx++] = 128 | u & 63;
        } else if (u <= 65535) {
          if (outIdx + 2 >= endIdx) break;
          heap[outIdx++] = 224 | u >> 12;
          heap[outIdx++] = 128 | u >> 6 & 63;
          heap[outIdx++] = 128 | u & 63;
        } else {
          if (outIdx + 3 >= endIdx) break;
          heap[outIdx++] = 240 | u >> 18;
          heap[outIdx++] = 128 | u >> 12 & 63;
          heap[outIdx++] = 128 | u >> 6 & 63;
          heap[outIdx++] = 128 | u & 63;
        }
      }
      heap[outIdx] = 0;
      return outIdx - startIdx;
    }, "stringToUTF8Array");
    var stringToUTF8 = /* @__PURE__ */ __name((str, outPtr, maxBytesToWrite) => stringToUTF8Array(str, HEAPU8, outPtr, maxBytesToWrite), "stringToUTF8");
    var stackAlloc = /* @__PURE__ */ __name((sz) => __emscripten_stack_alloc(sz), "stackAlloc");
    var stringToUTF8OnStack = /* @__PURE__ */ __name((str) => {
      var size = lengthBytesUTF8(str) + 1;
      var ret = stackAlloc(size);
      stringToUTF8(str, ret, size);
      return ret;
    }, "stringToUTF8OnStack");
    var AsciiToString = /* @__PURE__ */ __name((ptr) => {
      var str = "";
      while (1) {
        var ch = HEAPU8[ptr++];
        if (!ch) return str;
        str += String.fromCharCode(ch);
      }
    }, "AsciiToString");
    var stringToUTF16 = /* @__PURE__ */ __name((str, outPtr, maxBytesToWrite) => {
      maxBytesToWrite ??= 2147483647;
      if (maxBytesToWrite < 2) return 0;
      maxBytesToWrite -= 2;
      var startPtr = outPtr;
      var numCharsToWrite = maxBytesToWrite < str.length * 2 ? maxBytesToWrite / 2 : str.length;
      for (var i2 = 0; i2 < numCharsToWrite; ++i2) {
        var codeUnit = str.charCodeAt(i2);
        LE_HEAP_STORE_I16((outPtr >> 1) * 2, codeUnit);
        outPtr += 2;
      }
      LE_HEAP_STORE_I16((outPtr >> 1) * 2, 0);
      return outPtr - startPtr;
    }, "stringToUTF16");
    var wasmImports = {
      /** @export */
      __heap_base: ___heap_base,
      /** @export */
      __indirect_function_table: wasmTable,
      /** @export */
      __memory_base: ___memory_base,
      /** @export */
      __stack_pointer: ___stack_pointer,
      /** @export */
      __table_base: ___table_base,
      /** @export */
      _abort_js: __abort_js,
      /** @export */
      clock_time_get: _clock_time_get,
      /** @export */
      emscripten_resize_heap: _emscripten_resize_heap,
      /** @export */
      fd_close: _fd_close,
      /** @export */
      fd_seek: _fd_seek,
      /** @export */
      fd_write: _fd_write,
      /** @export */
      memory: wasmMemory,
      /** @export */
      tree_sitter_log_callback: _tree_sitter_log_callback,
      /** @export */
      tree_sitter_parse_callback: _tree_sitter_parse_callback,
      /** @export */
      tree_sitter_progress_callback: _tree_sitter_progress_callback,
      /** @export */
      tree_sitter_query_progress_callback: _tree_sitter_query_progress_callback
    };
    var wasmExports = await createWasm();
    var ___wasm_call_ctors = wasmExports["__wasm_call_ctors"];
    var _malloc = Module["_malloc"] = wasmExports["malloc"];
    var _calloc = Module["_calloc"] = wasmExports["calloc"];
    var _realloc = Module["_realloc"] = wasmExports["realloc"];
    var _free = Module["_free"] = wasmExports["free"];
    var _memcmp = Module["_memcmp"] = wasmExports["memcmp"];
    var _ts_language_symbol_count = Module["_ts_language_symbol_count"] = wasmExports["ts_language_symbol_count"];
    var _ts_language_state_count = Module["_ts_language_state_count"] = wasmExports["ts_language_state_count"];
    var _ts_language_version = Module["_ts_language_version"] = wasmExports["ts_language_version"];
    var _ts_language_abi_version = Module["_ts_language_abi_version"] = wasmExports["ts_language_abi_version"];
    var _ts_language_metadata = Module["_ts_language_metadata"] = wasmExports["ts_language_metadata"];
    var _ts_language_name = Module["_ts_language_name"] = wasmExports["ts_language_name"];
    var _ts_language_field_count = Module["_ts_language_field_count"] = wasmExports["ts_language_field_count"];
    var _ts_language_next_state = Module["_ts_language_next_state"] = wasmExports["ts_language_next_state"];
    var _ts_language_symbol_name = Module["_ts_language_symbol_name"] = wasmExports["ts_language_symbol_name"];
    var _ts_language_symbol_for_name = Module["_ts_language_symbol_for_name"] = wasmExports["ts_language_symbol_for_name"];
    var _strncmp = Module["_strncmp"] = wasmExports["strncmp"];
    var _ts_language_symbol_type = Module["_ts_language_symbol_type"] = wasmExports["ts_language_symbol_type"];
    var _ts_language_field_name_for_id = Module["_ts_language_field_name_for_id"] = wasmExports["ts_language_field_name_for_id"];
    var _ts_lookahead_iterator_new = Module["_ts_lookahead_iterator_new"] = wasmExports["ts_lookahead_iterator_new"];
    var _ts_lookahead_iterator_delete = Module["_ts_lookahead_iterator_delete"] = wasmExports["ts_lookahead_iterator_delete"];
    var _ts_lookahead_iterator_reset_state = Module["_ts_lookahead_iterator_reset_state"] = wasmExports["ts_lookahead_iterator_reset_state"];
    var _ts_lookahead_iterator_reset = Module["_ts_lookahead_iterator_reset"] = wasmExports["ts_lookahead_iterator_reset"];
    var _ts_lookahead_iterator_next = Module["_ts_lookahead_iterator_next"] = wasmExports["ts_lookahead_iterator_next"];
    var _ts_lookahead_iterator_current_symbol = Module["_ts_lookahead_iterator_current_symbol"] = wasmExports["ts_lookahead_iterator_current_symbol"];
    var _ts_parser_delete = Module["_ts_parser_delete"] = wasmExports["ts_parser_delete"];
    var _ts_parser_reset = Module["_ts_parser_reset"] = wasmExports["ts_parser_reset"];
    var _ts_parser_set_language = Module["_ts_parser_set_language"] = wasmExports["ts_parser_set_language"];
    var _ts_parser_timeout_micros = Module["_ts_parser_timeout_micros"] = wasmExports["ts_parser_timeout_micros"];
    var _ts_parser_set_timeout_micros = Module["_ts_parser_set_timeout_micros"] = wasmExports["ts_parser_set_timeout_micros"];
    var _ts_parser_set_included_ranges = Module["_ts_parser_set_included_ranges"] = wasmExports["ts_parser_set_included_ranges"];
    var _ts_query_new = Module["_ts_query_new"] = wasmExports["ts_query_new"];
    var _ts_query_delete = Module["_ts_query_delete"] = wasmExports["ts_query_delete"];
    var _iswspace = Module["_iswspace"] = wasmExports["iswspace"];
    var _iswalnum = Module["_iswalnum"] = wasmExports["iswalnum"];
    var _ts_query_pattern_count = Module["_ts_query_pattern_count"] = wasmExports["ts_query_pattern_count"];
    var _ts_query_capture_count = Module["_ts_query_capture_count"] = wasmExports["ts_query_capture_count"];
    var _ts_query_string_count = Module["_ts_query_string_count"] = wasmExports["ts_query_string_count"];
    var _ts_query_capture_name_for_id = Module["_ts_query_capture_name_for_id"] = wasmExports["ts_query_capture_name_for_id"];
    var _ts_query_capture_quantifier_for_id = Module["_ts_query_capture_quantifier_for_id"] = wasmExports["ts_query_capture_quantifier_for_id"];
    var _ts_query_string_value_for_id = Module["_ts_query_string_value_for_id"] = wasmExports["ts_query_string_value_for_id"];
    var _ts_query_predicates_for_pattern = Module["_ts_query_predicates_for_pattern"] = wasmExports["ts_query_predicates_for_pattern"];
    var _ts_query_start_byte_for_pattern = Module["_ts_query_start_byte_for_pattern"] = wasmExports["ts_query_start_byte_for_pattern"];
    var _ts_query_end_byte_for_pattern = Module["_ts_query_end_byte_for_pattern"] = wasmExports["ts_query_end_byte_for_pattern"];
    var _ts_query_is_pattern_rooted = Module["_ts_query_is_pattern_rooted"] = wasmExports["ts_query_is_pattern_rooted"];
    var _ts_query_is_pattern_non_local = Module["_ts_query_is_pattern_non_local"] = wasmExports["ts_query_is_pattern_non_local"];
    var _ts_query_is_pattern_guaranteed_at_step = Module["_ts_query_is_pattern_guaranteed_at_step"] = wasmExports["ts_query_is_pattern_guaranteed_at_step"];
    var _ts_query_disable_capture = Module["_ts_query_disable_capture"] = wasmExports["ts_query_disable_capture"];
    var _ts_query_disable_pattern = Module["_ts_query_disable_pattern"] = wasmExports["ts_query_disable_pattern"];
    var _ts_tree_copy = Module["_ts_tree_copy"] = wasmExports["ts_tree_copy"];
    var _ts_tree_delete = Module["_ts_tree_delete"] = wasmExports["ts_tree_delete"];
    var _ts_init = Module["_ts_init"] = wasmExports["ts_init"];
    var _ts_parser_new_wasm = Module["_ts_parser_new_wasm"] = wasmExports["ts_parser_new_wasm"];
    var _ts_parser_enable_logger_wasm = Module["_ts_parser_enable_logger_wasm"] = wasmExports["ts_parser_enable_logger_wasm"];
    var _ts_parser_parse_wasm = Module["_ts_parser_parse_wasm"] = wasmExports["ts_parser_parse_wasm"];
    var _ts_parser_included_ranges_wasm = Module["_ts_parser_included_ranges_wasm"] = wasmExports["ts_parser_included_ranges_wasm"];
    var _ts_language_type_is_named_wasm = Module["_ts_language_type_is_named_wasm"] = wasmExports["ts_language_type_is_named_wasm"];
    var _ts_language_type_is_visible_wasm = Module["_ts_language_type_is_visible_wasm"] = wasmExports["ts_language_type_is_visible_wasm"];
    var _ts_language_supertypes_wasm = Module["_ts_language_supertypes_wasm"] = wasmExports["ts_language_supertypes_wasm"];
    var _ts_language_subtypes_wasm = Module["_ts_language_subtypes_wasm"] = wasmExports["ts_language_subtypes_wasm"];
    var _ts_tree_root_node_wasm = Module["_ts_tree_root_node_wasm"] = wasmExports["ts_tree_root_node_wasm"];
    var _ts_tree_root_node_with_offset_wasm = Module["_ts_tree_root_node_with_offset_wasm"] = wasmExports["ts_tree_root_node_with_offset_wasm"];
    var _ts_tree_edit_wasm = Module["_ts_tree_edit_wasm"] = wasmExports["ts_tree_edit_wasm"];
    var _ts_tree_included_ranges_wasm = Module["_ts_tree_included_ranges_wasm"] = wasmExports["ts_tree_included_ranges_wasm"];
    var _ts_tree_get_changed_ranges_wasm = Module["_ts_tree_get_changed_ranges_wasm"] = wasmExports["ts_tree_get_changed_ranges_wasm"];
    var _ts_tree_cursor_new_wasm = Module["_ts_tree_cursor_new_wasm"] = wasmExports["ts_tree_cursor_new_wasm"];
    var _ts_tree_cursor_copy_wasm = Module["_ts_tree_cursor_copy_wasm"] = wasmExports["ts_tree_cursor_copy_wasm"];
    var _ts_tree_cursor_delete_wasm = Module["_ts_tree_cursor_delete_wasm"] = wasmExports["ts_tree_cursor_delete_wasm"];
    var _ts_tree_cursor_reset_wasm = Module["_ts_tree_cursor_reset_wasm"] = wasmExports["ts_tree_cursor_reset_wasm"];
    var _ts_tree_cursor_reset_to_wasm = Module["_ts_tree_cursor_reset_to_wasm"] = wasmExports["ts_tree_cursor_reset_to_wasm"];
    var _ts_tree_cursor_goto_first_child_wasm = Module["_ts_tree_cursor_goto_first_child_wasm"] = wasmExports["ts_tree_cursor_goto_first_child_wasm"];
    var _ts_tree_cursor_goto_last_child_wasm = Module["_ts_tree_cursor_goto_last_child_wasm"] = wasmExports["ts_tree_cursor_goto_last_child_wasm"];
    var _ts_tree_cursor_goto_first_child_for_index_wasm = Module["_ts_tree_cursor_goto_first_child_for_index_wasm"] = wasmExports["ts_tree_cursor_goto_first_child_for_index_wasm"];
    var _ts_tree_cursor_goto_first_child_for_position_wasm = Module["_ts_tree_cursor_goto_first_child_for_position_wasm"] = wasmExports["ts_tree_cursor_goto_first_child_for_position_wasm"];
    var _ts_tree_cursor_goto_next_sibling_wasm = Module["_ts_tree_cursor_goto_next_sibling_wasm"] = wasmExports["ts_tree_cursor_goto_next_sibling_wasm"];
    var _ts_tree_cursor_goto_previous_sibling_wasm = Module["_ts_tree_cursor_goto_previous_sibling_wasm"] = wasmExports["ts_tree_cursor_goto_previous_sibling_wasm"];
    var _ts_tree_cursor_goto_descendant_wasm = Module["_ts_tree_cursor_goto_descendant_wasm"] = wasmExports["ts_tree_cursor_goto_descendant_wasm"];
    var _ts_tree_cursor_goto_parent_wasm = Module["_ts_tree_cursor_goto_parent_wasm"] = wasmExports["ts_tree_cursor_goto_parent_wasm"];
    var _ts_tree_cursor_current_node_type_id_wasm = Module["_ts_tree_cursor_current_node_type_id_wasm"] = wasmExports["ts_tree_cursor_current_node_type_id_wasm"];
    var _ts_tree_cursor_current_node_state_id_wasm = Module["_ts_tree_cursor_current_node_state_id_wasm"] = wasmExports["ts_tree_cursor_current_node_state_id_wasm"];
    var _ts_tree_cursor_current_node_is_named_wasm = Module["_ts_tree_cursor_current_node_is_named_wasm"] = wasmExports["ts_tree_cursor_current_node_is_named_wasm"];
    var _ts_tree_cursor_current_node_is_missing_wasm = Module["_ts_tree_cursor_current_node_is_missing_wasm"] = wasmExports["ts_tree_cursor_current_node_is_missing_wasm"];
    var _ts_tree_cursor_current_node_id_wasm = Module["_ts_tree_cursor_current_node_id_wasm"] = wasmExports["ts_tree_cursor_current_node_id_wasm"];
    var _ts_tree_cursor_start_position_wasm = Module["_ts_tree_cursor_start_position_wasm"] = wasmExports["ts_tree_cursor_start_position_wasm"];
    var _ts_tree_cursor_end_position_wasm = Module["_ts_tree_cursor_end_position_wasm"] = wasmExports["ts_tree_cursor_end_position_wasm"];
    var _ts_tree_cursor_start_index_wasm = Module["_ts_tree_cursor_start_index_wasm"] = wasmExports["ts_tree_cursor_start_index_wasm"];
    var _ts_tree_cursor_end_index_wasm = Module["_ts_tree_cursor_end_index_wasm"] = wasmExports["ts_tree_cursor_end_index_wasm"];
    var _ts_tree_cursor_current_field_id_wasm = Module["_ts_tree_cursor_current_field_id_wasm"] = wasmExports["ts_tree_cursor_current_field_id_wasm"];
    var _ts_tree_cursor_current_depth_wasm = Module["_ts_tree_cursor_current_depth_wasm"] = wasmExports["ts_tree_cursor_current_depth_wasm"];
    var _ts_tree_cursor_current_descendant_index_wasm = Module["_ts_tree_cursor_current_descendant_index_wasm"] = wasmExports["ts_tree_cursor_current_descendant_index_wasm"];
    var _ts_tree_cursor_current_node_wasm = Module["_ts_tree_cursor_current_node_wasm"] = wasmExports["ts_tree_cursor_current_node_wasm"];
    var _ts_node_symbol_wasm = Module["_ts_node_symbol_wasm"] = wasmExports["ts_node_symbol_wasm"];
    var _ts_node_field_name_for_child_wasm = Module["_ts_node_field_name_for_child_wasm"] = wasmExports["ts_node_field_name_for_child_wasm"];
    var _ts_node_field_name_for_named_child_wasm = Module["_ts_node_field_name_for_named_child_wasm"] = wasmExports["ts_node_field_name_for_named_child_wasm"];
    var _ts_node_children_by_field_id_wasm = Module["_ts_node_children_by_field_id_wasm"] = wasmExports["ts_node_children_by_field_id_wasm"];
    var _ts_node_first_child_for_byte_wasm = Module["_ts_node_first_child_for_byte_wasm"] = wasmExports["ts_node_first_child_for_byte_wasm"];
    var _ts_node_first_named_child_for_byte_wasm = Module["_ts_node_first_named_child_for_byte_wasm"] = wasmExports["ts_node_first_named_child_for_byte_wasm"];
    var _ts_node_grammar_symbol_wasm = Module["_ts_node_grammar_symbol_wasm"] = wasmExports["ts_node_grammar_symbol_wasm"];
    var _ts_node_child_count_wasm = Module["_ts_node_child_count_wasm"] = wasmExports["ts_node_child_count_wasm"];
    var _ts_node_named_child_count_wasm = Module["_ts_node_named_child_count_wasm"] = wasmExports["ts_node_named_child_count_wasm"];
    var _ts_node_child_wasm = Module["_ts_node_child_wasm"] = wasmExports["ts_node_child_wasm"];
    var _ts_node_named_child_wasm = Module["_ts_node_named_child_wasm"] = wasmExports["ts_node_named_child_wasm"];
    var _ts_node_child_by_field_id_wasm = Module["_ts_node_child_by_field_id_wasm"] = wasmExports["ts_node_child_by_field_id_wasm"];
    var _ts_node_next_sibling_wasm = Module["_ts_node_next_sibling_wasm"] = wasmExports["ts_node_next_sibling_wasm"];
    var _ts_node_prev_sibling_wasm = Module["_ts_node_prev_sibling_wasm"] = wasmExports["ts_node_prev_sibling_wasm"];
    var _ts_node_next_named_sibling_wasm = Module["_ts_node_next_named_sibling_wasm"] = wasmExports["ts_node_next_named_sibling_wasm"];
    var _ts_node_prev_named_sibling_wasm = Module["_ts_node_prev_named_sibling_wasm"] = wasmExports["ts_node_prev_named_sibling_wasm"];
    var _ts_node_descendant_count_wasm = Module["_ts_node_descendant_count_wasm"] = wasmExports["ts_node_descendant_count_wasm"];
    var _ts_node_parent_wasm = Module["_ts_node_parent_wasm"] = wasmExports["ts_node_parent_wasm"];
    var _ts_node_child_with_descendant_wasm = Module["_ts_node_child_with_descendant_wasm"] = wasmExports["ts_node_child_with_descendant_wasm"];
    var _ts_node_descendant_for_index_wasm = Module["_ts_node_descendant_for_index_wasm"] = wasmExports["ts_node_descendant_for_index_wasm"];
    var _ts_node_named_descendant_for_index_wasm = Module["_ts_node_named_descendant_for_index_wasm"] = wasmExports["ts_node_named_descendant_for_index_wasm"];
    var _ts_node_descendant_for_position_wasm = Module["_ts_node_descendant_for_position_wasm"] = wasmExports["ts_node_descendant_for_position_wasm"];
    var _ts_node_named_descendant_for_position_wasm = Module["_ts_node_named_descendant_for_position_wasm"] = wasmExports["ts_node_named_descendant_for_position_wasm"];
    var _ts_node_start_point_wasm = Module["_ts_node_start_point_wasm"] = wasmExports["ts_node_start_point_wasm"];
    var _ts_node_end_point_wasm = Module["_ts_node_end_point_wasm"] = wasmExports["ts_node_end_point_wasm"];
    var _ts_node_start_index_wasm = Module["_ts_node_start_index_wasm"] = wasmExports["ts_node_start_index_wasm"];
    var _ts_node_end_index_wasm = Module["_ts_node_end_index_wasm"] = wasmExports["ts_node_end_index_wasm"];
    var _ts_node_to_string_wasm = Module["_ts_node_to_string_wasm"] = wasmExports["ts_node_to_string_wasm"];
    var _ts_node_children_wasm = Module["_ts_node_children_wasm"] = wasmExports["ts_node_children_wasm"];
    var _ts_node_named_children_wasm = Module["_ts_node_named_children_wasm"] = wasmExports["ts_node_named_children_wasm"];
    var _ts_node_descendants_of_type_wasm = Module["_ts_node_descendants_of_type_wasm"] = wasmExports["ts_node_descendants_of_type_wasm"];
    var _ts_node_is_named_wasm = Module["_ts_node_is_named_wasm"] = wasmExports["ts_node_is_named_wasm"];
    var _ts_node_has_changes_wasm = Module["_ts_node_has_changes_wasm"] = wasmExports["ts_node_has_changes_wasm"];
    var _ts_node_has_error_wasm = Module["_ts_node_has_error_wasm"] = wasmExports["ts_node_has_error_wasm"];
    var _ts_node_is_error_wasm = Module["_ts_node_is_error_wasm"] = wasmExports["ts_node_is_error_wasm"];
    var _ts_node_is_missing_wasm = Module["_ts_node_is_missing_wasm"] = wasmExports["ts_node_is_missing_wasm"];
    var _ts_node_is_extra_wasm = Module["_ts_node_is_extra_wasm"] = wasmExports["ts_node_is_extra_wasm"];
    var _ts_node_parse_state_wasm = Module["_ts_node_parse_state_wasm"] = wasmExports["ts_node_parse_state_wasm"];
    var _ts_node_next_parse_state_wasm = Module["_ts_node_next_parse_state_wasm"] = wasmExports["ts_node_next_parse_state_wasm"];
    var _ts_query_matches_wasm = Module["_ts_query_matches_wasm"] = wasmExports["ts_query_matches_wasm"];
    var _ts_query_captures_wasm = Module["_ts_query_captures_wasm"] = wasmExports["ts_query_captures_wasm"];
    var _memset = Module["_memset"] = wasmExports["memset"];
    var _memcpy = Module["_memcpy"] = wasmExports["memcpy"];
    var _memmove = Module["_memmove"] = wasmExports["memmove"];
    var _iswalpha = Module["_iswalpha"] = wasmExports["iswalpha"];
    var _iswblank = Module["_iswblank"] = wasmExports["iswblank"];
    var _iswdigit = Module["_iswdigit"] = wasmExports["iswdigit"];
    var _iswlower = Module["_iswlower"] = wasmExports["iswlower"];
    var _iswupper = Module["_iswupper"] = wasmExports["iswupper"];
    var _iswxdigit = Module["_iswxdigit"] = wasmExports["iswxdigit"];
    var _memchr = Module["_memchr"] = wasmExports["memchr"];
    var _strlen = Module["_strlen"] = wasmExports["strlen"];
    var _strcmp = Module["_strcmp"] = wasmExports["strcmp"];
    var _strncat = Module["_strncat"] = wasmExports["strncat"];
    var _strncpy = Module["_strncpy"] = wasmExports["strncpy"];
    var _towlower = Module["_towlower"] = wasmExports["towlower"];
    var _towupper = Module["_towupper"] = wasmExports["towupper"];
    var _setThrew = wasmExports["setThrew"];
    var __emscripten_stack_restore = wasmExports["_emscripten_stack_restore"];
    var __emscripten_stack_alloc = wasmExports["_emscripten_stack_alloc"];
    var _emscripten_stack_get_current = wasmExports["emscripten_stack_get_current"];
    var ___wasm_apply_data_relocs = wasmExports["__wasm_apply_data_relocs"];
    Module["setValue"] = setValue;
    Module["getValue"] = getValue;
    Module["UTF8ToString"] = UTF8ToString;
    Module["stringToUTF8"] = stringToUTF8;
    Module["lengthBytesUTF8"] = lengthBytesUTF8;
    Module["AsciiToString"] = AsciiToString;
    Module["stringToUTF16"] = stringToUTF16;
    Module["loadWebAssemblyModule"] = loadWebAssemblyModule;
    function callMain(args2 = []) {
      var entryFunction = resolveGlobalSymbol("main").sym;
      if (!entryFunction) return;
      args2.unshift(thisProgram);
      var argc = args2.length;
      var argv = stackAlloc((argc + 1) * 4);
      var argv_ptr = argv;
      args2.forEach((arg) => {
        LE_HEAP_STORE_U32((argv_ptr >> 2) * 4, stringToUTF8OnStack(arg));
        argv_ptr += 4;
      });
      LE_HEAP_STORE_U32((argv_ptr >> 2) * 4, 0);
      try {
        var ret = entryFunction(argc, argv);
        exitJS(
          ret,
          /* implicit = */
          true
        );
        return ret;
      } catch (e) {
        return handleException(e);
      }
    }
    __name(callMain, "callMain");
    function run(args2 = arguments_) {
      if (runDependencies > 0) {
        dependenciesFulfilled = run;
        return;
      }
      preRun();
      if (runDependencies > 0) {
        dependenciesFulfilled = run;
        return;
      }
      function doRun() {
        Module["calledRun"] = true;
        if (ABORT) return;
        initRuntime();
        preMain();
        readyPromiseResolve(Module);
        Module["onRuntimeInitialized"]?.();
        var noInitialRun = Module["noInitialRun"];
        if (!noInitialRun) callMain(args2);
        postRun();
      }
      __name(doRun, "doRun");
      if (Module["setStatus"]) {
        Module["setStatus"]("Running...");
        setTimeout(() => {
          setTimeout(() => Module["setStatus"](""), 1);
          doRun();
        }, 1);
      } else {
        doRun();
      }
    }
    __name(run, "run");
    if (Module["preInit"]) {
      if (typeof Module["preInit"] == "function") Module["preInit"] = [Module["preInit"]];
      while (Module["preInit"].length > 0) {
        Module["preInit"].pop()();
      }
    }
    run();
    moduleRtn = readyPromise;
    return moduleRtn;
  };
})();
var tree_sitter_default = Module2;
var Module3 = null;
async function initializeBinding(moduleOptions) {
  if (!Module3) {
    Module3 = await tree_sitter_default(moduleOptions);
  }
  return Module3;
}
__name(initializeBinding, "initializeBinding");
function checkModule() {
  return !!Module3;
}
__name(checkModule, "checkModule");
var TRANSFER_BUFFER;
var LANGUAGE_VERSION;
var MIN_COMPATIBLE_VERSION;
var Parser = class {
  static {
    __name(this, "Parser");
  }
  /** @internal */
  [0] = 0;
  // Internal handle for WASM
  /** @internal */
  [1] = 0;
  // Internal handle for WASM
  /** @internal */
  logCallback = null;
  /** The parser's current language. */
  language = null;
  /**
   * This must always be called before creating a Parser.
   *
   * You can optionally pass in options to configure the WASM module, the most common
   * one being `locateFile` to help the module find the `.wasm` file.
   */
  static async init(moduleOptions) {
    setModule(await initializeBinding(moduleOptions));
    TRANSFER_BUFFER = C._ts_init();
    LANGUAGE_VERSION = C.getValue(TRANSFER_BUFFER, "i32");
    MIN_COMPATIBLE_VERSION = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
  }
  /**
   * Create a new parser.
   */
  constructor() {
    this.initialize();
  }
  /** @internal */
  initialize() {
    if (!checkModule()) {
      throw new Error("cannot construct a Parser before calling `init()`");
    }
    C._ts_parser_new_wasm();
    this[0] = C.getValue(TRANSFER_BUFFER, "i32");
    this[1] = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
  }
  /** Delete the parser, freeing its resources. */
  delete() {
    C._ts_parser_delete(this[0]);
    C._free(this[1]);
    this[0] = 0;
    this[1] = 0;
  }
  /**
   * Set the language that the parser should use for parsing.
   *
   * If the language was not successfully assigned, an error will be thrown.
   * This happens if the language was generated with an incompatible
   * version of the Tree-sitter CLI. Check the language's version using
   * {@link Language#version} and compare it to this library's
   * {@link LANGUAGE_VERSION} and {@link MIN_COMPATIBLE_VERSION} constants.
   */
  setLanguage(language) {
    let address;
    if (!language) {
      address = 0;
      this.language = null;
    } else if (language.constructor === Language) {
      address = language[0];
      const version = C._ts_language_version(address);
      if (version < MIN_COMPATIBLE_VERSION || LANGUAGE_VERSION < version) {
        throw new Error(
          `Incompatible language version ${version}. Compatibility range ${MIN_COMPATIBLE_VERSION} through ${LANGUAGE_VERSION}.`
        );
      }
      this.language = language;
    } else {
      throw new Error("Argument must be a Language");
    }
    C._ts_parser_set_language(this[0], address);
    return this;
  }
  /**
   * Parse a slice of UTF8 text.
   *
   * @param {string | ParseCallback} callback - The UTF8-encoded text to parse or a callback function.
   *
   * @param {Tree | null} [oldTree] - A previous syntax tree parsed from the same document. If the text of the
   *   document has changed since `oldTree` was created, then you must edit `oldTree` to match
   *   the new text using {@link Tree#edit}.
   *
   * @param {ParseOptions} [options] - Options for parsing the text.
   *  This can be used to set the included ranges, or a progress callback.
   *
   * @returns {Tree | null} A {@link Tree} if parsing succeeded, or `null` if:
   *  - The parser has not yet had a language assigned with {@link Parser#setLanguage}.
   *  - The progress callback returned true.
   */
  parse(callback, oldTree, options) {
    if (typeof callback === "string") {
      C.currentParseCallback = (index) => callback.slice(index);
    } else if (typeof callback === "function") {
      C.currentParseCallback = callback;
    } else {
      throw new Error("Argument must be a string or a function");
    }
    if (options?.progressCallback) {
      C.currentProgressCallback = options.progressCallback;
    } else {
      C.currentProgressCallback = null;
    }
    if (this.logCallback) {
      C.currentLogCallback = this.logCallback;
      C._ts_parser_enable_logger_wasm(this[0], 1);
    } else {
      C.currentLogCallback = null;
      C._ts_parser_enable_logger_wasm(this[0], 0);
    }
    let rangeCount = 0;
    let rangeAddress = 0;
    if (options?.includedRanges) {
      rangeCount = options.includedRanges.length;
      rangeAddress = C._calloc(rangeCount, SIZE_OF_RANGE);
      let address = rangeAddress;
      for (let i2 = 0; i2 < rangeCount; i2++) {
        marshalRange(address, options.includedRanges[i2]);
        address += SIZE_OF_RANGE;
      }
    }
    const treeAddress = C._ts_parser_parse_wasm(
      this[0],
      this[1],
      oldTree ? oldTree[0] : 0,
      rangeAddress,
      rangeCount
    );
    if (!treeAddress) {
      C.currentParseCallback = null;
      C.currentLogCallback = null;
      C.currentProgressCallback = null;
      return null;
    }
    if (!this.language) {
      throw new Error("Parser must have a language to parse");
    }
    const result = new Tree(INTERNAL, treeAddress, this.language, C.currentParseCallback);
    C.currentParseCallback = null;
    C.currentLogCallback = null;
    C.currentProgressCallback = null;
    return result;
  }
  /**
   * Instruct the parser to start the next parse from the beginning.
   *
   * If the parser previously failed because of a timeout, cancellation,
   * or callback, then by default, it will resume where it left off on the
   * next call to {@link Parser#parse} or other parsing functions.
   * If you don't want to resume, and instead intend to use this parser to
   * parse some other document, you must call `reset` first.
   */
  reset() {
    C._ts_parser_reset(this[0]);
  }
  /** Get the ranges of text that the parser will include when parsing. */
  getIncludedRanges() {
    C._ts_parser_included_ranges_wasm(this[0]);
    const count = C.getValue(TRANSFER_BUFFER, "i32");
    const buffer = C.getValue(TRANSFER_BUFFER + SIZE_OF_INT, "i32");
    const result = new Array(count);
    if (count > 0) {
      let address = buffer;
      for (let i2 = 0; i2 < count; i2++) {
        result[i2] = unmarshalRange(address);
        address += SIZE_OF_RANGE;
      }
      C._free(buffer);
    }
    return result;
  }
  /**
   * @deprecated since version 0.25.0, prefer passing a progress callback to {@link Parser#parse}
   *
   * Get the duration in microseconds that parsing is allowed to take.
   *
   * This is set via {@link Parser#setTimeoutMicros}.
   */
  getTimeoutMicros() {
    return C._ts_parser_timeout_micros(this[0]);
  }
  /**
   * @deprecated since version 0.25.0, prefer passing a progress callback to {@link Parser#parse}
   *
   * Set the maximum duration in microseconds that parsing should be allowed
   * to take before halting.
   *
   * If parsing takes longer than this, it will halt early, returning `null`.
   * See {@link Parser#parse} for more information.
   */
  setTimeoutMicros(timeout) {
    C._ts_parser_set_timeout_micros(this[0], 0, timeout);
  }
  /** Set the logging callback that a parser should use during parsing. */
  setLogger(callback) {
    if (!callback) {
      this.logCallback = null;
    } else if (typeof callback !== "function") {
      throw new Error("Logger callback must be a function");
    } else {
      this.logCallback = callback;
    }
    return this;
  }
  /** Get the parser's current logger. */
  getLogger() {
    return this.logCallback;
  }
};

// src/service/ast.ts
var EXT_TO_GRAMMAR = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python",
  ".go": "go",
  ".rs": "rust",
  ".java": "java"
};
var GRAMMAR_FILENAMES = {
  typescript: "tree-sitter-typescript.wasm",
  tsx: "tree-sitter-tsx.wasm",
  javascript: "tree-sitter-javascript.wasm",
  python: "tree-sitter-python.wasm",
  go: "tree-sitter-go.wasm",
  rust: "tree-sitter-rust.wasm",
  java: "tree-sitter-java.wasm"
};
var HUNK_HEADER_RE = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@(.*)$/;
var parserInitPromise = null;
var languageCache = /* @__PURE__ */ new Map();
function findCoreWasmPath() {
  const here = path3.dirname(fileURLToPath(import.meta.url));
  const bundled = path3.join(here, "wasm", "tree-sitter.wasm");
  if (fs4.existsSync(bundled)) return bundled;
  const repoRoot = path3.resolve(here, "../..");
  const nodeMod = path3.join(repoRoot, "node_modules/web-tree-sitter/tree-sitter.wasm");
  if (fs4.existsSync(nodeMod)) return nodeMod;
  throw new Error("Could not locate tree-sitter.wasm");
}
function findGrammarWasmPath(grammar) {
  const filename = GRAMMAR_FILENAMES[grammar];
  const here = path3.dirname(fileURLToPath(import.meta.url));
  const bundled = path3.join(here, "wasm", filename);
  if (fs4.existsSync(bundled)) return bundled;
  const repoRoot = path3.resolve(here, "../..");
  const nodeMod = path3.join(repoRoot, "node_modules/@vscode/tree-sitter-wasm/wasm", filename);
  if (fs4.existsSync(nodeMod)) return nodeMod;
  throw new Error(`Could not locate grammar WASM "${filename}"`);
}
async function ensureTreeSitterReady() {
  if (!parserInitPromise) {
    parserInitPromise = Parser.init({
      locateFile: () => findCoreWasmPath()
    }).catch((err2) => {
      parserInitPromise = null;
      throw err2;
    });
  }
  await parserInitPromise;
}
async function loadGrammar(grammar) {
  await ensureTreeSitterReady();
  let pending = languageCache.get(grammar);
  if (!pending) {
    pending = Language.load(findGrammarWasmPath(grammar)).catch((err2) => {
      languageCache.delete(grammar);
      throw err2;
    });
    languageCache.set(grammar, pending);
  }
  return await pending;
}
function parseDiffHunkRanges(rawDiff) {
  const ranges = [];
  if (!rawDiff) return ranges;
  for (const line of rawDiff.split("\n")) {
    const match = line.match(HUNK_HEADER_RE);
    if (!match) continue;
    const startLine = Number.parseInt(match[1] ?? "1", 10);
    const countRaw = match[2];
    const count = countRaw !== void 0 ? Number.parseInt(countRaw, 10) : 1;
    const endLine = startLine + Math.max(1, count) - 1;
    const headerContext = match[3]?.trim() || void 0;
    ranges.push({ startLine, endLine, headerContext });
  }
  return ranges;
}
function extractSymbolForNode(node, enclosingClass) {
  const type = node.type;
  if (type === "class_declaration" || type === "class_definition" || type === "struct_item") {
    const name2 = node.childForFieldName("name")?.text;
    if (!name2) return null;
    return {
      symbol: name2,
      kind: type === "struct_item" ? "struct" : "class",
      nextClass: name2
    };
  }
  if (type === "enum_declaration" || type === "enum_item") {
    const name2 = node.childForFieldName("name")?.text;
    if (!name2) return null;
    return { symbol: name2, kind: "enum", nextClass: name2 };
  }
  if (type === "interface_declaration" || type === "trait_item") {
    const name2 = node.childForFieldName("name")?.text;
    return name2 ? {
      symbol: name2,
      kind: type === "trait_item" ? "trait" : "interface",
      nextClass: type === "trait_item" ? name2 : enclosingClass
    } : null;
  }
  if (type === "impl_item") {
    const implType = node.childForFieldName("type")?.text;
    return implType ? { symbol: `impl ${implType}`, kind: "impl", nextClass: implType } : null;
  }
  if (type === "type_alias_declaration" || type === "type_spec") {
    const name2 = node.childForFieldName("name")?.text;
    return name2 ? { symbol: name2, kind: "type", nextClass: enclosingClass } : null;
  }
  if (type === "function_declaration" || type === "function_definition" || type === "function_item") {
    const name2 = node.childForFieldName("name")?.text;
    if (!name2) return null;
    const qualified = enclosingClass ? `${enclosingClass}.${name2}` : name2;
    return {
      symbol: qualified,
      kind: enclosingClass ? "method" : "function",
      nextClass: enclosingClass
    };
  }
  if (type === "method_definition" || type === "method_declaration" || type === "constructor_declaration") {
    const name2 = node.childForFieldName("name")?.text;
    if (!name2) return null;
    const receiverType = node.childForFieldName("receiver")?.text?.replace(/^\(\s*\w+\s+\*?([^\s)]+)\s*\)$/, "$1") || null;
    const prefix = enclosingClass || receiverType;
    return {
      symbol: prefix ? `${prefix}.${name2}` : name2,
      kind: type === "constructor_declaration" ? "constructor" : "method",
      nextClass: enclosingClass
    };
  }
  if (type === "variable_declarator") {
    const nameNode = node.childForFieldName("name");
    const valueNode = node.childForFieldName("value");
    if (nameNode && valueNode && (valueNode.type === "arrow_function" || valueNode.type === "function_expression")) {
      return {
        symbol: nameNode.text,
        kind: "function",
        nextClass: enclosingClass
      };
    }
  }
  return null;
}
function collectAstSymbols(root) {
  const spans = [];
  function walk(node, enclosingClass) {
    const extracted = extractSymbolForNode(node, enclosingClass);
    const childClass = extracted?.nextClass ?? enclosingClass;
    if (extracted) {
      spans.push({
        symbol: extracted.symbol,
        kind: extracted.kind,
        startLine: node.startPosition.row + 1,
        endLine: Math.max(node.startPosition.row + 1, node.endPosition.row + 1)
      });
    }
    for (const child of node.namedChildren) {
      if (child) walk(child, childClass);
    }
  }
  walk(root, null);
  return spans;
}
function pickInnermostSymbols(spans, hunk) {
  const overlapping = spans.filter(
    (s) => s.startLine <= hunk.endLine && s.endLine >= hunk.startLine
  );
  if (overlapping.length <= 1) return overlapping;
  return overlapping.filter(
    (candidate) => !overlapping.some(
      (other) => other !== candidate && other.startLine >= candidate.startLine && other.endLine <= candidate.endLine && (other.startLine > candidate.startLine || other.endLine < candidate.endLine)
    )
  );
}
var HEURISTIC_DECL_RE = /\b(?:function|def|fn|func|fun|class|struct|interface|enum|trait|protocol|module|record|type)\s+([A-Za-z_][A-Za-z0-9_]*)/;
var HEURISTIC_METHOD_CALL_RE = /([A-Za-z_][A-Za-z0-9_]*)(?:<[^>()\n]{1,64}>)?\s*\(/;
var CONTROL_PREFIXES = /* @__PURE__ */ new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "throw",
  "new",
  "using",
  "import",
  "await",
  "assert",
  "else"
]);
function extractHeuristicSymbol(line) {
  const declMatch = line.match(HEURISTIC_DECL_RE);
  if (declMatch?.[1]) return declMatch[1];
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*") || trimmed.endsWith(";")) {
    return null;
  }
  const firstWord = trimmed.split(/[\s(]/, 1)[0] ?? "";
  if (CONTROL_PREFIXES.has(firstWord)) return null;
  const sigMatch = trimmed.match(HEURISTIC_METHOD_CALL_RE);
  if (sigMatch?.[1] && !CONTROL_PREFIXES.has(sigMatch[1])) {
    return sigMatch[1];
  }
  return null;
}
function heuristicSymbolsForHunks(sourceText, hunks) {
  const results = [];
  const lines = sourceText ? sourceText.split(/\r?\n/) : [];
  for (const hunk of hunks) {
    let symbol = null;
    let kind = "symbol";
    if (hunk.headerContext) {
      const extracted = extractHeuristicSymbol(hunk.headerContext);
      if (extracted) {
        symbol = extracted;
      } else {
        const compact = hunk.headerContext.replace(/\s+/g, " ").slice(0, 48);
        if (compact) symbol = compact;
      }
    }
    if (!symbol && lines.length > 0) {
      const searchStart = Math.max(0, hunk.startLine - 1);
      for (let i2 = searchStart; i2 >= Math.max(0, searchStart - 25); i2--) {
        const extracted = lines[i2] ? extractHeuristicSymbol(lines[i2]) : null;
        if (extracted) {
          symbol = extracted;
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
        source: "heuristic"
      });
    }
  }
  return deduplicateSymbols(results);
}
function deduplicateSymbols(symbols) {
  const seen = /* @__PURE__ */ new Set();
  const deduped = [];
  for (const sym of symbols) {
    const key = `${sym.symbol}:${sym.startLine}:${sym.endLine}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(sym);
  }
  return deduped;
}
async function mapDiffHunksToSymbols(projectDir, relPath, rawDiff) {
  const hunks = parseDiffHunkRanges(rawDiff);
  if (hunks.length === 0) return [];
  let sourceText = null;
  try {
    sourceText = readSafeProjectFile(projectDir, relPath);
  } catch {
    sourceText = null;
  }
  const ext = path3.extname(relPath).toLowerCase();
  const grammar = EXT_TO_GRAMMAR[ext];
  if (!grammar || sourceText === null) {
    return heuristicSymbolsForHunks(sourceText, hunks);
  }
  let parser = null;
  let tree = null;
  try {
    const language = await loadGrammar(grammar);
    parser = new Parser();
    parser.setLanguage(language);
    tree = parser.parse(sourceText);
    if (!tree) {
      return heuristicSymbolsForHunks(sourceText, hunks);
    }
    const spans = collectAstSymbols(tree.rootNode);
    const mapped = [];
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
          source: "tree-sitter"
        });
      }
    }
    return mapped.length > 0 ? deduplicateSymbols(mapped) : heuristicSymbolsForHunks(sourceText, hunks);
  } catch {
    return heuristicSymbolsForHunks(sourceText, hunks);
  } finally {
    tree?.delete();
    parser?.delete();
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
    const parts2 = line.split(/\s+/);
    const pattern = parts2[0];
    if (!pattern || parts2.length < 2) continue;
    let generated;
    let vendored;
    for (const token of parts2.slice(1)) {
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
async function getWorkspaceChangeStatus(projectDir, existingHeadShas) {
  const { baseRef, headRef, headSha, entries } = await getDiffStatSummary(projectDir);
  const gitAttributes = loadGitAttributeOverrides(projectDir);
  let logicFiles = 0;
  let totalAdditions = 0;
  let totalDeletions = 0;
  for (const entry of entries) {
    const normalizedPath = normalizeRelPath(entry.filePath);
    const { category } = classifyFilePath(normalizedPath, gitAttributes);
    if (category === "logic") {
      logicFiles += 1;
    }
    totalAdditions += entry.additions;
    totalDeletions += entry.deletions;
  }
  return {
    baseRef,
    headRef,
    ...headSha ? { headSha } : {},
    totalFiles: entries.length,
    logicFiles,
    totalAdditions,
    totalDeletions,
    hasFreshReview: Boolean(headSha && existingHeadShas.has(headSha.toLowerCase()))
  };
}

// src/service/main.ts
var MAX_BODY_BYTES = 1024 * 1024;
var MAX_WATCHERS = 16;
var WATCH_DEBOUNCE_MS = 200;
var serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
var port = Number.parseInt(process.env.OPENCHAMBER_SERVICE_PORT ?? process.env.PORT ?? "0", 10) || 0;
var storeWatchers = /* @__PURE__ */ new Map();
function closeWatcherEntry(entry) {
  if (entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }
  try {
    entry.watcher.close();
  } catch {
  }
}
function emitRefreshBestEffort(projectDir) {
  if (!process.env.OPENCHAMBER_HOST_CALLBACK_URL) return;
  try {
    const host = createServiceHost({ env: process.env });
    void host.emit("whiteboard:refresh", { directory: projectDir }).catch(() => {
    });
  } catch {
  }
}
function watchProjectStore(projectDir) {
  const normalized = path4.resolve(projectDir);
  if (storeWatchers.has(normalized)) return;
  if (storeWatchers.size >= MAX_WATCHERS) {
    const oldestKey = storeWatchers.keys().next().value;
    if (oldestKey) {
      const oldest = storeWatchers.get(oldestKey);
      if (oldest) closeWatcherEntry(oldest);
      storeWatchers.delete(oldestKey);
    }
  }
  const storeDir = getProjectStoreDir(normalized);
  try {
    fs5.mkdirSync(storeDir, { recursive: true });
    const entry = {
      timer: null,
      watcher: fs5.watch(storeDir, { persistent: false }, (_eventType, filename) => {
        const name2 = typeof filename === "string" ? filename : null;
        if (name2 && (name2.endsWith(".tmp") || !name2.endsWith(".json"))) {
          return;
        }
        if (entry.timer) clearTimeout(entry.timer);
        entry.timer = setTimeout(() => {
          entry.timer = null;
          emitRefreshBestEffort(normalized);
        }, WATCH_DEBOUNCE_MS);
      })
    };
    entry.watcher.on("error", () => {
      closeWatcherEntry(entry);
      storeWatchers.delete(normalized);
    });
    storeWatchers.set(normalized, entry);
  } catch {
  }
}
function sendJson(res, status, payload) {
  const body2 = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body2),
    "Cache-Control": "no-store"
  });
  res.end(body2);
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
        reject(new BadRequestError("Request body too large.", "BODY_TOO_LARGE"));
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
    throw new BadRequestError('Missing required "dir" query parameter.', "DIR_REQUIRED");
  }
  return path4.resolve(raw);
}
function requireExistingDir(projectDir) {
  if (!fs5.existsSync(projectDir) || !fs5.statSync(projectDir).isDirectory()) {
    throw new NotFoundError(`Project directory not found: ${projectDir}`, "PROJECT_DIR_NOT_FOUND", { projectDir });
  }
}
function parseOptionalInt(value) {
  if (value === null || value.trim() === "") return void 0;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestError(`Invalid integer parameter "${value}".`, "INVALID_INTEGER_PARAM", { value });
  }
  return parsed;
}
function parseOptionalTagQuery(url) {
  const raw = url.searchParams.get("tag");
  if (raw === null || raw.trim() === "") return void 0;
  const normalized = normalizeTag(raw);
  if (!normalized) {
    throw new BadRequestError(`Invalid tag "${raw}".`, "INVALID_TAGS");
  }
  return normalized;
}
async function computeEnrichedDiff(projectDir, baseRef, headRef, overrides, fileFilter) {
  const parsedFiles = await getReviewDiff(projectDir, baseRef, headRef, fileFilter);
  const gitAttributes = loadGitAttributeOverrides(projectDir);
  const files = buildClassifiedDiffs(parsedFiles, overrides, gitAttributes);
  await Promise.all(
    files.map(async (file) => {
      if (file.status === "deleted") return;
      if (file.category !== "logic" && file.category !== "test") return;
      try {
        const symbols = await mapDiffHunksToSymbols(projectDir, file.filePath, file.rawDiff);
        if (symbols.length > 0) {
          file.hunkSymbols = symbols;
        }
      } catch {
      }
    })
  );
  return files;
}
function parseJsonBody(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestError("Request body must be valid JSON.", "BODY_INVALID_JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BadRequestError("Request body must be a JSON object.", "BODY_NOT_OBJECT");
  }
  return parsed;
}
var VALID_DIAGRAM_TYPES = /* @__PURE__ */ new Set(["architecture", "sequence", "er"]);
var VALID_NODE_KINDS = /* @__PURE__ */ new Set([
  "service",
  "component",
  "database",
  "actor",
  "function",
  "entity"
]);
var VALID_CHANGE_STATUS = /* @__PURE__ */ new Set(["added", "modified", "deleted", "unchanged"]);
var VALID_CALLOUT_SEVERITIES = /* @__PURE__ */ new Set([
  "info",
  "warning",
  "breaking",
  "security"
]);
function boundedString(value, maxLen) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}
function isSafeRelFilePath(raw) {
  if (!raw || raw.includes("\0") || path4.isAbsolute(raw)) return false;
  if (raw.startsWith("/") || raw.startsWith("\\")) return false;
  const segments = raw.split(/[\\/]/);
  return !segments.includes("..");
}
function sanitizeIncomingAnchor(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const obj = raw;
  const rawPath = boundedString(obj.filePath, 512);
  if (!rawPath || !isSafeRelFilePath(rawPath)) return void 0;
  const filePath = normalizeRelPath(rawPath);
  if (!filePath || !isSafeRelFilePath(filePath)) return void 0;
  if (typeof obj.startLine !== "number" || !Number.isFinite(obj.startLine)) return void 0;
  const startLine = Math.floor(obj.startLine);
  if (startLine < 1) return void 0;
  let endLine;
  if (typeof obj.endLine === "number" && Number.isFinite(obj.endLine)) {
    const candidate = Math.floor(obj.endLine);
    if (candidate >= startLine) endLine = candidate;
  }
  const symbol = boundedString(obj.symbol, 160) || void 0;
  return {
    filePath,
    startLine,
    ...endLine ? { endLine } : {},
    ...symbol ? { symbol } : {}
  };
}
function sanitizeIncomingDiagrams(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  for (let dIdx = 0; dIdx < raw.length && result.length < 24; dIdx++) {
    const item = raw[dIdx];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const dObj = item;
    const title = boundedString(dObj.title, 160);
    if (!title) continue;
    const rawType = typeof dObj.type === "string" ? dObj.type.trim().toLowerCase() : "architecture";
    const type = VALID_DIAGRAM_TYPES.has(rawType) ? rawType : "architecture";
    const id = boundedString(dObj.id, 80) || `diagram-${dIdx + 1}`;
    const nodes = [];
    const nodeIds = /* @__PURE__ */ new Set();
    if (Array.isArray(dObj.nodes)) {
      for (const rawNode of dObj.nodes) {
        if (nodes.length >= 200) break;
        if (!rawNode || typeof rawNode !== "object" || Array.isArray(rawNode)) continue;
        const nObj = rawNode;
        const nodeId = boundedString(nObj.id, 80);
        const label = boundedString(nObj.label, 160);
        if (!nodeId || !label || nodeIds.has(nodeId)) continue;
        const rawKind = typeof nObj.kind === "string" ? nObj.kind.trim().toLowerCase() : "component";
        const kind = VALID_NODE_KINDS.has(rawKind) ? rawKind : "component";
        const summary = boundedString(nObj.summary, 600) || label;
        const rawStatus = typeof nObj.changeStatus === "string" ? nObj.changeStatus.trim().toLowerCase() : "";
        const changeStatus = VALID_CHANGE_STATUS.has(rawStatus) ? rawStatus : void 0;
        const anchor = sanitizeIncomingAnchor(nObj.anchor);
        nodeIds.add(nodeId);
        nodes.push({
          id: nodeId,
          label,
          kind,
          summary,
          ...anchor ? { anchor } : {},
          ...changeStatus ? { changeStatus } : {}
        });
      }
    }
    if (nodes.length === 0) continue;
    const edges = [];
    const edgeIds = /* @__PURE__ */ new Set();
    if (Array.isArray(dObj.edges)) {
      for (let eIdx = 0; eIdx < dObj.edges.length && edges.length < 400; eIdx++) {
        const rawEdge = dObj.edges[eIdx];
        if (!rawEdge || typeof rawEdge !== "object" || Array.isArray(rawEdge)) continue;
        const eObj = rawEdge;
        const source = boundedString(eObj.source, 80);
        const target = boundedString(eObj.target, 80);
        if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target)) continue;
        let edgeId = boundedString(eObj.id, 80) || `edge-${eIdx + 1}`;
        if (edgeIds.has(edgeId)) edgeId = `${edgeId}-${eIdx + 1}`;
        edgeIds.add(edgeId);
        const label = boundedString(eObj.label, 120) || void 0;
        const order = typeof eObj.order === "number" && Number.isFinite(eObj.order) && eObj.order >= 1 ? Math.floor(eObj.order) : void 0;
        const anchor = sanitizeIncomingAnchor(eObj.anchor);
        edges.push({
          id: edgeId,
          source,
          target,
          ...label ? { label } : {},
          ...order ? { order } : {},
          ...anchor ? { anchor } : {}
        });
      }
    }
    result.push({ id, title, type, nodes, edges });
  }
  return result;
}
function sanitizeIncomingDecisions(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  for (let i2 = 0; i2 < raw.length && result.length < 100; i2++) {
    const item = raw[i2];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item;
    const title = boundedString(obj.title, 200);
    const rationale = boundedString(obj.rationale, 2e3);
    if (!title || !rationale) continue;
    const id = boundedString(obj.id, 80) || `dec-${i2 + 1}`;
    const autonomy = obj.autonomy === "user-directed" ? "user-directed" : "agent-autonomous";
    const alternativesConsidered = Array.isArray(obj.alternativesConsidered) ? obj.alternativesConsidered.map((alt) => boundedString(alt, 400)).filter(Boolean).slice(0, 12) : void 0;
    const anchors = [];
    if (Array.isArray(obj.anchors)) {
      for (const a of obj.anchors) {
        if (anchors.length >= 20) break;
        const clean = sanitizeIncomingAnchor(a);
        if (clean) anchors.push(clean);
      }
    }
    result.push({
      id,
      title,
      rationale,
      ...alternativesConsidered && alternativesConsidered.length > 0 ? { alternativesConsidered } : {},
      autonomy,
      anchors
    });
  }
  return result;
}
function sanitizeIncomingCallouts(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  for (let i2 = 0; i2 < raw.length && result.length < 100; i2++) {
    const item = raw[i2];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item;
    const title = boundedString(obj.title, 160);
    const body2 = boundedString(obj.body, 1200);
    if (!title || !body2) continue;
    const rawSev = typeof obj.severity === "string" ? obj.severity.trim().toLowerCase() : "info";
    const severity = VALID_CALLOUT_SEVERITIES.has(rawSev) ? rawSev : "info";
    const id = boundedString(obj.id, 80) || `callout-${i2 + 1}`;
    const anchor = sanitizeIncomingAnchor(obj.anchor);
    result.push({
      id,
      severity,
      title,
      body: body2,
      ...anchor ? { anchor } : {}
    });
  }
  return result;
}
function sanitizeIncomingOverrides(raw) {
  if (!Array.isArray(raw)) {
    throw new BadRequestError('"overrides" must be an array.', "OVERRIDES_NOT_ARRAY");
  }
  const result = [];
  for (const item of raw) {
    if (result.length >= 200) break;
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item;
    const rawPath = boundedString(obj.filePath, 512);
    if (!rawPath || !isSafeRelFilePath(rawPath)) continue;
    const filePath = normalizeRelPath(rawPath);
    const symbol = boundedString(obj.symbol, 160);
    const pseudocode = boundedString(obj.pseudocode, 2e3);
    const imp = obj.importance === "high" || obj.importance === "medium" || obj.importance === "low" ? obj.importance : "medium";
    if (!filePath || !isSafeRelFilePath(filePath) || !symbol || !pseudocode) continue;
    result.push({
      filePath,
      symbol,
      pseudocode,
      importance: imp,
      ...typeof obj.collapsedByDefault === "boolean" ? { collapsedByDefault: obj.collapsedByDefault } : {}
    });
  }
  return result;
}
function upsertOverrides(existing, incoming) {
  const merged = [...existing];
  const keyIndex = /* @__PURE__ */ new Map();
  merged.forEach((entry, idx) => {
    keyIndex.set(`${normalizeRelPath(entry.filePath)}::${entry.symbol}`, idx);
  });
  for (const entry of incoming) {
    const key = `${normalizeRelPath(entry.filePath)}::${entry.symbol}`;
    const existingIdx = keyIndex.get(key);
    if (existingIdx !== void 0) {
      merged[existingIdx] = entry;
    } else {
      keyIndex.set(key, merged.length);
      merged.push(entry);
    }
  }
  return merged;
}
function clampCoord(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.max(-1e5, Math.min(1e5, value)) * 100) / 100;
}
function sanitizeExportLayouts(raw, review) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const rawByDiag = raw;
  const result = {};
  for (const diag of review.diagrams) {
    if (diag.type === "sequence") continue;
    const candidate = rawByDiag[diag.id];
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;
    const diagObj = candidate;
    const totalW = clampCoord(diagObj.width);
    const totalH = clampCoord(diagObj.height);
    if (totalW === null || totalW <= 0 || totalH === null || totalH <= 0) continue;
    const rawNodeById = /* @__PURE__ */ new Map();
    if (Array.isArray(diagObj.nodes)) {
      for (const item of diagObj.nodes) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const rec = item;
        if (typeof rec.id === "string") rawNodeById.set(rec.id, rec);
      }
    }
    const nodes = [];
    for (const trustedNode of diag.nodes) {
      const rec = rawNodeById.get(trustedNode.id);
      if (!rec) continue;
      const x = clampCoord(rec.x);
      const y = clampCoord(rec.y);
      const width = clampCoord(rec.width);
      const height = clampCoord(rec.height);
      if (x === null || y === null || width === null || width <= 0 || height === null || height <= 0) {
        continue;
      }
      nodes.push({ id: trustedNode.id, x, y, width, height });
    }
    if (nodes.length === 0) continue;
    const rawEdgeById = /* @__PURE__ */ new Map();
    if (Array.isArray(diagObj.edges)) {
      for (const item of diagObj.edges) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const rec = item;
        if (typeof rec.id === "string") rawEdgeById.set(rec.id, rec);
      }
    }
    const edges = [];
    for (const trustedEdge of diag.edges) {
      const rec = rawEdgeById.get(trustedEdge.id);
      if (!rec) continue;
      const points = [];
      if (Array.isArray(rec.points)) {
        for (const pt of rec.points.slice(0, 64)) {
          if (!pt || typeof pt !== "object" || Array.isArray(pt)) continue;
          const ptObj = pt;
          const px = clampCoord(ptObj.x);
          const py = clampCoord(ptObj.y);
          if (px !== null && py !== null) points.push({ x: px, y: py });
        }
      }
      let labelBox;
      if (rec.labelBox && typeof rec.labelBox === "object" && !Array.isArray(rec.labelBox)) {
        const lb = rec.labelBox;
        const lx = clampCoord(lb.x);
        const ly = clampCoord(lb.y);
        const lw = clampCoord(lb.width);
        const lh = clampCoord(lb.height);
        if (lx !== null && ly !== null && lw !== null && lw > 0 && lh !== null && lh > 0) {
          labelBox = { x: lx, y: ly, width: lw, height: lh };
        }
      }
      edges.push({ id: trustedEdge.id, points, ...labelBox ? { labelBox } : {} });
    }
    result[diag.id] = { nodes, edges, width: totalW, height: totalH };
  }
  return Object.keys(result).length > 0 ? result : void 0;
}
var server = http.createServer(async (req, res) => {
  try {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { error: "Unauthorized", code: "UNAUTHORIZED" });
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
        sendJson(res, 400, { ok: false, error: "Invalid session event payload.", code: "INVALID_SESSION_EVENT" });
        return;
      }
      if (process.env.OPENCHAMBER_HOST_CALLBACK_URL) {
        try {
          const host = createServiceHost({ env: process.env });
          await host.emit("whiteboard:refresh", {
            directory: parsed.event.project.directory,
            sessionId: parsed.event.session.id,
            trigger: parsed.event.type
          });
        } catch {
        }
      }
      sendJson(res, 200, { ok: true });
      return;
    }
    if (method === "GET" && pathname === "/projects") {
      const projects = listProjects();
      sendJson(res, 200, { projects });
      return;
    }
    if (method === "GET" && pathname === "/default-tags") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      sendJson(res, 200, { defaultTags: readDefaultTags(projectDir) });
      return;
    }
    if (method === "GET" && pathname === "/all-reviews") {
      const tag = parseOptionalTagQuery(url);
      sendJson(res, 200, { reviews: listAllReviews(tag ? { tag } : void 0) });
      return;
    }
    if (method === "POST" && pathname === "/instructions") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body2 = parseJsonBody(await readBody(req));
      const decisionTracking = body2.decisionTracking;
      if (decisionTracking !== "on-demand" && decisionTracking !== "live-loop") {
        throw new BadRequestError(
          'decisionTracking must be "on-demand" or "live-loop".',
          "INVALID_DECISION_TRACKING"
        );
      }
      const text = decisionTracking === "live-loop" ? LIVE_LOOP_DECISION_INSTRUCTION : "";
      if (!process.env.OPENCHAMBER_HOST_CALLBACK_URL) {
        sendJson(res, 200, { applied: false, decisionTracking, reason: "no-host-callback" });
        return;
      }
      try {
        const host = createServiceHost({ env: process.env });
        await host.setInstructions(projectDir, text);
        sendJson(res, 200, {
          applied: true,
          decisionTracking,
          instructionLength: text.length
        });
      } catch (err2) {
        console.error("openchamber-whiteboard: failed to update workspace instructions:", err2);
        sendJson(res, 200, {
          applied: false,
          decisionTracking,
          warning: "host rejected workspace instructions update",
          warningCode: "HOST_REJECTED_INSTRUCTIONS"
        });
      }
      return;
    }
    if (method === "GET" && pathname === "/change-status") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const summaries = listReviews(projectDir);
      const existingHeadShas = /* @__PURE__ */ new Set();
      for (const item of summaries) {
        if (item.mode === "explain" || !item.baseRef.trim()) continue;
        const full = readReview(projectDir, item.id);
        if (full?.headSha) {
          existingHeadShas.add(full.headSha.toLowerCase());
        }
      }
      const status = await getWorkspaceChangeStatus(projectDir, existingHeadShas);
      sendJson(res, 200, status);
      return;
    }
    if (method === "GET" && pathname === "/diff-preview") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const { baseRef, headRef, headSha } = await resolveDefaultDiffRefs(
        projectDir,
        url.searchParams.get("base") ?? void 0,
        url.searchParams.get("head") ?? void 0
      );
      const files = await computeEnrichedDiff(projectDir, baseRef, headRef, []);
      sendJson(res, 200, {
        baseRef,
        headRef,
        ...headSha ? { headSha } : {},
        files
      });
      return;
    }
    if (method === "GET" && pathname === "/reviews") {
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const tag = parseOptionalTagQuery(url);
      const reviews = listReviews(projectDir, tag ? { tag } : void 0);
      sendJson(res, 200, { reviews });
      return;
    }
    if (method === "POST" && pathname === "/reviews") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const body2 = parseJsonBody(await readBody(req));
      const baseRef = typeof body2.baseRef === "string" ? body2.baseRef.trim() : "";
      const headRef = typeof body2.headRef === "string" && body2.headRef.trim() ? body2.headRef.trim() : "HEAD";
      const summary = boundedString(body2.summary, 4e3);
      if (!isValidGitRef(baseRef)) {
        throw new BadRequestError(`Invalid baseRef "${baseRef}".`, "INVALID_BASE_REF", { ref: baseRef });
      }
      if (!isValidGitRef(headRef)) {
        throw new BadRequestError(`Invalid headRef "${headRef}".`, "INVALID_HEAD_REF", { ref: headRef });
      }
      if (!summary) {
        throw new BadRequestError('Review "summary" is required.', "SUMMARY_REQUIRED");
      }
      const rawHeadSha = typeof body2.headSha === "string" ? body2.headSha.trim() : "";
      const headSha = /^[0-9a-f]{7,40}$/i.test(rawHeadSha) ? rawHeadSha : void 0;
      const diagrams = sanitizeIncomingDiagrams(body2.diagrams);
      const hunkOverrides = Array.isArray(body2.hunkOverrides) ? sanitizeIncomingOverrides(body2.hunkOverrides) : [];
      const decisions = sanitizeIncomingDecisions(body2.decisions);
      const callouts = sanitizeIncomingCallouts(body2.callouts);
      const parsedTags = parseExplicitTags(body2.tags);
      if (!parsedTags.ok) {
        throw new BadRequestError('Invalid "tags" field.', "INVALID_TAGS");
      }
      const sessionId = boundedString(body2.sessionId, 160) || void 0;
      const tags = resolveNewReviewTags(projectDir, parsedTags.tags, sessionId ? { sessionId } : {});
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const review = {
        id: `rev_${Date.now().toString(36)}_${crypto2.randomBytes(4).toString("hex")}`,
        projectDir,
        mode: "diff",
        baseRef,
        headRef,
        ...headSha ? { headSha } : {},
        createdAt: now,
        updatedAt: now,
        summary,
        diagrams,
        hunkOverrides,
        decisions,
        ...callouts && callouts.length > 0 ? { callouts } : {},
        ...tags.length > 0 ? { tags } : {}
      };
      writeReview(review);
      watchProjectStore(projectDir);
      emitRefreshBestEffort(projectDir);
      sendJson(res, 201, { review });
      return;
    }
    const overridesMatch = pathname.match(/^\/reviews\/([^/]+)\/overrides$/);
    if (method === "POST" && overridesMatch) {
      const reviewId = decodeURIComponent(overridesMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, "INVALID_REVIEW_ID", { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      const body2 = parseJsonBody(await readBody(req));
      const incoming = sanitizeIncomingOverrides(body2.overrides);
      if (incoming.length === 0) {
        throw new BadRequestError("No valid hunk overrides provided.", "NO_VALID_OVERRIDES");
      }
      review.hunkOverrides = upsertOverrides(review.hunkOverrides ?? [], incoming);
      review.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      writeReview(review);
      emitRefreshBestEffort(projectDir);
      sendJson(res, 200, { review });
      return;
    }
    const tagsMatch = pathname.match(/^\/reviews\/([^/]+)\/tags$/);
    if (method === "POST" && tagsMatch) {
      const reviewId = decodeURIComponent(tagsMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, "INVALID_REVIEW_ID", { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const existing = readReview(projectDir, reviewId);
      if (!existing) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      if (typeof existing.projectDir !== "string" || path4.resolve(existing.projectDir) !== path4.resolve(projectDir)) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      const body2 = parseJsonBody(await readBody(req));
      const parseEditList = (raw, field) => {
        if (raw === void 0) return [];
        if (!Array.isArray(raw)) {
          throw new BadRequestError(`"${field}" must be an array of tags.`, "INVALID_TAGS");
        }
        const parsed = parseExplicitTags(raw);
        if (!parsed.ok) {
          throw new BadRequestError(`Invalid tag in "${field}".`, "INVALID_TAGS");
        }
        return parsed.tags;
      };
      const add = parseEditList(body2.add, "add");
      const remove = parseEditList(body2.remove, "remove");
      if (add.length === 0 && remove.length === 0) {
        throw new BadRequestError('"add" or "remove" must contain at least one tag.', "INVALID_TAGS");
      }
      const updated = updateReviewTags(projectDir, reviewId, {
        ...add.length > 0 ? { add } : {},
        ...remove.length > 0 ? { remove } : {}
      });
      if (updated === null) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      if (!updated.ok) {
        throw new BadRequestError("Too many tags on review.", "INVALID_TAGS");
      }
      emitRefreshBestEffort(projectDir);
      sendJson(res, 200, { review: updated.review });
      return;
    }
    const reviewMatch = pathname.match(/^\/reviews\/([^/]+)$/);
    if (method === "GET" && reviewMatch) {
      const reviewId = decodeURIComponent(reviewMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, "INVALID_REVIEW_ID", { reviewId });
      }
      const projectDir = requireProjectDir(url);
      watchProjectStore(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      sendJson(res, 200, review);
      return;
    }
    const diffMatch = pathname.match(/^\/reviews\/([^/]+)\/diff$/);
    if (method === "GET" && diffMatch) {
      const reviewId = decodeURIComponent(diffMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, "INVALID_REVIEW_ID", { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      if (review.mode === "explain" || !review.baseRef.trim()) {
        sendJson(res, 200, { files: [], mode: "explain" });
        return;
      }
      const fileFilter = url.searchParams.get("file") ?? void 0;
      const [files, freshness] = await Promise.all([
        computeEnrichedDiff(projectDir, review.baseRef, review.headRef, review.hunkOverrides, fileFilter),
        getReviewFreshness(projectDir, review.headRef, review.headSha).catch(() => void 0)
      ]);
      sendJson(res, 200, { files, ...freshness ? { freshness } : {} });
      return;
    }
    const exportMatch = pathname.match(/^\/reviews\/([^/]+)\/export$/);
    if ((method === "GET" || method === "POST") && exportMatch) {
      const reviewId = decodeURIComponent(exportMatch[1] ?? "");
      if (!isValidReviewId(reviewId)) {
        throw new BadRequestError(`Invalid reviewId "${reviewId}".`, "INVALID_REVIEW_ID", { reviewId });
      }
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      let body2 = {};
      if (method === "POST") {
        const rawBody = await readBody(req);
        body2 = rawBody.trim() ? parseJsonBody(rawBody) : {};
      }
      const rawFormat = method === "POST" ? body2.format ?? url.searchParams.get("format") ?? "html" : url.searchParams.get("format") ?? "html";
      if (rawFormat !== "html" && rawFormat !== "markdown") {
        throw new BadRequestError(
          'format must be "html" or "markdown".',
          "INVALID_EXPORT_FORMAT"
        );
      }
      const format = rawFormat;
      const ext = format === "html" ? "html" : "md";
      const locale = normalizeLocale(
        method === "POST" ? body2.locale : url.searchParams.get("locale")
      );
      const review = readReview(projectDir, reviewId);
      if (!review) {
        throw new NotFoundError(`Review "${reviewId}" not found.`, "REVIEW_NOT_FOUND", { reviewId });
      }
      const isExplain = review.mode === "explain" || !review.baseRef.trim();
      const files = isExplain ? void 0 : await computeEnrichedDiff(projectDir, review.baseRef, review.headRef, review.hunkOverrides);
      const layouts = format === "html" && method === "POST" ? sanitizeExportLayouts(body2.layouts, review) : void 0;
      const content = format === "html" ? exportReviewToHtml(review, files, {
        ...layouts ? { layouts } : {},
        projectName: path4.basename(projectDir),
        locale
      }) : exportReviewToMarkdown(review, files, locale);
      if (method === "POST") {
        const outputPath = writeExportArtifact(projectDir, review.id, ext, content);
        sendJson(res, 200, {
          reviewId: review.id,
          format,
          filename: `${review.id}.${ext}`,
          outputPath,
          bytes: Buffer.byteLength(content, "utf8")
        });
        return;
      }
      sendJson(res, 200, {
        reviewId: review.id,
        format,
        filename: `${review.id}.${ext}`,
        contentType: format === "html" ? "text/html; charset=utf-8" : "text/markdown; charset=utf-8",
        content
      });
      return;
    }
    if (method === "GET" && pathname === "/file") {
      const projectDir = requireProjectDir(url);
      requireExistingDir(projectDir);
      const relPath = url.searchParams.get("path") ?? "";
      const start2 = parseOptionalInt(url.searchParams.get("start"));
      const end = parseOptionalInt(url.searchParams.get("end"));
      const snippet = readFileSnippet(projectDir, relPath, start2, end);
      sendJson(res, 200, snippet);
      return;
    }
    sendJson(res, 404, { error: "Not found", code: "NOT_FOUND" });
  } catch (error) {
    if (error instanceof BadRequestError || error instanceof PathTraversalError || error instanceof NotFoundError) {
      sendJson(res, error.status, {
        error: error.message,
        code: error.code,
        ...error.params ? { params: error.params } : {}
      });
      return;
    }
    console.error("openchamber-whiteboard: unhandled service error:", error);
    sendJson(res, 500, { error: "Internal server error", code: "INTERNAL_ERROR" });
  }
});
server.listen(port, "127.0.0.1", () => {
  const addr2 = server.address();
  const actualPort = typeof addr2 === "object" && addr2 ? addr2.port : port;
  console.log(`openchamber-whiteboard service listening on 127.0.0.1:${actualPort}`);
});
function shutdown() {
  for (const entry of storeWatchers.values()) {
    closeWatcherEntry(entry);
  }
  storeWatchers.clear();
  server.close(() => {
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
