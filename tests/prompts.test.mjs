import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildDecisionChallengePrompt,
  buildExplainFlowPrompt,
  buildNodeChallengePrompt,
  buildRefreshReviewPrompt,
  buildUnexplainedFilePrompt,
  buildWhiteboardReviewPrompt,
} from '../src/shared/prompts.ts';

function makeReview() {
  return {
    id: 'rev_prompt_1',
    projectDir: '/tmp/projects/demo',
    mode: 'diff',
    baseRef: 'main',
    headRef: 'feat/prompts',
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T01:00:00.000Z',
    summary: 'Prompt localization',
    diagrams: [],
    hunkOverrides: [],
    decisions: [],
    callouts: [],
    lenses: [],
  };
}

function makeNode(overrides = {}) {
  return {
    id: 'n1',
    label: 'BillingApi',
    kind: 'service',
    summary: 'Handles checkout requests',
    changeStatus: 'modified',
    anchor: { filePath: 'src/billing.ts', startLine: 10, endLine: 24, symbol: 'createBill' },
    ...overrides,
  };
}

function makeDecision(overrides = {}) {
  return {
    id: 'dec1',
    title: 'Retry on timeout',
    rationale: 'Upstream is flaky',
    alternativesConsidered: ['Fail fast', 'Queue for later'],
    autonomy: 'agent-autonomous',
    anchors: [
      { filePath: 'src/retry.ts', startLine: 5, symbol: 'withRetry' },
      { filePath: 'src/retry.ts', startLine: 30 },
    ],
    ...overrides,
  };
}

const REVIEW_HEADING_EN = 'Regarding Whiteboard review `rev_prompt_1` (main...feat/prompts):';
const REVIEW_HEADING_ZH = '关于 Whiteboard 评审 `rev_prompt_1`（main...feat/prompts）：';

describe('composer prompt builders (locale-aware)', () => {
  it('pins full English snapshots for all six builders and their conditional lines', () => {
    const review = makeReview();
    const node = makeNode();
    const decision = makeDecision();

    assert.equal(
      buildWhiteboardReviewPrompt('/tmp/projects/demo', 'Fix checkout'),
      [
        'Create a Whiteboard review in `/tmp/projects/demo` (session: "Fix checkout") comparing the current branch against its base branch (e.g. `main` or `HEAD~1`).',
        '1. Call `whiteboard_create_review` with `baseRef`, `headRef`, and a concise `summary`.',
        '2. Call `whiteboard_add_diagram` for the architecture and/or sequence flow changes, ensuring every modified node and edge includes a valid `anchor` (`filePath`, `startLine`, optional `endLine`, `symbol`).',
        '3. Call `whiteboard_annotate_diff` with readable `pseudocode` summaries for any large or complex modified functions.',
        '4. Call `whiteboard_add_decision` for key implementation choices (`agent-autonomous` vs `user-directed`), alternatives considered, and code `anchors`.',
        '5. Optionally call `whiteboard_set_lenses` to group changed files into logical review chapters, and `whiteboard_add_callout` for breaking changes, security checks, or invariants.',
      ].join('\n'),
    );

    assert.equal(
      buildExplainFlowPrompt('checkout flow', '/tmp/projects/demo'),
      [
        'Explain "checkout flow" in `/tmp/projects/demo` by drawing a live Whiteboard walkthrough.',
        '1. Trace the actual source code involved in this flow.',
        '2. Call `whiteboard_create_review` with `mode: "explain"` and `summary: "Data flow: checkout flow"` (no `baseRef` needed).',
        '3. Call `whiteboard_add_diagram` (`type: "sequence"` or `"architecture"`) with numbered `order` (`1, 2, 3...`) on edges and valid `anchor`s (`filePath`, `startLine`, optional `endLine`, `symbol`) on every node and edge.',
        '4. Optionally call `whiteboard_add_decision` for key invariants, edge cases, or design choices discovered.',
      ].join('\n'),
    );

    assert.equal(
      buildNodeChallengePrompt(review, node),
      [
        REVIEW_HEADING_EN,
        'Node: **BillingApi** (service, modified)',
        'Claimed summary: "Handles checkout requests"',
        'Anchored code: `src/billing.ts:10-24 (createBill)`',
        '',
        'Please verify this node against the actual code and explain whether the implementation, edge contracts, and assumptions hold—or fix any discrepancy.',
      ].join('\n'),
    );
    assert.equal(
      buildNodeChallengePrompt(review, makeNode({ anchor: undefined, changeStatus: undefined })),
      [
        REVIEW_HEADING_EN,
        'Node: **BillingApi** (service)',
        'Claimed summary: "Handles checkout requests"',
        '',
        'Please verify this node against the actual code and explain whether the implementation, edge contracts, and assumptions hold—or fix any discrepancy.',
      ].join('\n'),
    );

    assert.equal(
      buildDecisionChallengePrompt(review, decision),
      [
        REVIEW_HEADING_EN,
        'Decision (agent-autonomous): **Retry on timeout**',
        'Rationale: "Upstream is flaky"',
        'Alternatives considered: Fail fast; Queue for later',
        'Anchors: `src/retry.ts:5 (withRetry)`, `src/retry.ts:30`',
        '',
        'Let us review this decision: why was this approach chosen over the alternatives, and should we adjust it?',
      ].join('\n'),
    );
    assert.equal(
      buildDecisionChallengePrompt(
        review,
        makeDecision({ alternativesConsidered: [], anchors: [] }),
      ),
      [
        REVIEW_HEADING_EN,
        'Decision (agent-autonomous): **Retry on timeout**',
        'Rationale: "Upstream is flaky"',
        '',
        'Let us review this decision: why was this approach chosen over the alternatives, and should we adjust it?',
      ].join('\n'),
    );

    const refreshTail =
      'Please inspect the updated branch diff and either update this review with new diagrams / annotations / decisions or create a fresh Whiteboard review covering the latest changes.';
    assert.equal(
      buildRefreshReviewPrompt(review, 0),
      [`Whiteboard review \`rev_prompt_1\` (main...feat/prompts) is now outdated by newer commits.`, refreshTail].join('\n'),
    );
    assert.equal(
      buildRefreshReviewPrompt(review, 1),
      [`Whiteboard review \`rev_prompt_1\` (main...feat/prompts) is now outdated by 1 new commit.`, refreshTail].join('\n'),
    );
    assert.equal(
      buildRefreshReviewPrompt(review, 2),
      [`Whiteboard review \`rev_prompt_1\` (main...feat/prompts) is now outdated by 2 new commits.`, refreshTail].join('\n'),
    );
    assert.equal(
      buildRefreshReviewPrompt(review, 3),
      [`Whiteboard review \`rev_prompt_1\` (main...feat/prompts) is now outdated by 3 new commits.`, refreshTail].join('\n'),
    );

    assert.equal(
      buildUnexplainedFilePrompt(review, 'src/billing.ts'),
      [
        REVIEW_HEADING_EN,
        'Modified logic file `src/billing.ts` is not referenced by any diagram node, edge, decision, or pseudocode summary in this review.',
        '',
        'Please explain why this file was changed and add a diagram node or decision anchor linking it to the review if relevant.',
      ].join('\n'),
    );
  });

  it('pins full Chinese snapshots for all six builders (with and without directory/sessionTitle)', () => {
    const review = makeReview();
    const node = makeNode();
    const decision = makeDecision();

    assert.equal(
      buildWhiteboardReviewPrompt('/tmp/projects/demo', 'Fix checkout', 'zh-CN'),
      [
        '创建一份 Whiteboard 评审（项目目录：`/tmp/projects/demo`）（会话：“Fix checkout”），对比当前分支与其基准分支（例如 `main` 或 `HEAD~1`）。',
        '1. 调用 `whiteboard_create_review`，传入 `baseRef`、`headRef` 和简洁的 `summary`。',
        '2. 调用 `whiteboard_add_diagram` 绘制架构和/或时序流程变更，确保每个被修改的节点和边都包含有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
        '3. 调用 `whiteboard_annotate_diff`，为任何大型或复杂的被修改函数提供易读的 `pseudocode` 摘要。',
        '4. 调用 `whiteboard_add_decision` 记录关键实现选择（`agent-autonomous` 与 `user-directed`）、考虑过的备选方案以及代码 `anchors`。',
        '5. 可选：调用 `whiteboard_set_lenses` 将变更文件分组成逻辑评审章节，并调用 `whiteboard_add_callout` 标注破坏性变更、安全检查或不变量。',
      ].join('\n'),
    );
    assert.equal(
      buildWhiteboardReviewPrompt(null, undefined, 'zh-CN'),
      [
        '创建一份 Whiteboard 评审，对比当前分支与其基准分支（例如 `main` 或 `HEAD~1`）。',
        '1. 调用 `whiteboard_create_review`，传入 `baseRef`、`headRef` 和简洁的 `summary`。',
        '2. 调用 `whiteboard_add_diagram` 绘制架构和/或时序流程变更，确保每个被修改的节点和边都包含有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
        '3. 调用 `whiteboard_annotate_diff`，为任何大型或复杂的被修改函数提供易读的 `pseudocode` 摘要。',
        '4. 调用 `whiteboard_add_decision` 记录关键实现选择（`agent-autonomous` 与 `user-directed`）、考虑过的备选方案以及代码 `anchors`。',
        '5. 可选：调用 `whiteboard_set_lenses` 将变更文件分组成逻辑评审章节，并调用 `whiteboard_add_callout` 标注破坏性变更、安全检查或不变量。',
      ].join('\n'),
    );

    assert.equal(
      buildExplainFlowPrompt('checkout flow', '/tmp/projects/demo', 'zh-CN'),
      [
        '绘制一份实时 Whiteboard 讲解，说明“checkout flow”（项目目录：`/tmp/projects/demo`）。',
        '1. 追踪此流程涉及的实际源码。',
        '2. 调用 `whiteboard_create_review`，传入 `mode: "explain"` 和 `summary: "数据流：checkout flow"`（无需 `baseRef`）。',
        '3. 调用 `whiteboard_add_diagram`（`type: "sequence"` 或 `"architecture"`），在边上标注编号 `order`（`1, 2, 3...`），并为每个节点和边提供有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
        '4. 可选：调用 `whiteboard_add_decision` 记录发现的关键不变量、边界情况或设计选择。',
      ].join('\n'),
    );

    assert.equal(
      buildNodeChallengePrompt(review, node, 'zh-CN'),
      [
        REVIEW_HEADING_ZH,
        '节点：**BillingApi**（service，modified）',
        '声明的摘要：“Handles checkout requests”',
        '锚定代码：`src/billing.ts:10-24 (createBill)`',
        '',
        '请对照实际代码核实此节点，说明其实现、边界契约与假设是否成立——如有不符请修正。',
      ].join('\n'),
    );

    assert.equal(
      buildDecisionChallengePrompt(review, decision, 'zh-CN'),
      [
        REVIEW_HEADING_ZH,
        '决策（agent-autonomous）：**Retry on timeout**',
        '理由：“Upstream is flaky”',
        '考虑过的备选方案：Fail fast；Queue for later',
        '锚点：`src/retry.ts:5 (withRetry)`，`src/retry.ts:30`',
        '',
        '我们来复盘这个决策：为什么选择这种做法而不是备选方案？是否需要调整？',
      ].join('\n'),
    );

    assert.equal(
      buildRefreshReviewPrompt(review, 2, 'zh-CN'),
      [
        'Whiteboard 评审 `rev_prompt_1`（main...feat/prompts）已落后 2 个新提交。',
        '请检查更新后的分支差异：要么用新的图示/批注/决策更新这份评审，要么新建一份覆盖最新变更的 Whiteboard 评审。',
      ].join('\n'),
    );

    assert.equal(
      buildUnexplainedFilePrompt(review, 'src/billing.ts', 'zh-CN'),
      [
        REVIEW_HEADING_ZH,
        '已修改的逻辑文件 `src/billing.ts` 未在此评审的任何图示节点、边、决策或伪代码摘要中被引用。',
        '',
        '请说明此文件为何被修改；如相关，请补充一个图示节点或决策锚点，将其关联到这份评审。',
      ].join('\n'),
    );
  });

  it('pins full Chinese snapshots for boundary branches (empty topic, commits behind 0/1/3, bare node/decision)', () => {
    const review = makeReview();

    assert.equal(
      buildExplainFlowPrompt('   ', null, 'zh-CN'),
      [
        '绘制一份实时 Whiteboard 讲解，说明“主要请求与数据流”。',
        '1. 追踪此流程涉及的实际源码。',
        '2. 调用 `whiteboard_create_review`，传入 `mode: "explain"` 和 `summary: "数据流：主要请求与数据流"`（无需 `baseRef`）。',
        '3. 调用 `whiteboard_add_diagram`（`type: "sequence"` 或 `"architecture"`），在边上标注编号 `order`（`1, 2, 3...`），并为每个节点和边提供有效的 `anchor`（`filePath`、`startLine`，可选 `endLine`、`symbol`）。',
        '4. 可选：调用 `whiteboard_add_decision` 记录发现的关键不变量、边界情况或设计选择。',
      ].join('\n'),
    );

    const refreshZhTail =
      '请检查更新后的分支差异：要么用新的图示/批注/决策更新这份评审，要么新建一份覆盖最新变更的 Whiteboard 评审。';
    assert.equal(
      buildRefreshReviewPrompt(review, 0, 'zh-CN'),
      [`Whiteboard 评审 \`rev_prompt_1\`（main...feat/prompts）之后已有更新的提交。`, refreshZhTail].join('\n'),
    );
    assert.equal(
      buildRefreshReviewPrompt(review, 1, 'zh-CN'),
      [`Whiteboard 评审 \`rev_prompt_1\`（main...feat/prompts）已落后 1 个新提交。`, refreshZhTail].join('\n'),
    );
    assert.equal(
      buildRefreshReviewPrompt(review, 3, 'zh-CN'),
      [`Whiteboard 评审 \`rev_prompt_1\`（main...feat/prompts）已落后 3 个新提交。`, refreshZhTail].join('\n'),
    );

    assert.equal(
      buildNodeChallengePrompt(review, makeNode({ anchor: undefined, changeStatus: undefined }), 'zh-CN'),
      [
        REVIEW_HEADING_ZH,
        '节点：**BillingApi**（service）',
        '声明的摘要：“Handles checkout requests”',
        '',
        '请对照实际代码核实此节点，说明其实现、边界契约与假设是否成立——如有不符请修正。',
      ].join('\n'),
    );

    assert.equal(
      buildDecisionChallengePrompt(
        review,
        makeDecision({ alternativesConsidered: [], anchors: [] }),
        'zh-CN',
      ),
      [
        REVIEW_HEADING_ZH,
        '决策（agent-autonomous）：**Retry on timeout**',
        '理由：“Upstream is flaky”',
        '',
        '我们来复盘这个决策：为什么选择这种做法而不是备选方案？是否需要调整？',
      ].join('\n'),
    );
  });
});
