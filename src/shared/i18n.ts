// Shared UI/export/error message catalogue. Zero imports so Node tests, the service bundle,
// the plugin bundle and the sandboxed page can all load the same source of truth.

export type Locale = 'en' | 'zh';
export type LocalePreference = 'auto' | Locale;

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
  'settings.localeZh': '简体中文',
  'settings.localeEn': 'English',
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

export const ZH: Record<MessageKey, string> = {
  'common.noProject': '无项目',
  'common.refresh': '刷新',
  'common.close': '关闭',
  'common.askAgent': '询问智能体',

  'time.justNow': '刚刚',
  'time.minutesAgo': '{n} 分钟前',
  'time.hoursAgo': '{n} 小时前',
  'time.daysAgo': '{n} 天前',

  'status.nudging': '{count} 个逻辑文件已变更（+{add}/-{del}，对比 {base}）— 该提交尚无评审',
  'status.fresh': '已评审 • {head} 为最新',
  'status.changedVsBase': '{logic} 个逻辑文件 / {total} 个文件已变更（对比 {base}）',
  'status.ready': '可起草评审或说明数据流',

  'toast.promptDrafted': '已在聊天输入框中起草白板评审提示词。',
  'toast.smallModelFailed': 'Small Model 失败：{error}',
  'toast.quickDraftSaved': '已通过 Small Model 保存快速草稿评审。',
  'toast.hunkSummarySaved': '已为 {filePath} 保存 Small Model 摘要。',
  'toast.contextSent': '已将上下文发送到聊天输入框 — 请检查后按发送。',
  'toast.verifyNode': '核实 {label}',
  'toast.decisionTitle': '决策：{title}',
  'toast.promptInserted': '已将分支评审提示词插入聊天输入框。',
  'toast.noChangedFiles': '在 {base} 与 {head} 之间未找到变更文件。',
  'toast.quickDraftCreatedTruncated': '已创建快速草稿（{included}/{total} 个文件符合 Small Model 预算）。',
  'toast.quickDraftCreated': '已根据 {base}...{head} 创建快速草稿。',
  'toast.liveLoopEnabled': '已为 {project} 启用实时循环决策跟踪。',
  'toast.liveLoopCleared': '已清除 {project} 的实时循环指令（按需模式）。',
  'toast.instructionsRejected':
    '无法应用工作区指令：主进程拒绝了工作区指令更新。请在 设置 → 扩展 中批准 "instructions"。',
  'toast.instructionsWarning':
    '无法应用工作区指令：{warning}。请在 设置 → 扩展 中批准 "instructions"。',
  'toast.summarizeAdded': '已为 {filePath} 添加 {count} 条伪代码摘要。',
  'toast.refreshPromptInserted': '已将评审刷新提示词插入聊天输入框。',
  'toast.unexplainedFileTitle': '未引用文件：{filePath}',
  'toast.explainFlowPromptInserted': '已将数据流讲解提示词插入聊天输入框 — 按发送即可查看绘制。',
  'toast.copiedMarkdown': '已将 Markdown + Mermaid 评审复制到剪贴板。',
  'toast.copyMarkdownFailed': '无法访问剪贴板 — 请改用 导出 → 保存 Markdown（.md）。',
  'toast.exportSaved': '已保存 {filename}（{sizeKb} KB）至 {outputPath}',
  'toast.exportSavedTruncated': '已保存 {filename}（{sizeKb} KB）至 ...{tail}',

  'settings.postTurn': '轮后：',
  'settings.modeOff': '关闭',
  'settings.modeNudge': '提示',
  'settings.modeAutoDraft': '自动草稿',
  'settings.minLogicFiles': '最少逻辑文件数：',
  'settings.decisions': '决策：',
  'settings.onDemand': '按需',
  'settings.liveLoop': '实时循环',
  'settings.decisionTrackingTitle':
    '选择仅在“在聊天中评审”时记录决策（按需），还是在会话中通过工作区指令记录（实时循环）',
  'settings.decisionsHint':
    '已知限制：快速草稿（Small Model）只读取 git diff，无法记录决策 — 请使用“在聊天中评审”或实时循环。',
  'settings.done': '完成',
  'settings.language': '语言',
  'settings.localeAuto': '自动',
  'settings.localeZh': '简体中文',
  'settings.localeEn': 'English',
  'settings.button': '设置',
  'settings.title': '配置轮后评审自动化和实时循环决策跟踪',

  'export.title': '将评审导出为 Markdown 或自包含交互式 HTML',
  'export.button': '导出',
  'export.saving': '保存中…',
  'export.copyMarkdown': '复制 Markdown',
  'export.copyMarkdownDesc': '粘贴到 PR / MR 描述或评论中',
  'export.saveMarkdown': '保存 Markdown（.md）',
  'export.saveMarkdownDesc': '保存到 Whiteboard exports/ 并提供复制路径',
  'export.saveHtml': '保存交互式 HTML（.html）',
  'export.saveHtmlDesc': '将独立查看器保存到 exports/，用于 PR / MR 附件',

  'review.backToReviews': '← 评审列表',
  'review.switchProjectTitle': '切换项目工作区',
  'review.staleTitle': '记录的 HEAD {recorded} → 当前 {current}。点击起草刷新提示词。',
  'review.staleRefreshCount': '已过期（+{count}）• 刷新',
  'review.staleRefresh': '已过期 • 刷新',
  'review.viewModeTitle': '在泳道视图与图视图之间切换',
  'review.viewSwimlane': '泳道',
  'review.viewGraph': '图',
  'review.densityTitle': '切换图示间距密度',
  'review.densityCompact': '紧凑',
  'review.densityWide': '宽松',
  'review.tabCanvas': '画布',
  'review.tabWalkthrough': '讲解',
  'review.tabDiff': '差异（{count}）',
  'review.tabDecisions': '决策（{count}）',
  'review.autonomousCount': '{count} 个智能体自主决策',
  'review.drawerToggleTitleHide': '将图示展开到全宽',
  'review.drawerToggleTitleShow': '显示侧边抽屉',
  'review.hideDrawer': '隐藏抽屉',
  'review.showDrawer': '显示抽屉',

  'list.openProjectHint': '打开项目工作区以浏览 Whiteboard 评审。',
  'list.emptyTitle': '此项目尚无评审',
  'list.emptyHint': '让你的智能体把分支变更映射为可视化 Whiteboard 评审。',
  'list.explainChanges': '在 Whiteboard 中说明变更',
  'list.explainPrefix': '说明',
  'list.diagrams_one': '{count} 个图示',
  'list.diagrams_many': '{count} 个图示',
  'list.decisions_one': '{count} 条决策',
  'list.decisions_many': '{count} 条决策',
  'list.explainPlaceholder': '说明数据流…',
  'list.explainButton': '说明',

  'tags.viewByProject': '按项目',
  'tags.viewByTags': '按标签',
  'tags.viewToggleTitle': '在按项目视图与按标签视图之间切换',
  'tags.groupBy': '分组依据',
  'tags.groupAuto': '自动',
  'tags.groupHint':
    '自动：有 task 标签时按 task 分组，否则选带该 kind 标签的评审最多的 kind；没有所选 kind 标签的评审归入未归属。',
  'tags.currentOnly': '只看当前 {tag}',
  'tags.currentTitle': '只看带当前目录默认标签的评审',
  'tags.currentBadge': '● 当前',
  'tags.unassigned': '未归属 {kind}（{count}）',
  'tags.unassignedNote': '没有 {kind} 标签的评审',
  'tags.unassignedAll': '未归属（{count}）',
  'tags.unassignedAllNote': '还没有任何标签；在卡片上用 ＋ 加标签后即会按标签分组。',
  'tags.groupStats': '{count} 份评审 · 跨 {projects} 个项目',
  'tags.filtering': '筛选中：',
  'tags.clearFilter': '清除筛选',
  'tags.clearAll': '清除筛选与搜索',
  'tags.emptyTitle': '没有匹配的评审',
  'tags.emptySub': '当前筛选条件（标签筛选 / 只看当前 / 搜索）下没有评审，试试清除后重看。',
  'tags.emptyNoTags': '还没有带标签的评审',
  'tags.emptyNoTagsHint': '新建带标签的评审，或创建评审后在按标签视图里添加标签。',
  'tags.loadFailed': '加载评审失败：{error}',
  'tags.searchPlaceholder': '搜索标题…',
  'tags.addPlaceholder': 'kind:value，回车添加',
  'tags.addButton': '添加',
  'tags.addHint': '小写 kind + 冒号 + 值，如 pr:12、repo:demo',
  'tags.invalidFormat': '格式无效：需为 kind:value（kind 小写字母开头）。',
  'tags.duplicate': '该标签已存在。',
  'tags.limit': '每个评审最多 {max} 个标签。',
  'tags.saved': '已保存',
  'tags.saveFailed': '保存标签失败：{error}',
  'tags.removeTitle': '删除标签 {tag}',
  'tags.noTagsOnReview': '暂无标签',
  'tags.reviewsPane': '评审列表',
  'tags.collapseList': '收起列表',
  'tags.expandList': '展开列表',
  'tags.collapseGroup': '折叠分组',
  'tags.expandGroup': '展开分组',
  'tags.loading': '正在加载评审…',
  'tags.projectPill': '项目：',

  'explain.placeholder': '让智能体绘制什么数据流？（例如：“成本中心交接流程”）',
  'explain.draftPrompt': '起草提示词',
  'explain.cancel': '取消',
  'explain.explainFlow': '说明流程',
  'explain.quickDraftTitle':
    '使用 OpenChamber 的 Small Model 根据 git diff 生成草稿评审（已知限制：只读取 git diff — 不记录聊天决策）',
  'explain.drafting': '起草中…',
  'explain.quickDraft': '快速草稿',
  'explain.reviewInChat': '在聊天中评审',
  'explain.muteTitle': '忽略该提交的提示高亮',
  'explain.mute': '忽略',

  'canvas.noDiagrams': '此评审尚无图示。',
  'canvas.noDiagramsTitle': '尚无 Whiteboard 图示',
  'canvas.noDiagramsTitleFor': '{project} 尚无 Whiteboard 图示',
  'canvas.emptyHint':
    '让你的 OpenCode 智能体说明任意分支的数据流工作原理，或用代码锚定图示评审分支变更。',
  'canvas.openWorkspaceHint': '在 OpenChamber 中打开项目工作区以查看 Whiteboard 评审。',
  'canvas.explainPlaceholder': '说明数据流…（例如：“交接对话框”）',
  'canvas.explainDataFlow': '说明数据流',
  'canvas.quickDraftTitle':
    '直接使用 OpenChamber 的 Small Model 生成草稿评审（已知限制：只读取 git diff — 不记录聊天决策）',
  'canvas.draftingReview': '正在起草评审…',
  'canvas.quickDraftSmallModel': '快速草稿（Small Model）',
  'canvas.reviewBranchDiffChat': '评审分支差异（聊天）',
  'canvas.resizeTitle': '拖动以调整画布和抽屉大小',
  'canvas.layoutFailed': '图示布局失败：{message}',
  'canvas.prev': '上一步',
  'canvas.next': '下一步',
  'canvas.start': '开始',
  'canvas.reset': '重置',
  'canvas.walkthroughSteps': '讲解（{count} 步）',
  'canvas.stepProgress': '步骤 {index}/{total}',
  'canvas.stepProgressLabel': '步骤 {index}/{total}：{label}',
  'canvas.stepLabel': '步骤 {n}',
  'canvas.askAgent': '询问智能体',
  'canvas.askAgentTitle': '向 OpenCode 智能体询问此节点',
  'canvas.sequenceNoParticipants': '此序列图尚无参与者。',
  'canvas.sequenceNoMessages': '此图示尚未记录序列消息。',

  'nodeKind.service': '服务',
  'nodeKind.component': '组件',
  'nodeKind.database': '数据库',
  'nodeKind.actor': '参与者',
  'nodeKind.function': '函数',
  'nodeKind.entity': '实体',

  'changeStatus.added': '新增',
  'changeStatus.modified': '已修改',
  'changeStatus.deleted': '已删除',
  'changeStatus.unchanged': '未变更',

  'severity.security': '安全',
  'severity.breaking': '破坏性变更',
  'severity.warning': '警告',
  'severity.info': '提示',

  'category.logic': '逻辑',
  'category.test': '测试',
  'category.docs': '文档',
  'category.config': '配置',
  'category.generated': '生成',

  'importance.high': '高',
  'importance.medium': '中',
  'importance.low': '低',

  'autonomy.agent-autonomous': '智能体自主',
  'autonomy.user-directed': '用户主导',

  'diff.verifiedCount': '已核对 {verified}/{total} 个逻辑文件',
  'diff.foldedNonLogic': '已折叠 {count} 个非逻辑文件',
  'diff.unexplainedCount': '{count} 个未引用',
  'diff.verifyLogic': '核对逻辑文件',
  'diff.reset': '重置',
  'diff.lensesLabel': '视角',
  'diff.lensAll': '全部（{count}）',
  'diff.filterAll': '全部',
  'diff.filterLogic': '仅逻辑',
  'diff.filterUnexplained': '未引用',
  'diff.filterTests': '测试',
  'diff.filterDocs': '文档',
  'diff.filterOther': '其他',
  'diff.searchPlaceholder': '筛选文件或符号（/）',
  'diff.loading': '正在加载 git diff...',
  'diff.emptyNoChanges': '此分支对比未找到文件变更。',
  'diff.emptyNoMatch': '没有符合所选筛选条件的变更文件。',
  'diff.verifiedTitleOn': '已标记为已核对（点击取消）',
  'diff.verifiedTitleOff': '标记文件为已核对',
  'diff.highlightTitle': '高亮引用此文件的图示节点和边',
  'diff.canvas': '画布',
  'diff.unexplainedTitle': '已修改的逻辑文件在图示、决策或伪代码摘要中均无锚点',
  'diff.unexplainedBadge': '未引用',
  'diff.overrides_one': '{count} 条摘要',
  'diff.overrides_many': '{count} 条摘要',
  'diff.notReferenced': '未在任何图示节点、边或决策中被引用。',
  'diff.symbolTitle': '{kind} {symbol}（第 {start}-{end} 行，{source}）',
  'diff.pseudocodeSummary': '伪代码摘要',
  'diff.resummarizeTitle': '使用 OpenChamber 的 Small Model 重新生成伪代码摘要',
  'diff.summarizing': '摘要生成中…',
  'diff.resummarize': '重新生成摘要',
  'diff.hideRawDiff': '隐藏原始差异',
  'diff.showRawDiff': '显示原始差异',
  'diff.noPseudocode': '尚无伪代码摘要。',
  'diff.summarizeTitle': '使用 OpenChamber 的 Small Model 摘要已变更的函数/差异块',
  'diff.summarizeSmallModel': '生成摘要（Small Model）',
  'diff.binaryOrEmpty': '二进制或空差异（{status}）',

  'decisions.all': '全部',
  'decisions.agentAutonomous': '智能体自主',
  'decisions.userDirected': '用户主导',
  'decisions.emptyHint':
    '此评审尚未记录决策。已知限制：快速草稿（Small Model）只读取 git diff，无法记录决策。请在编码会话中运行“在聊天中评审”，或启用 设置 → 决策：实时循环，以便智能体通过 whiteboard_add_decision 记录自主与用户主导的决策。',
  'decisions.emptyFilter': '没有符合此筛选条件的决策。',
  'decisions.alternatives': '考虑过的备选方案：',
  'decisions.askAgent': '就此询问智能体',

  'flow.overview': '概览',
  'flow.steps': '流程步骤（{count}）',
  'flow.anchoredComponents': '锚定组件（{count}）',

  'snippet.anchoredCode': '锚定代码',
  'snippet.viewInDiff': '在差异中查看',
  'snippet.close': '关闭',
  'snippet.loading': '正在加载文件片段...',

  'callouts.title': '风险提示（{n}）',

  'md.title': '# Whiteboard 评审：{summary}',
  'md.scope': '- **范围：** {scope}{shaNote}',
  'md.reviewId': '- **评审 ID：** `{id}`',
  'md.updated': '- **更新时间：** {updatedAt}',
  'md.parentReview': '- **父级评审：** `{parentId}`',
  'md.calloutsHeading': '## 风险提示',
  'md.diagramsHeading': '## 图示',
  'md.decisionsHeading': '## 决策记录',
  'md.changedFilesHeading': '## 变更文件',
  'md.otherChangedFilesHeading': '### 其他变更文件',
  'md.tableHeader': '| 文件 | 类别 | 差异 |',
  'md.rationale': '理由：{text}',
  'md.alternatives': '备选方案：{text}',
  'md.explainFlow': '流程说明',
  'md.step': '步骤',

  'wb.untitled': '白板评审',
  'wb.explainFlow': '流程说明',
  'wb.updated': '更新于 {time} UTC',
  'wb.toggleTheme': '切换主题',
  'wb.filesSummary': '{files} 个文件（{logic} 个逻辑文件，+{add}/-{del}）',
  'wb.calloutsCount': '{count} 条风险提示',
  'wb.decisionsCount': '{count} 条决策',
  'wb.sessionReviewed': '已核对 {verified}/{total} 个逻辑文件',
  'wb.unexplainedFilter': '未引用（{count}）',
  'wb.diagramTab': '{title}（{type}）',
  'wb.zoomOut': '缩小',
  'wb.fit': '适应窗口（{percent}%）',
  'wb.zoomIn': '放大',
  'wb.selectedAnchor': '已选锚点：{anchor}',
  'wb.clear': '清除',
  'wb.calloutsTitle': '风险提示（{count}）',
  'wb.severity.security': '安全',
  'wb.severity.breaking': '破坏性变更',
  'wb.severity.warning': '警告',
  'wb.severity.info': '提示',
  'wb.decisionsTitle': '决策记录（{count}）',
  'wb.decisionsAll': '全部（{count}）',
  'wb.autonomyAgentTab': '智能体自主',
  'wb.autonomyUserTab': '用户主导',
  'wb.autonomy.agent-autonomous': '智能体自主',
  'wb.autonomy.user-directed': '用户主导',
  'wb.alternatives': '考虑过的备选方案：',
  'wb.changedFilesTitle': '变更文件（{count}）',
  'wb.searchPlaceholder': '筛选文件或符号（/）',
  'wb.lenses': '视角：',
  'wb.all': '全部',
  'wb.filesAll': '全部（{count}）',
  'wb.filterLogic': '仅逻辑',
  'wb.filterTests': '测试',
  'wb.filterDocs': '文档',
  'wb.noMatch': '没有符合当前筛选条件的文件。',
  'wb.markReviewed': '标记为本次会话已核对',
  'wb.unexplainedBadge': '未引用',
  'wb.showSummary': '显示摘要',
  'wb.showRawDiff': '显示原始差异',
  'wb.importance.high': '高',
  'wb.importance.medium': '中',
  'wb.importance.low': '低',
  'wb.nodeKind.service': '服务',
  'wb.nodeKind.component': '组件',
  'wb.nodeKind.database': '数据库',
  'wb.nodeKind.actor': '参与者',
  'wb.nodeKind.function': '函数',
  'wb.nodeKind.entity': '实体',
  'wb.changeStatus.added': '新增',
  'wb.changeStatus.modified': '已修改',
  'wb.changeStatus.deleted': '已删除',
  'wb.changeStatus.unchanged': '未变更',

  'serviceClient.noService': 'Whiteboard 本地服务尚未获批准。请在 设置 → 扩展 中启用。',
  'serviceClient.disabled': 'Whiteboard 扩展已在 设置 → 扩展 中禁用。',
  'serviceClient.invalidJson': '来自服务的无效 JSON（{status}）。',
  'serviceClient.httpStatus': '服务返回了 HTTP {status}',

  'serviceError.BODY_TOO_LARGE': '请求体过大。',
  'serviceError.DIR_REQUIRED': '缺少必需的 "dir" 查询参数。',
  'serviceError.PROJECT_DIR_NOT_FOUND': '未找到项目目录：{projectDir}',
  'serviceError.INVALID_INTEGER_PARAM': '整数参数 "{value}" 无效。',
  'serviceError.BODY_INVALID_JSON': '请求体必须是有效的 JSON。',
  'serviceError.BODY_NOT_OBJECT': '请求体必须是 JSON 对象。',
  'serviceError.OVERRIDES_NOT_ARRAY': '"overrides" 必须是数组。',
  'serviceError.UNAUTHORIZED': '未授权',
  'serviceError.INVALID_SESSION_EVENT': '会话事件负载无效。',
  'serviceError.INVALID_DECISION_TRACKING': 'decisionTracking 必须是 "on-demand" 或 "live-loop"。',
  'serviceError.INVALID_BASE_REF': 'baseRef "{ref}" 无效。',
  'serviceError.INVALID_HEAD_REF': 'headRef "{ref}" 无效。',
  'serviceError.SUMMARY_REQUIRED': '必须提供 Review "summary"。',
  'serviceError.INVALID_REVIEW_ID': 'reviewId "{reviewId}" 无效。',
  'serviceError.REVIEW_NOT_FOUND': '未找到评审 "{reviewId}"。',
  'serviceError.NO_VALID_OVERRIDES': '未提供有效的 hunk 覆盖项。',
  'serviceError.INVALID_EXPORT_FORMAT': 'format 必须是 "html" 或 "markdown"。',
  'serviceError.NOT_FOUND': '未找到接口',
  'serviceError.INTERNAL_ERROR': '服务内部错误',
  'serviceError.INVALID_FILE_PATH': '相对文件路径无效。',
  'serviceError.PATH_ESCAPES_PROJECT': '路径越出项目目录。',
  'serviceError.SYMLINK_ESCAPES_PROJECT': '符号链接目标越出项目目录。',
  'serviceError.FILE_NOT_FOUND': '未找到文件：{path}',
  'serviceError.NOT_REGULAR_FILE': '目标不是普通文件：{path}',
  'serviceError.INVALID_TAGS': '标签无效。',
};

let currentLocale: Locale = 'en';
const listeners = new Set<() => void>();

/** Current UI locale for synchronous callers; starts at 'en' and never probes the host environment. */
export function getLocale(): Locale {
  return currentLocale;
}

/** Switches the global locale and notifies React subscribers. */
export function setLocale(next: Locale): void {
  if (next !== 'en' && next !== 'zh') return;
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
  const table = locale === 'zh' ? ZH : EN;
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

/** Persisted preference parser; anything other than auto/zh/en becomes auto. */
export function parseLocalePreference(raw: unknown): LocalePreference {
  if (raw === 'auto' || raw === 'zh' || raw === 'en') return raw;
  return 'auto';
}

/** Normalizes an incoming service locale value; zh* becomes zh, everything else en. */
export function normalizeLocale(raw: unknown): Locale {
  return typeof raw === 'string' && raw.toLowerCase().startsWith('zh') ? 'zh' : 'en';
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

/** Resolves a preference (auto|zh|en) against browser language tags; first tag zh* means zh. */
export function resolveLocale(
  pref: LocalePreference | string,
  tags?: readonly unknown[],
): Locale {
  if (pref === 'zh' || pref === 'en') return pref;
  const first = (typeof tags?.[0] === 'string' ? (tags[0] as string) : '').toLowerCase().trim();
  return first.startsWith('zh') ? 'zh' : 'en';
}

/** Returns only the wb.* keys for embedding into a self-contained HTML export. */
export function viewerMessages(locale: Locale): Record<string, string> {
  const table = locale === 'zh' ? ZH : EN;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(table)) {
    if (key.startsWith('wb.')) out[key] = value;
  }
  return out;
}
