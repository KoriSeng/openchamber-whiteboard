import React, { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeRelPath } from '../shared/coverage.ts';
import { hasMessageKey, t } from '../shared/i18n.ts';
import type {
  ChangeStatus,
  CodeAnchor,
  DiagramNode,
  DiagramSpec,
  NodeKind,
} from '../shared/schema.ts';
import type { SelectionTarget } from './DiagramCanvas.tsx';
import {
  buildSequenceRows,
  type SequenceLayoutModel,
  type SequenceParticipant,
  type SequenceRow,
} from './layout.ts';
import { useLocale } from './useLocale.ts';

export { buildSequenceRows, type SequenceLayoutModel, type SequenceParticipant, type SequenceRow };

const KIND_META: Record<NodeKind, { color: string; bg: string }> = {
  service: { color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)' },
  component: { color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.14)' },
  database: { color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)' },
  actor: { color: '#f472b6', bg: 'rgba(244, 114, 182, 0.14)' },
  function: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
  entity: { color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.14)' },
};

const STATUS_COLORS: Record<ChangeStatus, string> = {
  added: 'var(--oc-success, #22c55e)',
  modified: 'var(--oc-warning, #f59e0b)',
  deleted: 'var(--oc-error, #ef4444)',
  unchanged: 'var(--oc-border, #2b303a)',
};

const COL_WIDTH = 224;
const COL_GAP = 20;
const CANVAS_PAD_X = 24;

interface SequenceCanvasProps {
  diagram: DiagramSpec;
  selectedId: string | null;
  highlightedFilePath?: string | null;
  onSelectTarget: (target: SelectionTarget) => void;
  onChallengeNode?: (node: DiagramNode) => void;
}

export function SequenceCanvas({
  diagram,
  selectedId,
  highlightedFilePath,
  onSelectTarget,
  onChallengeNode,
}: SequenceCanvasProps) {
  const locale = useLocale();
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setStepIndex(null);
  }, [diagram.id]);

  const model = useMemo(() => buildSequenceRows(diagram), [diagram, locale]);
  const { participants, rows } = model;

  const activeStepRow = stepIndex !== null ? rows[stepIndex] ?? null : null;
  const normalizedHighlight = highlightedFilePath ? normalizeRelPath(highlightedFilePath) : null;

  const matchesHighlight = (anchor?: CodeAnchor): boolean => {
    if (!normalizedHighlight || !anchor) return false;
    return normalizeRelPath(anchor.filePath) === normalizedHighlight;
  };

  const totalWidth = Math.max(
    480,
    CANVAS_PAD_X * 2 +
      participants.length * COL_WIDTH +
      Math.max(0, participants.length - 1) * COL_GAP,
  );

  const colCenterX = (colIndex: number) =>
    CANVAS_PAD_X + colIndex * (COL_WIDTH + COL_GAP) + COL_WIDTH / 2;

  const activateStep = (nextIdx: number) => {
    const row = rows[nextIdx];
    if (!row) return;
    setStepIndex(nextIdx);
    const sourceNode = participants[row.fromCol]?.node;
    const targetNode = participants[row.toCol]?.node;
    const anchor = row.edge.anchor ?? targetNode?.anchor ?? sourceNode?.anchor;
    onSelectTarget({
      id: row.edge.id,
      label:
        row.edge.label ??
        `${sourceNode?.label ?? row.edge.source} → ${targetNode?.label ?? row.edge.target}`,
      kind: 'edge',
      anchor,
    });
    const el = rowRefs.current[row.edge.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  };

  if (participants.length === 0) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--oc-muted, #8e96a4)',
          fontSize: '13px',
          padding: '24px',
        }}
      >
        {t('canvas.sequenceNoParticipants')}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: 'var(--oc-bg, #111317)' }}>
      <div style={{ width: '100%', height: '100%', overflow: 'auto', paddingBottom: '68px' }}>
        <div
          style={{
            minWidth: `${totalWidth}px`,
            position: 'relative',
            paddingTop: '16px',
            paddingBottom: '24px',
          }}
        >
          {/* Sticky participant headers */}
          <div
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 12,
              display: 'flex',
              gap: `${COL_GAP}px`,
              padding: `8px ${CANVAS_PAD_X}px 12px`,
              background: 'var(--oc-bg, #111317)',
              borderBottom: '1px solid var(--oc-border, #2b303a)',
            }}
          >
            {participants.map(({ node }) => {
              const kindInfo = KIND_META[node.kind] ?? {
                color: '#60a5fa',
                bg: 'rgba(96, 165, 250, 0.14)',
              };
              const kindKey = `nodeKind.${node.kind}`;
              const kindLabel = hasMessageKey(kindKey) ? t(kindKey) : node.kind;
              const status: ChangeStatus = node.changeStatus ?? 'unchanged';
              const isActiveStepEndpoint =
                activeStepRow !== null &&
                (activeStepRow.edge.source === node.id || activeStepRow.edge.target === node.id);
              const isSelected = node.id === selectedId || isActiveStepEndpoint;
              const isFileMatch = matchesHighlight(node.anchor);

              return (
                <div
                  key={node.id}
                  onClick={() =>
                    onSelectTarget({
                      id: node.id,
                      label: node.label,
                      kind: node.kind,
                      anchor: node.anchor,
                    })
                  }
                  style={{
                    width: `${COL_WIDTH}px`,
                    flexShrink: 0,
                    padding: '9px 11px',
                    borderRadius: 'var(--oc-radius, 8px)',
                    border: isSelected
                      ? '2px solid var(--oc-primary, #3b82f6)'
                      : isFileMatch
                        ? '2px solid var(--oc-info-text, #38bdf8)'
                        : `2px solid ${STATUS_COLORS[status]}`,
                    background: 'var(--oc-elevated, #1a1d24)',
                    boxShadow: isFileMatch
                      ? '0 0 0 3px rgba(56, 189, 248, 0.25)'
                      : isSelected
                        ? '0 0 0 3px rgba(59, 130, 246, 0.25)'
                        : '0 2px 8px rgba(0,0,0,0.28)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: kindInfo.bg,
                        color: kindInfo.color,
                      }}
                    >
                      {kindLabel}
                    </span>
                    {onChallengeNode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onChallengeNode(node);
                        }}
                        style={{
                          padding: '1px 6px',
                          borderRadius: '4px',
                          border: '1px solid var(--oc-border, #2b303a)',
                          background: 'var(--oc-muted-surface, #242933)',
                          color: 'var(--oc-fg, #e6e8ec)',
                          fontSize: '10px',
                          cursor: 'pointer',
                        }}
                      >
                        {t('canvas.askAgent')}
                      </button>
                    )}
                  </div>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '12.5px',
                      lineHeight: 1.3,
                      wordBreak: 'normal',
                      overflowWrap: 'break-word',
                    }}
                  >
                    {node.label}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      lineHeight: 1.35,
                      color: 'var(--oc-muted, #9aa3b2)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                    title={node.summary}
                  >
                    {node.summary}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Lifelines & sequence rows */}
          <div style={{ position: 'relative', minHeight: '220px', paddingTop: '14px' }}>
            {/* Continuous vertical lifelines */}
            {participants.map(({ node, colIndex }) => (
              <div
                key={`lifeline-${node.id}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${colCenterX(colIndex)}px`,
                  borderLeft: '1.5px dashed var(--oc-border, #2b303a)',
                  pointerEvents: 'none',
                  zIndex: 1,
                }}
              />
            ))}

            {rows.length === 0 ? (
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  padding: '32px',
                  textAlign: 'center',
                  fontSize: '12px',
                  color: 'var(--oc-muted, #8e96a4)',
                }}
              >
                {t('canvas.sequenceNoMessages')}
              </div>
            ) : (
              rows.map((row) => {
                const startX = colCenterX(row.fromCol);
                const endX = colCenterX(row.toCol);
                const isSelected =
                  row.edge.id === selectedId || row.edge.id === activeStepRow?.edge.id;
                const isFileMatch = matchesHighlight(row.edge.anchor);
                const hasAnchor = Boolean(row.edge.anchor);
                const strokeColor = isSelected
                  ? 'var(--oc-primary, #3b82f6)'
                  : isFileMatch
                    ? 'var(--oc-info-text, #38bdf8)'
                    : hasAnchor
                      ? 'var(--oc-primary-text, #60a5fa)'
                      : 'var(--oc-muted, #6b7280)';

                const leftX = row.isSelfCall ? startX : Math.min(startX, endX);
                const rightX = row.isSelfCall ? startX + 72 : Math.max(startX, endX);
                const labelCenterX = row.isSelfCall ? startX + 76 : (leftX + rightX) / 2;

                return (
                  <div
                    key={row.edge.id}
                    ref={(el) => {
                      rowRefs.current[row.edge.id] = el;
                    }}
                    style={{
                      position: 'relative',
                      zIndex: isSelected ? 6 : 3,
                      minHeight: '62px',
                      marginBottom: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                    }}
                  >
                    {/* Label centered above arrow track */}
                    <div
                      style={{
                        position: 'relative',
                        marginLeft: `${Math.max(12, labelCenterX - 130)}px`,
                        width: '260px',
                        display: 'flex',
                        justifyContent: row.isSelfCall ? 'flex-start' : 'center',
                        marginBottom: '4px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const sourceNode = participants[row.fromCol]?.node;
                          const targetNode = participants[row.toCol]?.node;
                          onSelectTarget({
                            id: row.edge.id,
                            label:
                              row.edge.label ??
                              `${sourceNode?.label ?? row.edge.source} → ${targetNode?.label ?? row.edge.target}`,
                            kind: 'edge',
                            anchor: row.edge.anchor,
                          });
                        }}
                        style={{
                          maxWidth: '256px',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: isSelected
                            ? '1px solid var(--oc-primary, #3b82f6)'
                            : isFileMatch
                              ? '1px solid var(--oc-info-text, #38bdf8)'
                              : '1px solid var(--oc-border, #2b303a)',
                          background: isSelected
                            ? 'var(--oc-selection, rgba(59, 130, 246, 0.24))'
                            : 'var(--oc-elevated, #1a1d24)',
                          color:
                            hasAnchor || isSelected
                              ? 'var(--oc-primary-text, #60a5fa)'
                              : 'var(--oc-fg, #e6e8ec)',
                          fontSize: '11.5px',
                          fontWeight: isSelected ? 600 : 500,
                          lineHeight: 1.35,
                          whiteSpace: 'normal',
                          wordBreak: 'normal',
                          overflowWrap: 'break-word',
                          textAlign: 'center',
                          cursor: 'pointer',
                          boxShadow: isFileMatch
                            ? '0 0 0 2px rgba(56, 189, 248, 0.24)'
                            : '0 2px 6px rgba(0, 0, 0, 0.35)',
                        }}
                        title={
                          row.edge.anchor
                            ? `${row.labelText} (${row.edge.anchor.filePath}:${row.edge.anchor.startLine})`
                            : row.labelText
                        }
                      >
                        {row.labelText}
                      </button>
                    </div>

                    {/* Horizontal arrow SVG */}
                    <svg
                      width={totalWidth}
                      height={row.isSelfCall ? 30 : 18}
                      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
                    >
                      {row.isSelfCall ? (
                        <>
                          <path
                            d={`M ${startX} 4 H ${startX + 54} V 24 H ${startX + 7}`}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={isSelected || isFileMatch ? 2.4 : 1.7}
                          />
                          <polygon
                            points={`${startX + 1},24 ${startX + 10},19 ${startX + 10},29`}
                            fill={strokeColor}
                          />
                        </>
                      ) : row.direction === 'right' ? (
                        <>
                          <circle cx={startX} cy={9} r={3} fill={strokeColor} />
                          <line
                            x1={startX}
                            y1={9}
                            x2={endX - 7}
                            y2={9}
                            stroke={strokeColor}
                            strokeWidth={isSelected || isFileMatch ? 2.4 : 1.7}
                          />
                          <polygon
                            points={`${endX - 1},9 ${endX - 10},4 ${endX - 10},14`}
                            fill={strokeColor}
                          />
                        </>
                      ) : (
                        <>
                          <circle cx={startX} cy={9} r={3} fill={strokeColor} />
                          <line
                            x1={startX}
                            y1={9}
                            x2={endX + 7}
                            y2={9}
                            stroke={strokeColor}
                            strokeWidth={isSelected || isFileMatch ? 2.4 : 1.7}
                          />
                          <polygon
                            points={`${endX + 1},9 ${endX + 10},4 ${endX + 10},14`}
                            fill={strokeColor}
                          />
                        </>
                      )}
                    </svg>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {rows.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: '14px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 20,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 10px',
            borderRadius: '999px',
            border: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-elevated, #1a1d24)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.45)',
            fontSize: '12px',
            maxWidth: '80%',
          }}
        >
          <button
            type="button"
            onClick={() => activateStep(stepIndex === null ? 0 : Math.max(0, stepIndex - 1))}
            disabled={stepIndex === 0}
            style={{
              padding: '3px 8px',
              borderRadius: '999px',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'transparent',
              color: stepIndex === 0 ? 'var(--oc-muted, #6b7280)' : 'var(--oc-fg, #e6e8ec)',
              cursor: stepIndex === 0 ? 'not-allowed' : 'pointer',
              fontSize: '11px',
            }}
          >
            {t('canvas.prev')}
          </button>

          <span
            style={{
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: '240px',
            }}
            title={activeStepRow?.labelText}
          >
            {stepIndex === null
              ? t('canvas.walkthroughSteps', { count: rows.length })
              : t('canvas.stepProgressLabel', {
                  index: stepIndex + 1,
                  total: rows.length,
                  label: activeStepRow?.labelText ?? '',
                })}
          </span>

          <button
            type="button"
            onClick={() =>
              activateStep(stepIndex === null ? 0 : Math.min(rows.length - 1, stepIndex + 1))
            }
            disabled={stepIndex === rows.length - 1}
            style={{
              padding: '3px 8px',
              borderRadius: '999px',
              border: '1px solid var(--oc-primary, #3b82f6)',
              background: 'var(--oc-primary, #3b82f6)',
              color: 'var(--oc-primary-fg, #ffffff)',
              cursor: stepIndex === rows.length - 1 ? 'not-allowed' : 'pointer',
              fontSize: '11px',
              fontWeight: 500,
              opacity: stepIndex === rows.length - 1 ? 0.5 : 1,
            }}
          >
            {stepIndex === null ? t('canvas.start') : t('canvas.next')}
          </button>

          {stepIndex !== null && (
            <button
              type="button"
              onClick={() => setStepIndex(null)}
              style={{
                padding: '3px 7px',
                borderRadius: '999px',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              {t('canvas.reset')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
