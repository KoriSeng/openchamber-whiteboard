import type {
  CodeAnchor,
  DecisionEntry,
  DiagramNode,
  WhiteboardReview,
} from './schema.ts';
import type { Locale } from './i18n.ts';

function formatAnchor(anchor?: CodeAnchor): string {
  if (!anchor) return '';
  const range = anchor.endLine ? `${anchor.startLine}-${anchor.endLine}` : `${anchor.startLine}`;
  const symbolPart = anchor.symbol ? ` (${anchor.symbol})` : '';
  return `${anchor.filePath}:${range}${symbolPart}`;
}

/** Shared review reference heading used by the challenge/unexplained-file prompts (en/zh). */
function reviewRefHeading(review: WhiteboardReview, locale: Locale): string {
  if (locale === 'zh-CN') {
    return `关于 Whiteboard 评审 \`${review.id}\`（${review.baseRef}...${review.headRef}）：`;
  }
  return `Regarding Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}):`;
}

/** Builds the composer prompt asking OpenCode to generate a full Whiteboard review. */
export function buildWhiteboardReviewPrompt(
  directory: string | null,
  sessionTitle?: string,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    const scope = directory ? `（项目目录：\`${directory}\`）` : '';
    const titleHint = sessionTitle ? `（会话：“${sessionTitle}”）` : '';
    return [
      `创建一份 Whiteboard 评审${scope}${titleHint}，对比当前分支与其基准分支（例如 \`main\` 或 \`HEAD~1\`）。`,
      '1. 调用 `whiteboard_create_review`，传入 `baseRef`、`headRef` 和简洁的 `summary`。',
      '2. 调用 `whiteboard_add_diagram` 绘制架构和/或时序流程变更，确保每个被修改的节点和边都包含有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
      '3. 调用 `whiteboard_annotate_diff`，为任何大型或复杂的被修改函数提供易读的 `pseudocode` 摘要。',
      '4. 调用 `whiteboard_add_decision` 记录关键实现选择（`agent-autonomous` 与 `user-directed`）、考虑过的备选方案以及代码 `anchors`。',
      '5. 可选：调用 `whiteboard_set_lenses` 将变更文件分组成逻辑评审章节，并调用 `whiteboard_add_callout` 标注破坏性变更、安全检查或不变量。',
    ].join('\n');
  }
  const scope = directory ? ` in \`${directory}\`` : '';
  const titleHint = sessionTitle ? ` (session: "${sessionTitle}")` : '';
  return [
    `Create a Whiteboard review${scope}${titleHint} comparing the current branch against its base branch (e.g. \`main\` or \`HEAD~1\`).`,
    '1. Call `whiteboard_create_review` with `baseRef`, `headRef`, and a concise `summary`.',
    '2. Call `whiteboard_add_diagram` for the architecture and/or sequence flow changes, ensuring every modified node and edge includes a valid `anchor` (`filePath`, `startLine`, optional `endLine`, `symbol`).',
    '3. Call `whiteboard_annotate_diff` with readable `pseudocode` summaries for any large or complex modified functions.',
    '4. Call `whiteboard_add_decision` for key implementation choices (`agent-autonomous` vs `user-directed`), alternatives considered, and code `anchors`.',
    '5. Optionally call `whiteboard_set_lenses` to group changed files into logical review chapters, and `whiteboard_add_callout` for breaking changes, security checks, or invariants.',
  ].join('\n');
}

/** Builds a composer prompt asking OpenCode to explain a codebase data flow in Whiteboard. */
export function buildExplainFlowPrompt(
  topic: string,
  directory: string | null,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    const cleanTopic = topic.trim() || '主要请求与数据流';
    const scope = directory ? `（项目目录：\`${directory}\`）` : '';
    return [
      `绘制一份实时 Whiteboard 讲解，说明“${cleanTopic}”${scope}。`,
      '1. 追踪此流程涉及的实际源码。',
      `2. 调用 \`whiteboard_create_review\`，传入 \`mode: "explain"\` 和 \`summary: "数据流：${cleanTopic}"\`（无需 \`baseRef\`）。`,
      '3. 调用 `whiteboard_add_diagram`（`type: "sequence"` 或 `"architecture"`），在边上标注编号 `order`（`1, 2, 3...`），并为每个节点和边提供有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
      '4. 可选：调用 `whiteboard_add_decision` 记录发现的关键不变量、边界情况或设计选择。',
    ].join('\n');
  }
  const cleanTopic = topic.trim() || 'the main request and data flow';
  const scope = directory ? ` in \`${directory}\`` : '';
  return [
    `Explain "${cleanTopic}"${scope} by drawing a live Whiteboard walkthrough.`,
    '1. Trace the actual source code involved in this flow.',
    `2. Call \`whiteboard_create_review\` with \`mode: "explain"\` and \`summary: "Data flow: ${cleanTopic}"\` (no \`baseRef\` needed).`,
    '3. Call `whiteboard_add_diagram` (`type: "sequence"` or `"architecture"`) with numbered `order` (`1, 2, 3...`) on edges and valid `anchor`s (`filePath`, `startLine`, optional `endLine`, `symbol`) on every node and edge.',
    '4. Optionally call `whiteboard_add_decision` for key invariants, edge cases, or design choices discovered.',
  ].join('\n');
}

/** Builds a targeted claim-challenge prompt for a diagram node. */
export function buildNodeChallengePrompt(
  review: WhiteboardReview,
  node: DiagramNode,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    const lines = [
      reviewRefHeading(review, locale),
      `节点：**${node.label}**（${node.kind}${node.changeStatus ? `，${node.changeStatus}` : ''}）`,
      `声明的摘要：“${node.summary}”`,
    ];
    if (node.anchor) {
      lines.push(`锚定代码：\`${formatAnchor(node.anchor)}\``);
    }
    lines.push(
      '',
      '请对照实际代码核实此节点，说明其实现、边界契约与假设是否成立——如有不符请修正。',
    );
    return lines.join('\n');
  }
  const lines = [
    reviewRefHeading(review, locale),
    `Node: **${node.label}** (${node.kind}${node.changeStatus ? `, ${node.changeStatus}` : ''})`,
    `Claimed summary: "${node.summary}"`,
  ];
  if (node.anchor) {
    lines.push(`Anchored code: \`${formatAnchor(node.anchor)}\``);
  }
  lines.push(
    '',
    'Please verify this node against the actual code and explain whether the implementation, edge contracts, and assumptions hold—or fix any discrepancy.',
  );
  return lines.join('\n');
}

/** Builds a targeted claim-challenge prompt for an autonomous or user-directed decision entry. */
export function buildDecisionChallengePrompt(
  review: WhiteboardReview,
  decision: DecisionEntry,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    const lines = [
      reviewRefHeading(review, locale),
      `决策（${decision.autonomy}）：**${decision.title}**`,
      `理由：“${decision.rationale}”`,
    ];
    if (decision.alternativesConsidered && decision.alternativesConsidered.length > 0) {
      lines.push(`考虑过的备选方案：${decision.alternativesConsidered.join('；')}`);
    }
    if (decision.anchors.length > 0) {
      lines.push(`锚点：${decision.anchors.map((a) => `\`${formatAnchor(a)}\``).join('，')}`);
    }
    lines.push(
      '',
      '我们来复盘这个决策：为什么选择这种做法而不是备选方案？是否需要调整？',
    );
    return lines.join('\n');
  }
  const lines = [
    reviewRefHeading(review, locale),
    `Decision (${decision.autonomy}): **${decision.title}**`,
    `Rationale: "${decision.rationale}"`,
  ];
  if (decision.alternativesConsidered && decision.alternativesConsidered.length > 0) {
    lines.push(`Alternatives considered: ${decision.alternativesConsidered.join('; ')}`);
  }
  if (decision.anchors.length > 0) {
    lines.push(`Anchors: ${decision.anchors.map((a) => `\`${formatAnchor(a)}\``).join(', ')}`);
  }
  lines.push(
    '',
    'Let us review this decision: why was this approach chosen over the alternatives, and should we adjust it?',
  );
  return lines.join('\n');
}

/** Builds a prompt asking OpenCode to refresh a stale Whiteboard review against new commits. */
export function buildRefreshReviewPrompt(
  review: WhiteboardReview,
  commitsBehind: number,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    const ref = `Whiteboard 评审 \`${review.id}\`（${review.baseRef}...${review.headRef}）`;
    return [
      commitsBehind > 0 ? `${ref}已落后 ${commitsBehind} 个新提交。` : `${ref}之后已有更新的提交。`,
      '请检查更新后的分支差异：要么用新的图示/批注/决策更新这份评审，要么新建一份覆盖最新变更的 Whiteboard 评审。',
    ].join('\n');
  }
  const behindLabel =
    commitsBehind > 0 ? `${commitsBehind} new commit${commitsBehind === 1 ? '' : 's'}` : 'newer commits';
  return [
    `Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}) is now outdated by ${behindLabel}.`,
    'Please inspect the updated branch diff and either update this review with new diagrams / annotations / decisions or create a fresh Whiteboard review covering the latest changes.',
  ].join('\n');
}

/** Builds a prompt asking OpenCode why a logic file in the diff has no anchors in the review. */
export function buildUnexplainedFilePrompt(
  review: WhiteboardReview,
  filePath: string,
  locale: Locale = 'en',
): string {
  if (locale === 'zh-CN') {
    return [
      reviewRefHeading(review, locale),
      `已修改的逻辑文件 \`${filePath}\` 未在此评审的任何图示节点、边、决策或伪代码摘要中被引用。`,
      '',
      '请说明此文件为何被修改；如相关，请补充一个图示节点或决策锚点，将其关联到这份评审。',
    ].join('\n');
  }
  return [
    reviewRefHeading(review, locale),
    `Modified logic file \`${filePath}\` is not referenced by any diagram node, edge, decision, or pseudocode summary in this review.`,
    '',
    'Please explain why this file was changed and add a diagram node or decision anchor linking it to the review if relevant.',
  ].join('\n');
}
