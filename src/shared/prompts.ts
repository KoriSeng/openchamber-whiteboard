import type {
  CodeAnchor,
  DecisionEntry,
  DiagramNode,
  WhiteboardReview,
} from './schema.ts';

function formatAnchor(anchor?: CodeAnchor): string {
  if (!anchor) return '';
  const range = anchor.endLine ? `${anchor.startLine}-${anchor.endLine}` : `${anchor.startLine}`;
  const symbolPart = anchor.symbol ? ` (${anchor.symbol})` : '';
  return `${anchor.filePath}:${range}${symbolPart}`;
}

/** Builds the composer prompt asking OpenCode to generate a full Whiteboard review. */
export function buildWhiteboardReviewPrompt(
  directory: string | null,
  sessionTitle?: string,
): string {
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
export function buildExplainFlowPrompt(topic: string, directory: string | null): string {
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
export function buildNodeChallengePrompt(review: WhiteboardReview, node: DiagramNode): string {
  const lines = [
    `Regarding Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}):`,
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
): string {
  const lines = [
    `Regarding Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}):`,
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
export function buildRefreshReviewPrompt(review: WhiteboardReview, commitsBehind: number): string {
  const behindLabel =
    commitsBehind > 0 ? `${commitsBehind} new commit${commitsBehind === 1 ? '' : 's'}` : 'newer commits';
  return [
    `Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}) is now outdated by ${behindLabel}.`,
    'Please inspect the updated branch diff and either update this review with new diagrams / annotations / decisions or create a fresh Whiteboard review covering the latest changes.',
  ].join('\n');
}

/** Builds a prompt asking OpenCode why a logic file in the diff has no anchors in the review. */
export function buildUnexplainedFilePrompt(review: WhiteboardReview, filePath: string): string {
  return [
    `Regarding Whiteboard review \`${review.id}\` (${review.baseRef}...${review.headRef}):`,
    `Modified logic file \`${filePath}\` is not referenced by any diagram node, edge, decision, or pseudocode summary in this review.`,
    '',
    'Please explain why this file was changed and add a diagram node or decision anchor linking it to the review if relevant.',
  ].join('\n');
}
