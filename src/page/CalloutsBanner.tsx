import React, { useState } from 'react';
import { t, type MessageKey } from '../shared/i18n.ts';
import type { CalloutSeverity, CodeAnchor, ReviewCallout } from '../shared/schema.ts';
import { useLocale } from './useLocale.ts';

interface CalloutsBannerProps {
  callouts: ReviewCallout[];
  onInspectAnchor: (anchor: CodeAnchor, label: string) => void;
}

const SEVERITY_STYLE: Record<
  CalloutSeverity,
  { color: string; border: string; bg: string }
> = {
  security: {
    color: 'var(--oc-error-text, #fca5a5)',
    border: 'rgba(239, 68, 68, 0.45)',
    bg: 'rgba(239, 68, 68, 0.1)',
  },
  breaking: {
    color: 'var(--oc-error-text, #fca5a5)',
    border: 'rgba(239, 68, 68, 0.45)',
    bg: 'rgba(239, 68, 68, 0.1)',
  },
  warning: {
    color: 'var(--oc-warning-text, #fbbf24)',
    border: 'rgba(245, 158, 11, 0.45)',
    bg: 'rgba(245, 158, 11, 0.08)',
  },
  info: {
    color: 'var(--oc-primary-text, #60a5fa)',
    border: 'rgba(59, 130, 246, 0.4)',
    bg: 'rgba(59, 130, 246, 0.08)',
  },
};

const SEVERITY_LABELS: Record<CalloutSeverity, MessageKey> = {
  security: 'severity.security',
  breaking: 'severity.breaking',
  warning: 'severity.warning',
  info: 'severity.info',
};

export function CalloutsBanner({ callouts, onInspectAnchor }: CalloutsBannerProps) {
  useLocale();
  const [expanded, setExpanded] = useState(true);

  if (callouts.length === 0) return null;

  return (
    <div
      style={{
        borderBottom: '1px solid var(--oc-border, #2b303a)',
        background: 'var(--oc-elevated, #1a1d24)',
        padding: '8px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          border: 'none',
          background: 'transparent',
          color: 'var(--oc-fg, #e6e8ec)',
          cursor: 'pointer',
          padding: 0,
          fontSize: '11.5px',
          fontWeight: 600,
        }}
      >
        <span>
          {expanded ? '▾' : '▸'} {t('callouts.title', { n: callouts.length })}
        </span>
      </button>

      {expanded && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            maxHeight: '165px',
            overflowY: 'auto',
          }}
        >
          {callouts.map((c) => {
            const st = SEVERITY_STYLE[c.severity] ?? SEVERITY_STYLE.info;
            return (
              <div
                key={c.id}
                style={{
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: `1px solid ${st.border}`,
                  background: st.bg,
                  padding: '7px 9px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--oc-fg, #e6e8ec)' }}>
                    <span style={{ color: st.color, fontSize: '10px', marginInlineEnd: '6px' }}>
                      {t(SEVERITY_LABELS[c.severity] ?? 'severity.info')}
                    </span>
                    {c.title}
                  </span>
                  {c.anchor && (
                    <button
                      type="button"
                      onClick={() => onInspectAnchor(c.anchor!, c.title)}
                      style={{
                        flexShrink: 0,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border: '1px solid var(--oc-border, #2b303a)',
                        background: 'var(--oc-bg, #111317)',
                        color: 'var(--oc-primary-text, #60a5fa)',
                        fontFamily: 'var(--oc-mono, monospace)',
                        fontSize: '10px',
                        cursor: 'pointer',
                      }}
                    >
                      {c.anchor.filePath}:{c.anchor.startLine}
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '11px', lineHeight: 1.4, color: 'var(--oc-muted, #cbd5e1)' }}>
                  {c.body}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
