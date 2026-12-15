import '@xyflow/react/dist/style.css';
import './canvas.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { connectHost, type HostClient, type JsonValue } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { findUnexplainedLogicFiles, normalizeRelPath } from '../shared/coverage.ts';
import {
  buildDecisionChallengePrompt,
  buildExplainFlowPrompt,
  buildNodeChallengePrompt,
  buildRefreshReviewPrompt,
  buildUnexplainedFilePrompt,
  buildWhiteboardReviewPrompt,
} from '../shared/prompts.ts';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  DecisionEntry,
  DiagramNode,
  FileSnippetResponse,
  ReviewFreshness,
  WhiteboardReview,
  WhiteboardReviewSummary,
} from '../shared/schema.ts';
import { describeServiceError, fetchServiceJson } from '../shared/serviceClient.ts';
import { CodeSnippetCard } from './CodeSnippetCard.tsx';
import { DecisionLog } from './DecisionLog.tsx';
import { DiagramCanvas, type SelectionTarget } from './DiagramCanvas.tsx';
import { DiffDrawer } from './DiffDrawer.tsx';
import { FlowWalkthrough } from './FlowWalkthrough.tsx';
import type { LayoutDensity } from './layout.ts';

type DrawerTab = 'flow' | 'diff' | 'decisions';

function isExplainReview(item: { mode?: string; baseRef?: string } | null | undefined): boolean {
  if (!item) return false;
  return item.mode === 'explain' || !item.baseRef?.trim();
}

function PageApp({ host }: { host: HostClient }) {
  const [directory, setDirectory] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<WhiteboardReviewSummary[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [review, setReview] = useState<WhiteboardReview | null>(null);
  const [activeDiagramId, setActiveDiagramId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('diff');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [canvasPercent, setCanvasPercent] = useState(56);
  const [files, setFiles] = useState<ClassifiedFileDiff[]>([]);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [selectedAnchor, setSelectedAnchor] = useState<CodeAnchor | null>(null);
  const [snippet, setSnippet] = useState<FileSnippetResponse | null>(null);
  const [snippetLoading, setSnippetLoading] = useState(false);
  const [snippetError, setSnippetError] = useState<string | null>(null);
  const [explainOpen, setExplainOpen] = useState(false);
  const [flowTopic, setFlowTopic] = useState('');
  const [layoutDensity, setLayoutDensity] = useState<LayoutDensity>('compact');
  const [freshness, setFreshness] = useState<ReviewFreshness | null>(null);
  const [verifiedByReview, setVerifiedByReview] = useState<Record<string, string[]>>({});

  const dirRef = useRef<string | null>(null);
  const activeReviewIdRef = useRef<string | null>(null);
  activeReviewIdRef.current = activeReviewId;
  const mainContainerRef = useRef<HTMLElement | null>(null);

  const loadReviewDetail = useCallback(
    async (targetDir: string, reviewId: string, resetDefaultTab = false) => {
      setDiffLoading(true);
      setDiffError(null);
      try {
        const [fullReview, diffResp] = await Promise.all([
          fetchServiceJson<WhiteboardReview>(host, `/reviews/${encodeURIComponent(reviewId)}`, {
            dir: targetDir,
          }),
          fetchServiceJson<{ files: ClassifiedFileDiff[]; mode?: string; freshness?: ReviewFreshness }>(
            host,
            `/reviews/${encodeURIComponent(reviewId)}/diff`,
            { dir: targetDir },
          ),
        ]);
        setReview(fullReview);
        setFiles(diffResp.files ?? []);
        setFreshness(diffResp.freshness ?? null);
        setActiveDiagramId((prev) =>
          prev && fullReview.diagrams.some((d) => d.id === prev)
            ? prev
            : fullReview.diagrams[0]?.id ?? null,
        );
        if (resetDefaultTab) {
          setDrawerTab(isExplainReview(fullReview) ? 'flow' : 'diff');
        }
      } catch (err) {
        setDiffError(describeServiceError(err).message);
      } finally {
        setDiffLoading(false);
      }
    },
    [host],
  );

  const loadWorkspaceReviews = useCallback(
    async (targetDir: string | null, preferredId?: string | null, isRefresh = false) => {
      if (!targetDir) {
        setSummaries([]);
        setReview(null);
        setFiles([]);
        return;
      }
      setDiffError(null);
      try {
        const [{ reviews }, storedId] = await Promise.all([
          fetchServiceJson<{ reviews: WhiteboardReviewSummary[] }>(host, '/reviews', {
            dir: targetDir,
          }),
          preferredId !== undefined
            ? Promise.resolve(preferredId)
            : host.storage.get('selectedReviewId').catch(() => null),
        ]);
        setSummaries(reviews ?? []);
        const currentActive = activeReviewIdRef.current;
        const candidateId =
          isRefresh && currentActive && reviews.some((r) => r.id === currentActive)
            ? currentActive
            : typeof storedId === 'string' && reviews.some((r) => r.id === storedId)
              ? storedId
              : currentActive && reviews.some((r) => r.id === currentActive)
                ? currentActive
                : reviews[0]?.id ?? null;

        const changedReview = candidateId !== currentActive;
        setActiveReviewId(candidateId);
        if (candidateId) {
          await loadReviewDetail(targetDir, candidateId, changedReview || !isRefresh);
        } else {
          setReview(null);
          setFiles([]);
          setFreshness(null);
        }
      } catch (err) {
        setDiffError(describeServiceError(err).message);
      }
    },
    [host, loadReviewDetail],
  );

  useEffect(() => {
    void host.storage
      .get('layoutDensity')
      .then((val) => {
        if (val === 'compact' || val === 'wide') {
          setLayoutDensity(val);
        }
      })
      .catch(() => {});

    void host.storage
      .get('verifiedFilesByReview')
      .then((val) => {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const parsed: Record<string, string[]> = {};
          for (const [revId, list] of Object.entries(val as Record<string, unknown>)) {
            if (Array.isArray(list)) {
              parsed[revId] = list.filter((p): p is string => typeof p === 'string');
            }
          }
          setVerifiedByReview(parsed);
        }
      })
      .catch(() => {});

    const unsubReady = host.onReady((ctx) => {
      applyHostReady(ctx, document.documentElement);
      if (ctx.directory !== dirRef.current) {
        dirRef.current = ctx.directory;
        setDirectory(ctx.directory);
        void loadWorkspaceReviews(ctx.directory);
      }
    });

    const unsubDir = host.onDirectory((nextDir) => {
      if (nextDir !== dirRef.current) {
        dirRef.current = nextDir;
        setDirectory(nextDir);
        setSelectedAnchor(null);
        setSelectedTargetId(null);
        setSnippet(null);
        void loadWorkspaceReviews(nextDir);
      }
    });

    const unsubEvent = host.onServiceEvent((ev) => {
      if (ev.topic === 'whiteboard:refresh' && dirRef.current) {
        void loadWorkspaceReviews(dirRef.current, undefined, true);
      }
    });

    return () => {
      unsubReady();
      unsubDir();
      unsubEvent();
    };
  }, [host, loadWorkspaceReviews]);

  const inspectAnchor = useCallback(
    async (anchor: CodeAnchor, label: string) => {
      setSelectedLabel(label);
      setSelectedAnchor(anchor);
      setDrawerOpen(true);

      if (!directory) return;

      setSnippetLoading(true);
      setSnippetError(null);

      const start = Math.max(1, anchor.startLine - 5);
      const end = (anchor.endLine ?? anchor.startLine) + 5;

      try {
        const resp = await fetchServiceJson<FileSnippetResponse>(host, '/file', {
          dir: directory,
          path: anchor.filePath,
          start: String(start),
          end: String(end),
        });
        setSnippet(resp);
      } catch (err) {
        setSnippet(null);
        setSnippetError(describeServiceError(err).message);
      } finally {
        setSnippetLoading(false);
      }
    },
    [directory, host],
  );

  const handleSelectTarget = useCallback(
    async (target: SelectionTarget) => {
      setSelectedTargetId(target.id);
      setSelectedLabel(target.label);
      if (!target.anchor) {
        setSelectedAnchor(null);
        setSnippet(null);
        setSnippetError(null);
        return;
      }
      if (!isExplainReview(review) && drawerTab === 'decisions') {
        setDrawerTab('diff');
      }
      await inspectAnchor(target.anchor, target.label);
    },
    [inspectAnchor, review, drawerTab],
  );

  const handleSelectReviewChange = async (nextReviewId: string) => {
    setActiveReviewId(nextReviewId);
    setSelectedAnchor(null);
    setSelectedTargetId(null);
    setSnippet(null);
    setActiveDiagramId(null);
    void host.storage.set('selectedReviewId', nextReviewId).catch(() => {});
    if (directory) {
      await loadReviewDetail(directory, nextReviewId, true);
    }
  };

  const sendChallengeToAgent = useCallback(
    async (kind: 'node' | 'decision', targetId: string, title: string, prompt: string, anchor?: CodeAnchor) => {
      if (!review) return;

      const data: Record<string, JsonValue> = {
        reviewId: review.id,
        kind,
        targetId,
      };
      if (anchor) {
        data.filePath = anchor.filePath;
        data.startLine = anchor.startLine;
      }

      try {
        await host.attach({
          providerId: 'openchamber-whiteboard',
          id: `${review.id}:${kind}:${targetId}`.slice(0, 128),
          title: title.slice(0, 200),
          url: `whiteboard://review/${encodeURIComponent(review.id)}/${kind}/${encodeURIComponent(targetId)}`,
          text: prompt,
          data,
        });
      } catch {
        // Older host versions or strict attach validators shouldn't block compose
      }

      await host.compose({ text: prompt, mode: 'replace' });
      await host.toast({
        kind: 'info',
        message: 'Sent context to chat composer — review and press Send.',
      });
    },
    [host, review],
  );

  const handleChallengeNode = useCallback(
    (node: DiagramNode) => {
      if (!review) return;
      const prompt = buildNodeChallengePrompt(review, node);
      void sendChallengeToAgent('node', node.id, `Verify ${node.label}`, prompt, node.anchor);
    },
    [review, sendChallengeToAgent],
  );

  const handleChallengeDecision = useCallback(
    (decision: DecisionEntry) => {
      if (!review) return;
      const prompt = buildDecisionChallengePrompt(review, decision);
      void sendChallengeToAgent(
        'decision',
        decision.id,
        `Decision: ${decision.title}`,
        prompt,
        decision.anchors[0],
      );
    },
    [review, sendChallengeToAgent],
  );

  const handleAskCreateReview = async () => {
    await host.compose({
      text: buildWhiteboardReviewPrompt(directory),
      mode: 'replace',
    });
    await host.toast({
      kind: 'info',
      message: 'Inserted branch review prompt into chat composer.',
    });
  };

  const handleSetDensity = (next: LayoutDensity) => {
    setLayoutDensity(next);
    void host.storage.set('layoutDensity', next).catch(() => {});
  };

  const persistVerifiedMap = useCallback(
    (next: Record<string, string[]>) => {
      void host.storage.set('verifiedFilesByReview', next as unknown as JsonValue).catch(() => {});
    },
    [host],
  );

  const handleToggleVerified = useCallback(
    (filePath: string) => {
      if (!review) return;
      const norm = normalizeRelPath(filePath);
      setVerifiedByReview((prev) => {
        const current = new Set(prev[review.id] ?? []);
        if (current.has(norm)) current.delete(norm);
        else current.add(norm);
        const next = { ...prev, [review.id]: [...current] };
        persistVerifiedMap(next);
        return next;
      });
    },
    [review, persistVerifiedMap],
  );

  const handleMarkLogicVerified = useCallback(() => {
    if (!review) return;
    setVerifiedByReview((prev) => {
      const current = new Set(prev[review.id] ?? []);
      for (const file of files) {
        if (file.category === 'logic') current.add(normalizeRelPath(file.filePath));
      }
      const next = { ...prev, [review.id]: [...current] };
      persistVerifiedMap(next);
      return next;
    });
  }, [review, files, persistVerifiedMap]);

  const handleClearVerified = useCallback(() => {
    if (!review) return;
    setVerifiedByReview((prev) => {
      const next = { ...prev };
      delete next[review.id];
      persistVerifiedMap(next);
      return next;
    });
  }, [review, persistVerifiedMap]);

  const handleAskRefreshReview = useCallback(async () => {
    if (!review || !freshness) return;
    await host.compose({
      text: buildRefreshReviewPrompt(review, freshness.commitsBehind),
      mode: 'replace',
    });
    await host.toast({
      kind: 'info',
      message: 'Inserted review refresh prompt into chat composer.',
    });
  }, [host, review, freshness]);

  const handleAskAboutUnexplainedFile = useCallback(
    (filePath: string) => {
      if (!review) return;
      void sendChallengeToAgent(
        'node',
        `file:${filePath}`,
        `Unexplained file: ${filePath}`,
        buildUnexplainedFilePrompt(review, filePath),
        { filePath, startLine: 1 },
      );
    },
    [review, sendChallengeToAgent],
  );

  const handleAskExplainFlow = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await host.compose({
      text: buildExplainFlowPrompt(flowTopic, directory),
      mode: 'replace',
    });
    setExplainOpen(false);
    await host.toast({
      kind: 'info',
      message: 'Inserted data-flow walkthrough prompt into chat composer — press Send to watch it draw.',
    });
  };

  const handleStartResize = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = mainContainerRef.current;
    if (!container) return;

    const onMove = (moveEvent: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setCanvasPercent(Math.min(75, Math.max(30, pct)));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const activeDiagram =
    review?.diagrams.find((d) => d.id === activeDiagramId) ?? review?.diagrams[0] ?? null;

  const decisions = review?.decisions ?? [];
  const autonomousCount = useMemo(
    () => decisions.filter((d) => d.autonomy === 'agent-autonomous').length,
    [decisions],
  );
  const explainMode = isExplainReview(review);

  const verifiedSet = useMemo(
    () => new Set(review ? verifiedByReview[review.id] ?? [] : []),
    [review, verifiedByReview],
  );

  const unexplainedPaths = useMemo(
    () => (review && !explainMode && files.length > 0 ? findUnexplainedLogicFiles(review, files) : []),
    [review, explainMode, files],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>
      <header
        style={{
          display: 'flex',
          flexDirection: 'column',
          borderBottom: '1px solid var(--oc-border, #2b303a)',
          background: 'var(--oc-elevated, #1a1d24)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '8px 14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
            <span style={{ fontWeight: 700, fontSize: '14px', whiteSpace: 'nowrap' }}>
              Whiteboard Review
            </span>
            {summaries.length > 0 && (
              <select
                value={activeReviewId ?? ''}
                onChange={(e) => void handleSelectReviewChange(e.target.value)}
                style={{
                  flex: 1,
                  maxWidth: '420px',
                  minWidth: '160px',
                  padding: '4px 8px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-bg, #111317)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  fontSize: '12px',
                }}
              >
                {summaries.map((item) => {
                  const prefix = isExplainReview(item)
                    ? 'Explain'
                    : `${item.baseRef} → ${item.headRef}`;
                  return (
                    <option key={item.id} value={item.id}>
                      {prefix}: {item.summary.slice(0, 64)}
                    </option>
                  );
                })}
              </select>
            )}
            {review && (
              <span
                style={{
                  fontFamily: explainMode ? 'inherit' : 'var(--oc-mono, monospace)',
                  fontSize: '11px',
                  fontWeight: explainMode ? 600 : 400,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: 'var(--oc-muted-surface, #242933)',
                  color: 'var(--oc-primary-text, #60a5fa)',
                  whiteSpace: 'nowrap',
                }}
              >
                {explainMode ? 'Explain Flow' : `${review.baseRef}...${review.headRef}`}
              </span>
            )}
            {review && !explainMode && freshness?.isStale && (
              <button
                type="button"
                onClick={() => void handleAskRefreshReview()}
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  border: '1px solid rgba(245, 158, 11, 0.5)',
                  background: 'rgba(245, 158, 11, 0.14)',
                  color: 'var(--oc-warning-text, #fbbf24)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                title={`Recorded HEAD ${freshness.recordedHeadSha?.slice(0, 7) ?? ''} → current ${freshness.currentHeadSha?.slice(0, 7) ?? ''}. Click to draft a refresh prompt.`}
              >
                {freshness.commitsBehind > 0
                  ? `Stale (+${freshness.commitsBehind} commit${freshness.commitsBehind === 1 ? '' : 's'}) • Refresh`
                  : 'Stale • Refresh'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setExplainOpen((prev) => !prev)}
              disabled={!directory}
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: explainOpen
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: explainOpen
                  ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                  : 'var(--oc-muted-surface, #242933)',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: directory ? 'pointer' : 'not-allowed',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
            >
              Explain Flow…
            </button>
            <button
              type="button"
              onClick={() => void handleAskCreateReview()}
              disabled={!directory}
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-muted-surface, #242933)',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: directory ? 'pointer' : 'not-allowed',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
            >
              Review Branch
            </button>
            <button
              type="button"
              onClick={() => void loadWorkspaceReviews(directory, activeReviewId, true)}
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
            >
              Refresh
            </button>
          </div>
        </div>

        {explainOpen && (
          <form
            onSubmit={(e) => void handleAskExplainFlow(e)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              borderTop: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-bg, #111317)',
            }}
          >
            <input
              type="text"
              value={flowTopic}
              onChange={(e) => setFlowTopic(e.target.value)}
              placeholder='What data flow should the agent draw? (e.g. "cost-centre handover flow")'
              style={{
                flex: 1,
                padding: '5px 10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                color: 'var(--oc-fg, #e6e8ec)',
                fontSize: '12px',
              }}
            />
            <button
              type="submit"
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: 'none',
                background: 'var(--oc-primary, #3b82f6)',
                color: 'var(--oc-primary-fg, #ffffff)',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 500,
              }}
            >
              Draft Prompt
            </button>
          </form>
        )}

        {review && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '6px 14px',
              borderTop: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-bg, #111317)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                overflowX: 'auto',
                minWidth: 0,
                paddingBottom: '1px',
              }}
            >
              {review.diagrams.map((diag) => {
                const isActive = diag.id === activeDiagram?.id;
                return (
                  <button
                    key={diag.id}
                    type="button"
                    onClick={() => setActiveDiagramId(diag.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 'var(--oc-radius, 6px)',
                      border: isActive
                        ? '1px solid var(--oc-primary, #3b82f6)'
                        : '1px solid var(--oc-border, #2b303a)',
                      background: isActive ? 'var(--oc-primary, #3b82f6)' : 'var(--oc-elevated, #1a1d24)',
                      color: isActive ? 'var(--oc-primary-fg, #ffffff)' : 'var(--oc-fg, #e6e8ec)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {diag.title} <span style={{ opacity: 0.78 }}>({diag.type})</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <div
                style={{
                  display: 'inline-flex',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  overflow: 'hidden',
                }}
                title="Switch diagram spacing density"
              >
                {(['compact', 'wide'] as const).map((mode) => {
                  const active = layoutDensity === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleSetDensity(mode)}
                      style={{
                        padding: '4px 8px',
                        border: 'none',
                        background: active
                          ? 'var(--oc-selection, rgba(59,130,246,0.22))'
                          : 'transparent',
                        color: active
                          ? 'var(--oc-primary-text, #60a5fa)'
                          : 'var(--oc-muted, #9aa3b2)',
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: active ? 600 : 400,
                        textTransform: 'capitalize',
                      }}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setDrawerTab('flow');
                  setDrawerOpen(true);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border:
                    drawerOpen && drawerTab === 'flow'
                      ? '1px solid var(--oc-primary, #3b82f6)'
                      : '1px solid var(--oc-border, #2b303a)',
                  background:
                    drawerOpen && drawerTab === 'flow'
                      ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                      : 'transparent',
                  color:
                    drawerOpen && drawerTab === 'flow'
                      ? 'var(--oc-primary-text, #60a5fa)'
                      : 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                }}
              >
                Walkthrough
              </button>

              {!explainMode && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('diff');
                    setDrawerOpen(true);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 'var(--oc-radius, 6px)',
                    border:
                      drawerOpen && drawerTab === 'diff'
                        ? '1px solid var(--oc-primary, #3b82f6)'
                        : '1px solid var(--oc-border, #2b303a)',
                    background:
                      drawerOpen && drawerTab === 'diff'
                        ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                        : 'transparent',
                    color:
                      drawerOpen && drawerTab === 'diff'
                        ? 'var(--oc-primary-text, #60a5fa)'
                        : 'var(--oc-fg, #e6e8ec)',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Diff ({files.length})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDrawerTab('decisions');
                  setDrawerOpen(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border:
                    drawerOpen && drawerTab === 'decisions'
                      ? '1px solid var(--oc-primary, #3b82f6)'
                      : '1px solid var(--oc-border, #2b303a)',
                  background:
                    drawerOpen && drawerTab === 'decisions'
                      ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                      : 'transparent',
                  color:
                    drawerOpen && drawerTab === 'decisions'
                      ? 'var(--oc-primary-text, #60a5fa)'
                      : 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                }}
              >
                <span>Decisions ({decisions.length})</span>
                {autonomousCount > 0 && (
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '999px',
                      background: 'var(--oc-warning, #f59e0b)',
                    }}
                    title={`${autonomousCount} agent-autonomous decision(s)`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'transparent',
                  color: 'var(--oc-muted, #9aa3b2)',
                  cursor: 'pointer',
                  fontSize: '11px',
                  whiteSpace: 'nowrap',
                }}
                title={drawerOpen ? 'Expand diagram to full width' : 'Show side drawer'}
              >
                {drawerOpen ? 'Hide Drawer' : 'Show Drawer'}
              </button>
            </div>
          </div>
        )}
      </header>

      <main ref={mainContainerRef} style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {summaries.length === 0 && !diffLoading && !diffError ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
            }}
          >
            <div
              style={{
                maxWidth: '500px',
                width: '100%',
                padding: '20px',
                borderRadius: 'var(--oc-radius, 8px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '15px' }}>No Whiteboard diagrams yet</div>
              <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--oc-muted, #9aa3b2)' }}>
                {directory
                  ? 'Ask your OpenCode agent to explain how a data flow works on any branch, or review branch changes with code-anchored diagrams.'
                  : 'Open a project workspace in OpenChamber to inspect Whiteboard reviews.'}
              </div>
              {directory && (
                <>
                  <form
                    onSubmit={(e) => void handleAskExplainFlow(e)}
                    style={{ display: 'flex', gap: '8px' }}
                  >
                    <input
                      type="text"
                      value={flowTopic}
                      onChange={(e) => setFlowTopic(e.target.value)}
                      placeholder='Explain data flow for… (e.g. "handover dialog")'
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        borderRadius: 'var(--oc-radius, 6px)',
                        border: '1px solid var(--oc-border, #2b303a)',
                        background: 'var(--oc-bg, #111317)',
                        color: 'var(--oc-fg, #e6e8ec)',
                        fontSize: '12px',
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: '7px 12px',
                        borderRadius: 'var(--oc-radius, 6px)',
                        border: 'none',
                        background: 'var(--oc-primary, #3b82f6)',
                        color: 'var(--oc-primary-fg, #ffffff)',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Explain Data Flow
                    </button>
                  </form>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => void handleAskCreateReview()}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 'var(--oc-radius, 6px)',
                        border: '1px solid var(--oc-border, #2b303a)',
                        background: 'transparent',
                        color: 'var(--oc-fg, #e6e8ec)',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 500,
                      }}
                    >
                      Review Branch Diff
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            <section
              style={{
                width: drawerOpen ? `${canvasPercent}%` : '100%',
                height: '100%',
                position: 'relative',
                minWidth: 0,
              }}
            >
              <DiagramCanvas
                diagram={activeDiagram}
                density={layoutDensity}
                selectedId={selectedTargetId}
                onSelectTarget={(target) => void handleSelectTarget(target)}
                onChallengeNode={handleChallengeNode}
              />
            </section>

            {drawerOpen && (
              <>
                <div
                  onMouseDown={handleStartResize}
                  style={{
                    width: '5px',
                    cursor: 'col-resize',
                    background: 'var(--oc-border, #2b303a)',
                    flexShrink: 0,
                  }}
                  title="Drag to resize canvas and drawer"
                />
                <section
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'var(--oc-bg, #111317)',
                    overflow: 'hidden',
                  }}
                >
                  {selectedAnchor && (
                    <CodeSnippetCard
                      anchor={selectedAnchor}
                      label={selectedLabel}
                      snippet={snippet}
                      loading={snippetLoading}
                      error={snippetError}
                      showJumpToDiff={!explainMode && drawerTab !== 'diff'}
                      onJumpToDiff={() => setDrawerTab('diff')}
                      onClose={() => {
                        setSelectedAnchor(null);
                        setSelectedTargetId(null);
                        setSnippet(null);
                      }}
                    />
                  )}

                  {drawerTab === 'flow' ? (
                    <FlowWalkthrough
                      reviewSummary={review?.summary ?? ''}
                      diagram={activeDiagram}
                      onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
                    />
                  ) : drawerTab === 'diff' ? (
                    <DiffDrawer
                      files={files}
                      diffLoading={diffLoading}
                      diffError={diffError}
                      selectedAnchor={selectedAnchor}
                      onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
                      lenses={review?.lenses ?? []}
                      unexplainedPaths={unexplainedPaths}
                      verifiedPaths={verifiedSet}
                      onToggleVerified={handleToggleVerified}
                      onMarkAllVerified={handleMarkLogicVerified}
                      onClearVerified={handleClearVerified}
                      onAskAboutFile={handleAskAboutUnexplainedFile}
                    />
                  ) : (
                    <DecisionLog
                      decisions={decisions}
                      onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
                      onChallengeDecision={handleChallengeDecision}
                    />
                  )}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

const host = connectHost();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<PageApp host={host} />);
}
