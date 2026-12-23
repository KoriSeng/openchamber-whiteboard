import React from 'react';
import { t } from '../shared/i18n.ts';
import type { CodeAnchor, FileSnippetResponse } from '../shared/schema.ts';
import { useLocale } from './useLocale.ts';

interface CodeSnippetCardProps {
  anchor: CodeAnchor;
  label: string | null;
  snippet: FileSnippetResponse | null;
  loading: boolean;
  error: string | null;
  showJumpToDiff?: boolean;
  onJumpToDiff?: () => void;
  onClose: () => void;
}

export function CodeSnippetCard({
  anchor,
  label,
  snippet,
  loading,
  error,
  showJumpToDiff,
  onJumpToDiff,
  onClose,
}: CodeSnippetCardProps) {
  useLocale();
  return (
    <div
      style={{
        borderBottom: '1px solid var(--oc-border, #2b303a)',
        background: 'var(--oc-elevated, #1a1d24)',
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        maxHeight: '42%',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600 }}>
            {label ?? t('snippet.anchoredCode')}
            {anchor.symbol ? ` · ${anchor.symbol}` : ''}
          </div>
          <div
            style={{
              fontFamily: 'var(--oc-mono, monospace)',
              fontSize: '11px',
              color: 'var(--oc-primary-text, #60a5fa)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={`${anchor.filePath}:${anchor.startLine}`}
          >
            {anchor.filePath}:{anchor.startLine}
            {anchor.endLine ? `-${anchor.endLine}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
          {showJumpToDiff && onJumpToDiff && (
            <button
              type="button"
              onClick={onJumpToDiff}
              style={{
                padding: '3px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-primary, #3b82f6)',
                background: 'transparent',
                color: 'var(--oc-primary-text, #60a5fa)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 500,
              }}
            >
              {t('snippet.viewInDiff')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '3px 8px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'transparent',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            {t('snippet.close')}
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>{t('snippet.loading')}</div>
      )}

      {error && (
        <div style={{ fontSize: '12px', color: 'var(--oc-error-text, #ff8a80)' }}>{error}</div>
      )}

      {snippet && !loading && (
        <div
          style={{
            overflow: 'auto',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-bg, #111317)',
            fontFamily: 'var(--oc-mono, monospace)',
            fontSize: '11px',
            lineHeight: 1.5,
          }}
        >
          {snippet.lines.map((line) => {
            const anchorEnd = anchor.endLine ?? anchor.startLine;
            const inRange = line.lineNumber >= anchor.startLine && line.lineNumber <= anchorEnd;
            return (
              <div
                key={line.lineNumber}
                style={{
                  display: 'flex',
                  padding: '0 8px',
                  background: inRange ? 'rgba(59, 130, 246, 0.16)' : 'transparent',
                }}
              >
                <span
                  style={{
                    width: '42px',
                    flexShrink: 0,
                    userSelect: 'none',
                    color: inRange ? 'var(--oc-primary-text, #60a5fa)' : 'var(--oc-muted, #6b7280)',
                  }}
                >
                  {line.lineNumber}
                </span>
                <span style={{ whiteSpace: 'pre' }}>{line.text}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
