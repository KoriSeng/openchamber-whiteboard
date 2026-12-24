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
    (match, name2) => Object.prototype.hasOwnProperty.call(vars, name2) ? String(vars[name2]) : match
  );
}
function normalizeLocale(raw) {
  return typeof raw === "string" && raw.toLowerCase().startsWith("zh") ? "zh" : "en";
}
function viewerMessages(locale) {
  const table = locale === "zh" ? ZH : EN;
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
