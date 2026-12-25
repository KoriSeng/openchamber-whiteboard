// Shared UI/export/error message catalogue. Node tests, the service bundle, the plugin bundle
// and the sandboxed page all load the same source of truth. Locale dictionaries live in
// ./locales/<tag>.ts and import only types, so there is no runtime import cycle.
import { ZH_CN } from './locales/zh-CN.ts';
import { ZH_TW } from './locales/zh-TW.ts';
import { DE } from './locales/de.ts';
import { FR } from './locales/fr.ts';
import { NL } from './locales/nl.ts';
import { UK } from './locales/uk.ts';
import { ES } from './locales/es.ts';
import { PT_BR } from './locales/pt-BR.ts';
import { KO } from './locales/ko.ts';
import { PL } from './locales/pl.ts';
import { JA } from './locales/ja.ts';
import { TR } from './locales/tr.ts';
import { AR } from './locales/ar.ts';
import { HE } from './locales/he.ts';
import { IT } from './locales/it.ts';
import { GL } from './locales/gl.ts';
/** The 17 locales OpenChamber ships (packages/ui/src/lib/i18n/runtime.ts LOCALES). */
export const LOCALES = [
  'en', 'zh-CN', 'zh-TW', 'de', 'fr', 'nl', 'uk', 'es', 'pt-BR',
  'ko', 'pl', 'ja', 'tr', 'ar', 'he', 'it', 'gl',
] as const;
export type Locale = (typeof LOCALES)[number];
export type LocalePreference = 'auto' | Locale;

/** Each locale's own name, shown in the Language selector. One map: names are not translated. */
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  en: 'English',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  de: 'Deutsch',
  fr: 'Français',
  nl: 'Nederlands',
  uk: 'Українська',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  ko: '한국어',
  pl: 'Polski',
  ja: '日本語',
  tr: 'Türkçe',
  ar: 'العربية',
  he: 'עברית',
  it: 'Italiano',
  gl: 'Galego',
};

const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(['ar', 'he']);

/** Text direction for a locale; code, diffs and the canvas stay ltr regardless (see page/exports). */
export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  return RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}

/** BCP 47 tag for the `lang` attribute; locale ids already are BCP 47 tags. */
export function localeHtmlLang(locale: Locale): string {
  return locale;
}

export const EN = {
  'common.noProject': 'No project',
  'common.refresh': 'Refresh',
  'common.close': 'Close',
  'common.askAgent': 'Ask Agent',

  'time.justNow': 'just now',
  'time.minutesAgo': '{n}m ago',
  'time.hoursAgo': '{n}h ago',
  'time.daysAgo': '{n}d ago',

  'status.nudging': '{count} logic file{s} changed (+{add}/-{del} vs {base}) — no review for this commit yet',
  'status.fresh': 'Reviewed • {head} up to date',
  'status.changedVsBase': '{logic} logic / {total} file{s} changed vs {base}',
  'status.ready': 'Ready to draft a review or explain a flow',

  'toast.promptDrafted': 'Drafted Whiteboard review prompt in the chat box.',
  'toast.smallModelFailed': 'Small Model failed: {error}',
  'toast.quickDraftSaved': 'Quick Draft review saved from Small Model.',
  'toast.hunkSummarySaved': 'Saved Small Model summary for {filePath}.',
  'toast.contextSent': 'Sent context to chat composer — review and press Send.',
  'toast.verifyNode': 'Verify {label}',
  'toast.decisionTitle': 'Decision: {title}',
  'toast.promptInserted': 'Inserted branch review prompt into chat composer.',
  'toast.noChangedFiles': 'No changed files found between {base} and {head}.',
  'toast.quickDraftCreatedTruncated': 'Quick Draft created ({included}/{total} files fit Small Model budget).',
  'toast.quickDraftCreated': 'Quick Draft created from {base}...{head}.',
  'toast.liveLoopEnabled': 'Live Loop decision tracking enabled for {project}.',
  'toast.liveLoopCleared': 'Cleared Live Loop instruction for {project} (On Demand mode).',
  'toast.instructionsRejected':
    'Could not apply workspace instruction: host rejected workspace instructions update. Approve "instructions" in Settings → Extensions.',
  'toast.instructionsWarning':
    'Could not apply workspace instruction: {warning}. Approve "instructions" in Settings → Extensions.',
  'toast.summarizeAdded': 'Added {count} pseudocode summary item(s) for {filePath}.',
  'toast.refreshPromptInserted': 'Inserted review refresh prompt into chat composer.',
  'toast.unexplainedFileTitle': 'Unexplained file: {filePath}',
  'toast.explainFlowPromptInserted':
    'Inserted data-flow walkthrough prompt into chat composer — press Send to watch it draw.',
  'toast.copiedMarkdown': 'Copied Markdown + Mermaid review to clipboard.',
  'toast.copyMarkdownFailed': 'Could not access clipboard — use Export → Save Markdown (.md) instead.',
  'toast.exportSaved': 'Saved {filename} ({sizeKb} KB) to {outputPath}',
  'toast.exportSavedTruncated': 'Saved {filename} ({sizeKb} KB) to ...{tail}',

  'settings.postTurn': 'Post-turn:',
  'settings.modeOff': 'Off',
  'settings.modeNudge': 'Nudge',
  'settings.modeAutoDraft': 'Auto Draft',
  'settings.minLogicFiles': 'Min logic files:',
  'settings.decisions': 'Decisions:',
  'settings.onDemand': 'On Demand',
  'settings.liveLoop': 'Live Loop',
  'settings.decisionTrackingTitle':
    'Choose whether decisions are logged only on Review in Chat (On Demand) or mid-session via workspace instructions (Live Loop)',
  'settings.decisionsHint':
    'Known limitation: Quick Draft (Small Model) only reads git diff and cannot capture decisions — use Review in Chat or Live Loop.',
  'settings.done': 'Done',
  'settings.language': 'Language',
  'settings.localeAuto': 'Auto',
  'settings.button': 'Settings',
  'settings.title': 'Configure post-turn review automation and Live Loop decision tracking',

  'export.title': 'Export review as Markdown or self-contained interactive HTML',
  'export.button': 'Export',
  'export.saving': 'Saving…',
  'export.copyMarkdown': 'Copy Markdown',
  'export.copyMarkdownDesc': 'Paste into a PR / MR description or comment',
  'export.saveMarkdown': 'Save Markdown (.md)',
  'export.saveMarkdownDesc': 'Saves to Whiteboard exports/ & offers Copy Path',
  'export.saveHtml': 'Save Interactive HTML (.html)',
  'export.saveHtmlDesc': 'Saves standalone viewer to exports/ for PR / MR Artifacts',

  'review.backToReviews': '← Reviews',
  'review.switchProjectTitle': 'Switch project workspace',
  'review.staleTitle':
    'Recorded HEAD {recorded} → current {current}. Click to draft a refresh prompt.',
  'review.staleRefreshCount': 'Stale (+{count}) • Refresh',
  'review.staleRefresh': 'Stale • Refresh',
  'review.viewModeTitle': 'Switch between Swimlane and Graph views',
  'review.viewSwimlane': 'Swimlane',
  'review.viewGraph': 'Graph',
  'review.densityTitle': 'Switch diagram spacing density',
  'review.densityCompact': 'Compact',
  'review.densityWide': 'Wide',
  'review.tabCanvas': 'Canvas',
  'review.tabWalkthrough': 'Walkthrough',
  'review.tabDiff': 'Diff ({count})',
  'review.tabDecisions': 'Decisions ({count})',
  'review.autonomousCount': '{count} agent-autonomous decision(s)',
  'review.drawerToggleTitleHide': 'Expand diagram to full width',
  'review.drawerToggleTitleShow': 'Show side drawer',
  'review.hideDrawer': 'Hide Drawer',
  'review.showDrawer': 'Show Drawer',

  'list.openProjectHint': 'Open a project workspace to browse Whiteboard reviews.',
  'list.emptyTitle': 'No reviews in this project yet',
  'list.emptyHint': 'Ask your agent to map branch changes onto a visual Whiteboard review.',
  'list.explainChanges': 'Explain changes in Whiteboard',
  'list.explainPrefix': 'Explain',
  'list.diagrams_one': '{count} diagram',
  'list.diagrams_many': '{count} diagrams',
  'list.decisions_one': '{count} decision',
  'list.decisions_many': '{count} decisions',
  'list.explainPlaceholder': 'Explain a data flow…',
  'list.explainButton': 'Explain',

  'tags.viewByProject': 'By Project',
  'tags.viewByTags': 'By Tags',
  'tags.viewToggleTitle': 'Switch between project view and tag view',
  'tags.groupBy': 'Group by',
  'tags.groupAuto': 'Auto',
  'tags.groupHint':
    'Auto picks "task" when present, otherwise the kind with the most tagged reviews. Reviews without a tag of the selected kind appear under Unassigned.',
  'tags.currentOnly': 'Only current {tag}',
  'tags.currentTitle': 'Show only reviews tagged with the current directory default tag',
  'tags.currentBadge': '● Current',
  'tags.unassigned': 'Unassigned {kind} ({count})',
  'tags.unassignedNote': 'Reviews without a {kind} tag',
  'tags.unassignedAll': 'Unassigned ({count})',
  'tags.unassignedAllNote':
    'No tags yet. Add tags with ＋ on a card and reviews will be grouped by tag automatically.',
  'tags.groupStats': '{count} reviews · across {projects} projects',
  'tags.groupStatsCount': '{count} reviews',
  'tags.filtering': 'Filtering:',
  'tags.clearFilter': 'Clear filter',
  'tags.clearAll': 'Clear filters & search',
  'tags.emptyTitle': 'No matching reviews',
  'tags.emptySub':
    'No reviews match the current tag filter, search query, or current-only filter. Try clearing them.',
  'tags.emptyNoTags': 'No tagged reviews yet',
  'tags.emptyNoTagsHint':
    'Create a review with tags, or add tags from the By Tags view after creating one.',
  'tags.loadFailed': 'Failed to load reviews: {error}',
  'tags.searchPlaceholder': 'Search titles…',
  'tags.addPlaceholder': 'kind:value, press Enter to add',
  'tags.addButton': 'Add',
  'tags.addHint': 'Lowercase kind + colon + value, e.g. pr:12, repo:demo',
  'tags.invalidFormat': 'Invalid format: expected kind:value.',
  'tags.duplicate': 'Tag already exists.',
  'tags.limit': 'A review can have at most {max} tags.',
  'tags.saved': 'Saved',
  'tags.saveFailed': 'Failed to save tags: {error}',
  'tags.removeTitle': 'Remove tag {tag}',
  'tags.noTagsOnReview': 'No tags',
  'tags.reviewsPane': 'Reviews',
  'tags.collapseList': 'Collapse list',
  'tags.expandList': 'Expand list',
  'tags.collapseGroup': 'Collapse group',
  'tags.expandGroup': 'Expand group',
  'tags.loading': 'Loading reviews…',
  'tags.projectPill': 'Project:',

  'explain.placeholder': 'What data flow should the agent draw? (e.g. "cost-centre handover flow")',
  'explain.draftPrompt': 'Draft Prompt',
  'explain.cancel': 'Cancel',
  'explain.explainFlow': 'Explain Flow',
  'explain.quickDraftTitle':
    "Generate a draft review from git diff using OpenChamber's Small Model (known limitation: git diff only — does not capture chat decisions)",
  'explain.drafting': 'Drafting…',
  'explain.quickDraft': 'Quick Draft',
  'explain.reviewInChat': 'Review in Chat',
  'explain.muteTitle': 'Mute nudge highlight for this commit',
  'explain.mute': 'Mute',

  'canvas.noDiagrams': 'This review has no diagrams yet.',
  'canvas.noDiagramsTitle': 'No Whiteboard diagrams yet',
  'canvas.noDiagramsTitleFor': 'No Whiteboard diagrams yet for {project}',
  'canvas.emptyHint':
    'Ask your OpenCode agent to explain how a data flow works on any branch, or review branch changes with code-anchored diagrams.',
  'canvas.openWorkspaceHint': 'Open a project workspace in OpenChamber to inspect Whiteboard reviews.',
  'canvas.explainPlaceholder': 'Explain data flow for… (e.g. "handover dialog")',
  'canvas.explainDataFlow': 'Explain Data Flow',
  'canvas.quickDraftTitle':
    "Generate a draft review directly using OpenChamber's Small Model (known limitation: git diff only — does not capture chat decisions)",
  'canvas.draftingReview': 'Drafting Review…',
  'canvas.quickDraftSmallModel': 'Quick Draft (Small Model)',
  'canvas.reviewBranchDiffChat': 'Review Branch Diff (Chat)',
  'canvas.resizeTitle': 'Drag to resize canvas and drawer',
  'canvas.layoutFailed': 'Failed to lay out diagram: {message}',
  'canvas.prev': 'Prev',
  'canvas.next': 'Next',
  'canvas.start': 'Start',
  'canvas.reset': 'Reset',
  'canvas.walkthroughSteps': 'Walkthrough ({count} steps)',
  'canvas.stepProgress': 'Step {index}/{total}',
  'canvas.stepProgressLabel': 'Step {index}/{total}: {label}',
  'canvas.stepLabel': 'Step {n}',
  'canvas.askAgent': 'Ask Agent',
  'canvas.askAgentTitle': 'Ask OpenCode agent about this node',
  'canvas.sequenceNoParticipants': 'This sequence diagram has no participants yet.',
  'canvas.sequenceNoMessages': 'No sequence messages recorded in this diagram yet.',

  'nodeKind.service': 'Service',
  'nodeKind.component': 'Component',
  'nodeKind.database': 'Database',
  'nodeKind.actor': 'Actor',
  'nodeKind.function': 'Function',
  'nodeKind.entity': 'Entity',

  'changeStatus.added': 'added',
  'changeStatus.modified': 'modified',
  'changeStatus.deleted': 'deleted',
  'changeStatus.unchanged': 'unchanged',

  'severity.security': 'SECURITY',
  'severity.breaking': 'BREAKING',
  'severity.warning': 'WARNING',
  'severity.info': 'NOTE',

  'category.logic': 'logic',
  'category.test': 'test',
  'category.docs': 'docs',
  'category.config': 'config',
  'category.generated': 'generated',

  'importance.high': 'high',
  'importance.medium': 'medium',
  'importance.low': 'low',

  'autonomy.agent-autonomous': 'agent-autonomous',
  'autonomy.user-directed': 'user-directed',

  'diff.verifiedCount': 'Verified {verified}/{total} logic',
  'diff.foldedNonLogic': '{count} non-logic folded',
  'diff.unexplainedCount': '{count} unexplained',
  'diff.verifyLogic': 'Verify Logic',
  'diff.reset': 'Reset',
  'diff.lensesLabel': 'LENSES',
  'diff.lensAll': 'All ({count})',
  'diff.filterAll': 'All',
  'diff.filterLogic': 'Logic Only',
  'diff.filterUnexplained': 'Unexplained',
  'diff.filterTests': 'Tests',
  'diff.filterDocs': 'Docs',
  'diff.filterOther': 'Other',
  'diff.searchPlaceholder': 'Filter file or symbol (/)',
  'diff.loading': 'Loading git diff...',
  'diff.emptyNoChanges': 'No file changes found for this branch comparison.',
  'diff.emptyNoMatch': 'No changed files match the selected filter.',
  'diff.verifiedTitleOn': 'Marked as verified (click to unmark)',
  'diff.verifiedTitleOff': 'Mark file as verified',
  'diff.highlightTitle': 'Highlight diagram nodes and edges referencing this file',
  'diff.canvas': 'Canvas',
  'diff.unexplainedTitle':
    'Modified logic file has no anchor in diagrams, decisions, or pseudocode summaries',
  'diff.unexplainedBadge': 'unexplained',
  'diff.overrides_one': '{count} summary',
  'diff.overrides_many': '{count} summaries',
  'diff.notReferenced': 'Not referenced in any diagram node, edge, or decision.',
  'diff.symbolTitle': '{kind} {symbol} (lines {start}-{end}, {source})',
  'diff.pseudocodeSummary': 'PSEUDOCODE SUMMARY',
  'diff.resummarizeTitle': "Re-generate pseudocode summary using OpenChamber's Small Model",
  'diff.summarizing': 'Summarizing…',
  'diff.resummarize': 'Re-summarize',
  'diff.hideRawDiff': 'Hide Raw Diff',
  'diff.showRawDiff': 'Show Raw Diff',
  'diff.noPseudocode': 'No pseudocode summary yet.',
  'diff.summarizeTitle': "Summarize changed functions/hunks using OpenChamber's Small Model",
  'diff.summarizeSmallModel': 'Summarize (Small Model)',
  'diff.binaryOrEmpty': 'Binary or empty diff ({status})',

  'decisions.all': 'All',
  'decisions.agentAutonomous': 'Agent-Autonomous',
  'decisions.userDirected': 'User-Directed',
  'decisions.emptyHint':
    'No decisions logged for this review yet. Known limitation: Quick Draft (Small Model) only reads git diff and cannot capture decisions. Run "Review in Chat" in the coding session or enable Settings → Decisions: Live Loop so the agent records autonomous vs user-directed choices via whiteboard_add_decision.',
  'decisions.emptyFilter': 'No decisions match this filter.',
  'decisions.alternatives': 'Alternatives considered:',
  'decisions.askAgent': 'Ask Agent About This',

  'flow.overview': 'OVERVIEW',
  'flow.steps': 'FLOW STEPS ({count})',
  'flow.anchoredComponents': 'ANCHORED COMPONENTS ({count})',

  'snippet.anchoredCode': 'Anchored Code',
  'snippet.viewInDiff': 'View in Diff',
  'snippet.close': 'Close',
  'snippet.loading': 'Loading file snippet...',

  'callouts.title': 'Callouts & Risks ({n})',

  'md.title': '# Whiteboard Review: {summary}',
  'md.scope': '- **Scope:** {scope}{shaNote}',
  'md.reviewId': '- **Review ID:** `{id}`',
  'md.updated': '- **Updated:** {updatedAt}',
  'md.parentReview': '- **Parent Stack Review:** `{parentId}`',
  'md.calloutsHeading': '## Callouts & Risks',
  'md.diagramsHeading': '## Diagrams',
  'md.decisionsHeading': '## Decisions',
  'md.changedFilesHeading': '## Changed Files',
  'md.otherChangedFilesHeading': '### Other Changed Files',
  'md.tableHeader': '| File | Category | Diff |',
  'md.rationale': 'Rationale: {text}',
  'md.alternatives': 'Alternatives considered: {text}',
  'md.explainFlow': 'Explain Flow',
  'md.step': 'step',

  'wb.untitled': 'Whiteboard Review',
  'wb.explainFlow': 'Explain Flow',
  'wb.updated': 'Updated {time} UTC',
  'wb.toggleTheme': 'Toggle Theme',
  'wb.filesSummary': '{files} files ({logic} logic, +{add}/-{del})',
  'wb.calloutsCount': '{count} callouts',
  'wb.decisionsCount': '{count} decisions',
  'wb.sessionReviewed': 'Session reviewed {verified}/{total} logic',
  'wb.unexplainedFilter': 'Unexplained ({count})',
  'wb.diagramTab': '{title} ({type})',
  'wb.zoomOut': 'Zoom -',
  'wb.fit': 'Fit ({percent}%)',
  'wb.zoomIn': 'Zoom +',
  'wb.selectedAnchor': 'Selected anchor: {anchor}',
  'wb.clear': 'Clear',
  'wb.calloutsTitle': 'Callouts & Risks ({count})',
  'wb.severity.security': 'SECURITY',
  'wb.severity.breaking': 'BREAKING',
  'wb.severity.warning': 'WARNING',
  'wb.severity.info': 'INFO',
  'wb.decisionsTitle': 'Decision Log ({count})',
  'wb.decisionsAll': 'All ({count})',
  'wb.autonomyAgentTab': 'Agent-Autonomous',
  'wb.autonomyUserTab': 'User-Directed',
  'wb.autonomy.agent-autonomous': 'agent-autonomous',
  'wb.autonomy.user-directed': 'user-directed',
  'wb.alternatives': 'Alternatives considered:',
  'wb.changedFilesTitle': 'Changed Files ({count})',
  'wb.searchPlaceholder': 'Filter file or symbol (/)',
  'wb.lenses': 'Lenses:',
  'wb.all': 'All',
  'wb.filesAll': 'All ({count})',
  'wb.filterLogic': 'Logic Only',
  'wb.filterTests': 'Tests',
  'wb.filterDocs': 'Docs',
  'wb.noMatch': 'No files match the current filter.',
  'wb.markReviewed': 'Mark reviewed in this session',
  'wb.unexplainedBadge': 'unexplained',
  'wb.showSummary': 'Show Summary',
  'wb.showRawDiff': 'Show Raw Diff',
  'wb.importance.high': 'HIGH',
  'wb.importance.medium': 'MEDIUM',
  'wb.importance.low': 'LOW',
  'wb.nodeKind.service': 'SERVICE',
  'wb.nodeKind.component': 'COMPONENT',
  'wb.nodeKind.database': 'DATABASE',
  'wb.nodeKind.actor': 'ACTOR',
  'wb.nodeKind.function': 'FUNCTION',
  'wb.nodeKind.entity': 'ENTITY',
  'wb.changeStatus.added': 'ADDED',
  'wb.changeStatus.modified': 'MODIFIED',
  'wb.changeStatus.deleted': 'DELETED',
  'wb.changeStatus.unchanged': 'UNCHANGED',

  'serviceClient.noService': 'Whiteboard local service is not approved yet. Enable it in Settings → Extensions.',
  'serviceClient.disabled': 'Whiteboard extension is disabled in Settings → Extensions.',
  'serviceClient.invalidJson': 'Invalid JSON from service ({status}).',
  'serviceClient.httpStatus': 'Service returned HTTP {status}',

  'serviceError.BODY_TOO_LARGE': 'Request body too large.',
  'serviceError.DIR_REQUIRED': 'Missing required "dir" query parameter.',
  'serviceError.PROJECT_DIR_NOT_FOUND': 'Project directory not found: {projectDir}',
  'serviceError.INVALID_INTEGER_PARAM': 'Invalid integer parameter "{value}".',
  'serviceError.BODY_INVALID_JSON': 'Request body must be valid JSON.',
  'serviceError.BODY_NOT_OBJECT': 'Request body must be a JSON object.',
  'serviceError.OVERRIDES_NOT_ARRAY': '"overrides" must be an array.',
  'serviceError.UNAUTHORIZED': 'Unauthorized',
  'serviceError.INVALID_SESSION_EVENT': 'Invalid session event payload.',
  'serviceError.INVALID_DECISION_TRACKING': 'decisionTracking must be "on-demand" or "live-loop".',
  'serviceError.INVALID_BASE_REF': 'Invalid baseRef "{ref}".',
  'serviceError.INVALID_HEAD_REF': 'Invalid headRef "{ref}".',
  'serviceError.SUMMARY_REQUIRED': 'Review "summary" is required.',
  'serviceError.INVALID_REVIEW_ID': 'Invalid reviewId "{reviewId}".',
  'serviceError.REVIEW_NOT_FOUND': 'Review "{reviewId}" not found.',
  'serviceError.NO_VALID_OVERRIDES': 'No valid hunk overrides provided.',
  'serviceError.INVALID_EXPORT_FORMAT': 'format must be "html" or "markdown".',
  'serviceError.NOT_FOUND': 'Not found',
  'serviceError.INTERNAL_ERROR': 'Internal server error',
  'serviceError.INVALID_FILE_PATH': 'Invalid relative file path.',
  'serviceError.PATH_ESCAPES_PROJECT': 'Path escapes project directory.',
  'serviceError.SYMLINK_ESCAPES_PROJECT': 'Symlink target escapes project directory.',
  'serviceError.FILE_NOT_FOUND': 'File not found: {path}',
  'serviceError.NOT_REGULAR_FILE': 'Target is not a regular file: {path}',
  'serviceError.INVALID_TAGS': 'Invalid tags.',
} as const;

export type MessageKey = keyof typeof EN;

/** Locale -> dictionary. Missing keys fall back to English in translate(). */
const TABLES: Record<Locale, Record<string, string>> = {
  en: EN,
  'zh-CN': ZH_CN,
  'zh-TW': ZH_TW,
  de: DE,
  fr: FR,
  nl: NL,
  uk: UK,
  es: ES,
  'pt-BR': PT_BR,
  ko: KO,
  pl: PL,
  ja: JA,
  tr: TR,
  ar: AR,
  he: HE,
  it: IT,
  gl: GL,
};

const LOCALE_BY_LOWER: ReadonlyMap<string, Locale> = new Map(
  LOCALES.map((locale) => [locale.toLowerCase(), locale]),
);

/** True for a supported locale id (exact, case-sensitive). */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Maps any language tag to the best supported locale, or null. Handles case, `_`, legacy `zh`/`iw`,
 * Simplified vs Traditional Chinese (never crossed), pt-* -> pt-BR, and base-language fallback.
 */
export function matchLocale(raw: unknown): Locale | null {
  if (typeof raw !== 'string') return null;
  const tag = raw.trim().replace(/_/g, '-').toLowerCase();
  if (tag === '') return null;
  const exact = LOCALE_BY_LOWER.get(tag);
  if (exact) return exact;
  const base = tag.split('-')[0]!;
  if (base === 'zh') return isSimplifiedChinese(tag) ? 'zh-CN' : 'zh-TW';
  if (base === 'iw') return 'he';
  if (base === 'pt') return 'pt-BR';
  return LOCALE_BY_LOWER.get(base) ?? null;
}

let currentLocale: Locale = 'en';
const listeners = new Set<() => void>();

/** Current UI locale for synchronous callers; starts at 'en' and never probes the host environment. */
export function getLocale(): Locale {
  return currentLocale;
}

/** Switches the global locale and notifies React subscribers. */
export function setLocale(next: Locale): void {
  if (!isLocale(next)) return;
  if (next === currentLocale) return;
  currentLocale = next;
  for (const listener of [...listeners]) {
    listener();
  }
}

/** Subscribes to locale changes (useSyncExternalStore-compatible). */
export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Existing key check for dynamic lookups such as serviceError.<CODE>. */
export function hasMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(EN, key);
}

/** Translates a key with optional {name} interpolation; missing variables are left untouched. */
export function translate(
  locale: Locale,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const table = TABLES[locale] ?? EN;
  const template =
    (table as Record<string, string>)[key] ?? (EN as Record<string, string>)[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

/** Translates a key with the current UI locale. */
export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(currentLocale, key, vars);
}

/** Persisted preference parser; legacy `zh` reads as zh-CN, anything unsupported becomes auto. */
export function parseLocalePreference(raw: unknown): LocalePreference {
  if (raw === 'auto') return 'auto';
  return matchLocale(raw) ?? 'auto';
}

/** Normalizes an incoming service locale value to a supported locale; unknown becomes en. */
export function normalizeLocale(raw: unknown): Locale {
  return matchLocale(raw) ?? 'en';
}

/**
 * True for Simplified Chinese tags (zh, zh-CN, zh-SG, zh-Hans*). Traditional tags
 * (zh-TW, zh-HK, zh-MO, zh-Hant*) are false: they map to zh-TW and never receive Simplified strings.
 */
export function isSimplifiedChinese(tag: string): boolean {
  const parts = tag.toLowerCase().trim().replace(/_/g, '-').split('-');
  if (parts[0] !== 'zh') return false;
  const rest = parts.slice(1);
  if (rest.includes('hant')) return false;
  if (rest.includes('hans')) return true;
  return !rest.some((p) => p === 'tw' || p === 'hk' || p === 'mo');
}

/** Collects browser language tags, tolerating missing or malformed navigator fields. */
export function browserLocaleTags(): string[] {
  try {
    if (typeof navigator === 'undefined') return [];
    const languages = (navigator as Navigator & { languages?: unknown }).languages;
    const filtered: string[] = Array.isArray(languages)
      ? languages.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      : [];
    if (filtered.length > 0) return filtered;
    const language = (navigator as Navigator & { language?: unknown }).language;
    if (typeof language === 'string' && language.trim() !== '') return [language];
    return [];
  } catch {
    return [];
  }
}

/** Resolves a preference against browser language tags; `auto` looks at the first tag only. */
export function resolveLocale(
  pref: LocalePreference | string,
  tags?: readonly unknown[],
): Locale {
  if (pref !== 'auto') {
    const explicit = matchLocale(pref);
    if (explicit) return explicit;
  }
  return matchLocale(tags?.[0]) ?? 'en';
}

/**
 * Like resolveLocale, but `auto` follows the OpenChamber app language (HostReadyContext.locale /
 * host.onLocale) first and only falls back to browser tags when the host sent none (older hosts).
 */
export function resolveLocaleWithHost(
  pref: LocalePreference | string,
  hostLocale: unknown,
  tags?: readonly unknown[],
): Locale {
  if (pref !== 'auto') {
    const explicit = matchLocale(pref);
    if (explicit) return explicit;
  }
  if (typeof hostLocale === 'string' && hostLocale.trim() !== '') return normalizeLocale(hostLocale);
  return resolveLocale('auto', tags);
}

/** Returns only the wb.* keys for embedding into a self-contained HTML export. */
export function viewerMessages(locale: Locale): Record<string, string> {
  const table = TABLES[locale] ?? EN;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(table)) {
    if (key.startsWith('wb.')) out[key] = value;
  }
  return out;
}
