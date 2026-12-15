import '@xyflow/react/dist/style.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { connectHost, type HostClient } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  FileSnippetResponse,
  WhiteboardReview,
  WhiteboardReviewSummary,
} from '../shared/schema.ts';
import { describeServiceError, fetchServiceJson } from '../shared/serviceClient.ts';
import { DiagramCanvas, type SelectionTarget } from './DiagramCanvas.tsx';
import { DiffDrawer } from './DiffDrawer.tsx';

function PageApp({ host }: { host: HostClient }) {
  const [directory, setDirectory] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<WhiteboardReviewSummary[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [review, setReview] = useState<WhiteboardReview | null>(null);
  const [activeDiagramId, setActiveDiagramId] = useState<string | null>(null);
  const [files, setFiles] = useState<ClassifiedFileDiff[]>([]);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [selectedAnchor, setSelectedAnchor] = useState<CodeAnchor | null>(null);
  const [snippet, setSnippet] = useState<FileSnippetResponse | null>(null);
  const [snippetLoading, setSnippetLoading] = useState(false);
  const [snippetError, setSnippetError] = useState<string | null>(null);

  const dirRef = useRef<string | null>(null);
  const activeReviewIdRef = useRef<string | null>(null);
  activeReviewIdRef.current = activeReviewId;

  const loadReviewDetail = useCallback(
    async (targetDir: string, reviewId: string) => {
      setDiffLoading(true);
      setDiffError(null);
      try {
        const [fullReview, diffResp] = await Promise.all([
          fetchServiceJson<WhiteboardReview>(host, `/reviews/${encodeURIComponent(reviewId)}`, {
            dir: targetDir,
          }),
          fetchServiceJson<{ files: ClassifiedFileDiff[] }>(
            host,
            `/reviews/${encodeURIComponent(reviewId)}/diff`,
            { dir: targetDir },
          ),
        ]);
        setReview(fullReview);
        setFiles(diffResp.files ?? []);
        setActiveDiagramId((prev) =>
          prev && fullReview.diagrams.some((d) => d.id === prev)
            ? prev
            : fullReview.diagrams[0]?.id ?? null,
        );
      } catch (err) {
        setDiffError(describeServiceError(err).message);
      } finally {
        setDiffLoading(false);
      }
    },
    [host],
  );

  const loadWorkspaceReviews = useCallback(
    async (targetDir: string | null, preferredId?: string | null) => {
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
        const candidateId =
          typeof storedId === 'string' && reviews.some((r) => r.id === storedId)
            ? storedId
            : activeReviewIdRef.current && reviews.some((r) => r.id === activeReviewIdRef.current)
              ? activeReviewIdRef.current
              : reviews[0]?.id ?? null;

        setActiveReviewId(candidateId);
        if (candidateId) {
          await loadReviewDetail(targetDir, candidateId);
        } else {
          setReview(null);
          setFiles([]);
        }
      } catch (err) {
        setDiffError(describeServiceError(err).message);
      }
    },
    [host, loadReviewDetail],
  );

  useEffect(() => {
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
        void loadWorkspaceReviews(dirRef.current);
      }
    });

    return () => {
      unsubReady();
      unsubDir();
      unsubEvent();
    };
  }, [host, loadWorkspaceReviews]);

  const handleSelectReviewChange = async (nextReviewId: string) => {
    setActiveReviewId(nextReviewId);
    setSelectedAnchor(null);
    setSelectedTargetId(null);
    setSnippet(null);
    setActiveDiagramId(null);
    void host.storage.set('selectedReviewId', nextReviewId).catch(() => {});
    if (directory) {
      await loadReviewDetail(directory, nextReviewId);
    }
  };

  const handleSelectTarget = useCallback(
    async (target: SelectionTarget) => {
      setSelectedTargetId(target.id);
      setSelectedLabel(target.label);
      if (!target.anchor || !directory) {
        setSelectedAnchor(null);
        setSnippet(null);
        setSnippetError(null);
        return;
      }

      setSelectedAnchor(target.anchor);
      setSnippetLoading(true);
      setSnippetError(null);

      const start = Math.max(1, target.anchor.startLine - 5);
      const end = (target.anchor.endLine ?? target.anchor.startLine) + 5;

      try {
        const resp = await fetchServiceJson<FileSnippetResponse>(host, '/file', {
          dir: directory,
          path: target.anchor.filePath,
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

  const activeDiagram =
    review?.diagrams.find((d) => d.id === activeDiagramId) ?? review?.diagrams[0] ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '10px 14px',
          borderBottom: '1px solid var(--oc-border, #2b303a)',
          background: 'var(--oc-elevated, #1a1d24)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: '14px' }}>Whiteboard Review</span>
          {summaries.length > 0 && (
            <select
              value={activeReviewId ?? ''}
              onChange={(e) => void handleSelectReviewChange(e.target.value)}
              style={{
                maxWidth: '320px',
                padding: '4px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-bg, #111317)',
                color: 'var(--oc-fg, #e6e8ec)',
                fontSize: '12px',
              }}
            >
              {summaries.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.baseRef} → {item.headRef}: {item.summary.slice(0, 48)}
                </option>
              ))}
            </select>
          )}
          {review && (
            <span
              style={{
                fontFamily: 'var(--oc-mono, monospace)',
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'var(--oc-muted-surface, #242933)',
                color: 'var(--oc-primary-text, #60a5fa)',
              }}
            >
              {review.baseRef}...{review.headRef}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {review?.diagrams.map((diag) => {
            const isActive = diag.id === activeDiagram?.id;
            return (
              <button
                key={diag.id}
                type="button"
                onClick={() => setActiveDiagramId(diag.id)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: isActive
                    ? '1px solid var(--oc-primary, #3b82f6)'
                    : '1px solid var(--oc-border, #2b303a)',
                  background: isActive ? 'var(--oc-primary, #3b82f6)' : 'transparent',
                  color: isActive ? 'var(--oc-primary-fg, #ffffff)' : 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 500,
                }}
              >
                {diag.title} ({diag.type})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void loadWorkspaceReviews(directory, activeReviewId)}
            style={{
              padding: '5px 10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'transparent',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Refresh
          </button>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <section style={{ width: '55%', height: '100%', position: 'relative' }}>
          <DiagramCanvas
            diagram={activeDiagram}
            selectedId={selectedTargetId}
            onSelectTarget={(target) => void handleSelectTarget(target)}
          />
        </section>
        <section style={{ width: '45%', height: '100%' }}>
          <DiffDrawer
            files={files}
            diffLoading={diffLoading}
            diffError={diffError}
            selectedAnchor={selectedAnchor}
            selectedLabel={selectedLabel}
            snippet={snippet}
            snippetLoading={snippetLoading}
            snippetError={snippetError}
            onClearAnchor={() => {
              setSelectedAnchor(null);
              setSelectedTargetId(null);
              setSnippet(null);
            }}
          />
        </section>
      </main>
    </div>
  );
}

const host = connectHost();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<PageApp host={host} />);
}
