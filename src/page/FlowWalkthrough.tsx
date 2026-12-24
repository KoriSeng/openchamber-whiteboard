import React, { useMemo } from 'react';
import { t } from '../shared/i18n.ts';
import type { CodeAnchor, DiagramSpec } from '../shared/schema.ts';
import { useLocale } from './useLocale.ts';

interface FlowWalkthroughProps {
  reviewSummary: string;
  diagram: DiagramSpec | null;
  onInspectAnchor: (anchor: CodeAnchor, label: string) => void;
}

export function FlowWalkthrough({
  reviewSummary,
  diagram,
  onInspectAnchor,
}: FlowWalkthroughProps) {
  useLocale();
  const orderedSteps = useMemo(() => {
    if (!diagram) return [];
    const edges = [...diagram.edges];
    edges.sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
    return edges;
  }, [diagram]);

  const anchoredNodes = useMemo(
    () => (diagram ? diagram.nodes.filter((n) => Boolean(n.anchor)) : []),
    [diagram],
  );

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 'var(--oc-radius, 6px)',
          border: '1px solid var(--oc-border, #2b303a)',
          background: 'var(--oc-elevated, #1a1d24)',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--oc-primary-text, #60a5fa)' }}>
          {t('flow.overview')}
        </div>
        <div style={{ fontSize: '12.5px', lineHeight: 1.45, color: 'var(--oc-fg, #e6e8ec)' }}>
          {reviewSummary}
        </div>
      </div>

      {orderedSteps.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--oc-muted, #9aa3b2)' }}>
            {t('flow.steps', { count: orderedSteps.length })}
          </div>
          {orderedSteps.map((edge, idx) => {
            const sourceNode = diagram?.nodes.find((n) => n.id === edge.source);
            const targetNode = diagram?.nodes.find((n) => n.id === edge.target);
            const anchor = edge.anchor ?? targetNode?.anchor ?? sourceNode?.anchor;
            const stepNum = edge.order ?? idx + 1;
            const title = edge.label ?? `${sourceNode?.label ?? edge.source} → ${targetNode?.label ?? edge.target}`;

            return (
              <div
                key={edge.id}
                style={{
                  padding: '9px 11px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-elevated, #1a1d24)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>
                    <span style={{ color: 'var(--oc-primary-text, #60a5fa)', marginInlineEnd: '6px' }}>
                      {stepNum}.
                    </span>
                    {title}
                  </div>
                  {anchor && (
                    <button
                      type="button"
                      onClick={() => onInspectAnchor(anchor, title)}
                      style={{
                        flexShrink: 0,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        border: '1px solid var(--oc-border, #2b303a)',
                        background: 'var(--oc-bg, #111317)',
                        color: 'var(--oc-primary-text, #60a5fa)',
                        fontFamily: 'var(--oc-mono, monospace)',
                        fontSize: '10.5px',
                        cursor: 'pointer',
                      }}
                    >
                      {anchor.filePath.split('/').pop()}:{anchor.startLine}
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--oc-muted, #9aa3b2)' }}>
                  {sourceNode?.label ?? edge.source} → {targetNode?.label ?? edge.target}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {anchoredNodes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--oc-muted, #9aa3b2)' }}>
            {t('flow.anchoredComponents', { count: anchoredNodes.length })}
          </div>
          {anchoredNodes.map((node) => (
            <div
              key={node.id}
              style={{
                padding: '9px 11px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>{node.label}</span>
                {node.anchor && (
                  <button
                    type="button"
                    onClick={() => onInspectAnchor(node.anchor!, node.label)}
                    style={{
                      flexShrink: 0,
                      padding: '2px 7px',
                      borderRadius: '4px',
                      border: '1px solid var(--oc-border, #2b303a)',
                      background: 'var(--oc-bg, #111317)',
                      color: 'var(--oc-primary-text, #60a5fa)',
                      fontFamily: 'var(--oc-mono, monospace)',
                      fontSize: '10.5px',
                      cursor: 'pointer',
                    }}
                  >
                    {node.anchor.filePath.split('/').pop()}:{node.anchor.startLine}
                  </button>
                )}
              </div>
              <div style={{ fontSize: '11.5px', lineHeight: 1.4, color: 'var(--oc-muted, #9aa3b2)' }}>
                {node.summary}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
