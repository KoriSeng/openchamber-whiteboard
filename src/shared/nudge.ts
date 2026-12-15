import type { WorkspaceChangeStatus } from './schema.ts';

export type AutoReviewMode = 'off' | 'nudge' | 'auto-draft';
export type DecisionTrackingMode = 'on-demand' | 'live-loop';

export interface AutoReviewSettings {
  mode: AutoReviewMode;
  minLogicFiles: number;
  decisionTracking: DecisionTrackingMode;
}

export const DEFAULT_AUTO_REVIEW_MODE: AutoReviewMode = 'nudge';
export const DEFAULT_MIN_LOGIC_FILES = 3;
export const DEFAULT_DECISION_TRACKING_MODE: DecisionTrackingMode = 'on-demand';

export const LIVE_LOOP_DECISION_INSTRUCTION = [
  'Whiteboard Live Decision Tracking is enabled for this workspace.',
  'When you make a non-trivial autonomous implementation choice not explicitly directed by the user (architecture, dependency/library choice, API/schema contract, error-handling fallback, or concurrency/security invariant), record it mid-task via `whiteboard_add_decision` with `autonomy: "agent-autonomous"`, concise `rationale`, `alternativesConsidered`, and grounded `anchors`.',
  'Reuse an existing branch review from `whiteboard_list_reviews` if one exists for the current branch; otherwise create one with `whiteboard_create_review` first. Skip trivial formatting or naming edits.',
].join('\n');

export interface ReviewNudgeEvaluation {
  shouldNudge: boolean;
  shouldAutoDraft: boolean;
  badgeCount: number | null;
  statusKey: string | null;
}

/** Parses persisted AutoReviewSettings with safe defaults and clamped thresholds. */
export function parseAutoReviewSettings(raw: unknown): AutoReviewSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      mode: DEFAULT_AUTO_REVIEW_MODE,
      minLogicFiles: DEFAULT_MIN_LOGIC_FILES,
      decisionTracking: DEFAULT_DECISION_TRACKING_MODE,
    };
  }
  const obj = raw as Record<string, unknown>;
  const mode: AutoReviewMode =
    obj.mode === 'off' || obj.mode === 'nudge' || obj.mode === 'auto-draft'
      ? obj.mode
      : DEFAULT_AUTO_REVIEW_MODE;

  const rawMin =
    typeof obj.minLogicFiles === 'number' && Number.isFinite(obj.minLogicFiles)
      ? Math.floor(obj.minLogicFiles)
      : DEFAULT_MIN_LOGIC_FILES;
  const minLogicFiles = Math.min(50, Math.max(1, rawMin));

  const decisionTracking: DecisionTrackingMode =
    obj.decisionTracking === 'on-demand' || obj.decisionTracking === 'live-loop'
      ? obj.decisionTracking
      : DEFAULT_DECISION_TRACKING_MODE;

  return { mode, minLogicFiles, decisionTracking };
}

/** Evaluates whether the current workspace diff warrants a Whiteboard nudge badge or auto-draft. */
export function evaluateReviewNudge(
  status: WorkspaceChangeStatus | null,
  settings: AutoReviewSettings,
  dismissedKey: string | null,
): ReviewNudgeEvaluation {
  const statusKey = status?.headSha ? `${status.baseRef}:${status.headSha}` : null;

  if (
    !status ||
    settings.mode === 'off' ||
    status.hasFreshReview ||
    status.logicFiles < settings.minLogicFiles ||
    (statusKey !== null && statusKey === dismissedKey)
  ) {
    return {
      shouldNudge: false,
      shouldAutoDraft: false,
      badgeCount: null,
      statusKey,
    };
  }

  return {
    shouldNudge: settings.mode === 'nudge',
    shouldAutoDraft: settings.mode === 'auto-draft',
    badgeCount: Math.min(999, Math.max(1, status.logicFiles)),
    statusKey,
  };
}
