import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { connectHost, type HostClient } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import type { WhiteboardReviewSummary } from '../shared/schema.ts';
import { describeServiceError, fetchServiceJson } from '../shared/serviceClient.ts';

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function basenameOf(dir: string | null): string {
  if (!dir) return 'No project';
  const parts = dir.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] ?? dir;
}

function buildReviewPrompt(directory: string | null, sessionTitle?: string): string {
  const scope = directory ? ` in \`${directory}\`` : '';
  const titleHint = sessionTitle ? ` (session: "${sessionTitle}")` : '';
  return [
    `Create a Whiteboard review${scope}${titleHint} comparing the current branch against its base branch (e.g. \`main\`).`,
    '1. Call `whiteboard_create_review` with `baseRef`, `headRef`, and a concise `summary`.',
    '2. Call `whiteboard_add_diagram` for the main architecture and/or request-flow changes, ensuring every modified node and edge includes a valid `anchor` (`filePath`, `startLine`, optional `endLine`, `symbol`).',
  ].join('\n');
}

function PanelApp({ host }: { host: HostClient }) {
  const [directory, setDirectory] = useState<string | null>(null);
  const [reviews, setReviews] = useState<WhiteboardReviewSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageHint, setPageHint] = useState<string | null>(null);
  const dirRef = useRef<string | null>(null);

  const loadReviews = useCallback(
    async (targetDir: string | null) => {
      if (!targetDir) {
        setReviews([]);
        setErrorMsg(null);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await fetchServiceJson<{ reviews: WhiteboardReviewSummary[] }>(
          host,
          '/reviews',
          { dir: targetDir },
        );
        setReviews(data.reviews ?? []);
      } catch (err) {
        const info = describeServiceError(err);
        setErrorMsg(info.message);
      } finally {
        setLoading(false);
      }
    },
    [host],
  );

  useEffect(() => {
    let active = true;

    void host.storage
      .get('selectedReviewId')
      .then((val) => {
        if (active && typeof val === 'string') {
          setSelectedId(val);
        }
      })
      .catch(() => {});

    const unsubReady = host.onReady((ctx) => {
      applyHostReady(ctx, document.documentElement);
      if (ctx.directory !== dirRef.current) {
        dirRef.current = ctx.directory;
        setDirectory(ctx.directory);
        void loadReviews(ctx.directory);
      }
    });

    const unsubDir = host.onDirectory((nextDir) => {
      if (nextDir !== dirRef.current) {
        dirRef.current = nextDir;
        setDirectory(nextDir);
        void loadReviews(nextDir);
      }
    });

    const unsubServiceEvent = host.onServiceEvent((ev) => {
      if (ev.topic === 'whiteboard:refresh' && dirRef.current) {
        void loadReviews(dirRef.current);
      }
    });

    const unsubItem = host.onItem((item) => {
      if (
        item &&
        'kind' in item &&
        item.kind === 'session' &&
        item.action === 'review-branch-whiteboard'
      ) {
        void host.compose({
          text: buildReviewPrompt(item.directory ?? dirRef.current, item.sessionTitle),
          mode: 'replace',
        });
        void host.toast({
          kind: 'info',
          message: 'Drafted Whiteboard review prompt in the chat box.',
        });
      }
    });

    return () => {
      active = false;
      unsubReady();
      unsubDir();
      unsubServiceEvent();
      unsubItem();
    };
  }, [host, loadReviews]);

  const handleSelectReview = async (review: WhiteboardReviewSummary) => {
    setSelectedId(review.id);
    try {
      await host.storage.set('selectedReviewId', review.id);
      setPageHint(
        'Selected review saved. Open "Whiteboard Review" from OpenChamber\'s Extension pages menu to inspect the full canvas.',
      );
      await host.toast({
        kind: 'info',
        message: 'Review selected — open "Whiteboard Review" from Extension pages to view the canvas.',
      });
    } catch (err) {
      setErrorMsg(describeServiceError(err).message);
    }
  };

  const handleAskAgent = async () => {
    try {
      await host.compose({
        text: buildReviewPrompt(directory),
        mode: 'replace',
      });
      await host.toast({
        kind: 'info',
        message: 'Inserted Whiteboard review prompt into composer.',
      });
    } catch (err) {
      setErrorMsg(describeServiceError(err).message);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        padding: '12px',
        gap: '10px',
        fontSize: '13px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '14px' }}>Whiteboard</div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--oc-muted, #8e96a4)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={directory ?? undefined}
          >
            {basenameOf(directory)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => void handleAskAgent()}
            disabled={!directory}
            style={{
              padding: '4px 8px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: directory ? 'pointer' : 'not-allowed',
              fontSize: '12px',
            }}
          >
            New
          </button>
          <button
            type="button"
            onClick={() => void loadReviews(directory)}
            disabled={!directory || loading}
            style={{
              padding: '4px 8px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'transparent',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: directory && !loading ? 'pointer' : 'not-allowed',
              fontSize: '12px',
            }}
          >
            {loading ? '...' : 'Refresh'}
          </button>
        </div>
      </div>

      {pageHint && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-elevated, #1a1d24)',
            fontSize: '12px',
            lineHeight: 1.4,
            color: 'var(--oc-fg, #e6e8ec)',
          }}
        >
          {pageHint}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px solid var(--oc-error, #d9534f)',
            background: 'var(--oc-elevated, #1a1d24)',
            color: 'var(--oc-error-text, #ff8a80)',
            fontSize: '12px',
            lineHeight: 1.4,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {!directory && (
          <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', padding: '12px 0' }}>
            Open a project workspace to browse Whiteboard reviews.
          </div>
        )}

        {directory && !loading && !errorMsg && reviews.length === 0 && (
          <div
            style={{
              padding: '14px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px dashed var(--oc-border, #2b303a)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ fontWeight: 500 }}>No reviews yet</div>
            <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', lineHeight: 1.4 }}>
              Ask your agent to map branch changes onto a visual Whiteboard review.
            </div>
            <button
              type="button"
              onClick={() => void handleAskAgent()}
              style={{
                alignSelf: 'flex-start',
                padding: '6px 10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: 'none',
                background: 'var(--oc-primary, #3b82f6)',
                color: 'var(--oc-primary-fg, #ffffff)',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 500,
              }}
            >
              Explain changes in Whiteboard
            </button>
          </div>
        )}

        {reviews.map((review) => {
          const isSelected = review.id === selectedId;
          return (
            <button
              key={review.id}
              type="button"
              onClick={() => void handleSelectReview(review)}
              style={{
                textAlign: 'left',
                padding: '10px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: isSelected
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: isSelected
                  ? 'var(--oc-selection, rgba(59,130,246,0.14))'
                  : 'var(--oc-elevated, #1a1d24)',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontFamily: 'var(--oc-mono, monospace)',
                    fontSize: '11px',
                    color: 'var(--oc-primary-text, #60a5fa)',
                  }}
                >
                  {review.baseRef} → {review.headRef}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                  {formatRelativeTime(review.updatedAt)}
                </span>
              </div>
              <div
                style={{
                  fontSize: '12px',
                  lineHeight: 1.35,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {review.summary}
              </div>
              <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                <span>{review.diagramCount} diagram{review.diagramCount === 1 ? '' : 's'}</span>
                <span>•</span>
                <span>{review.decisionCount} decision{review.decisionCount === 1 ? '' : 's'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const host = connectHost();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<PanelApp host={host} />);
}
