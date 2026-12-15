import type { WorkspaceChangeStatus } from './schema.ts';

export type AutoReviewMode = 'off' | 'nudge' | 'auto-draft';

export interface AutoReviewSettings {
  mode: AutoReviewMode;
  minLogicFiles: number;
}

export const DEFAULT_AUTO_REVIEW_MODE: AutoReviewMode = 'nudge';
export const DEFAULT_MIN_LOGIC_FILES = 3;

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
    };
  }
  const obj = raw as Record<string, unknown>;
  const mode: AutoReviewMode =
    obj.mode === 'off' || obj.mode === 'nudge' || obj.mode === 'auto-draft'
      ? obj.mode
      : DEFAULT_AUTO_REVIEW_MODE;

  const rawMin = typeof obj.minLogicFiles === 'number' && Number.isFinite(obj.minLogicFiles)
    ? Math.floor(obj.minLogicFiles)
    : DEFAULT_MIN_LOGIC_FILES;
  const minLogicFiles = Math.min(50, Math.max(1, rawMin));

  return { mode, minLogicFiles };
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
