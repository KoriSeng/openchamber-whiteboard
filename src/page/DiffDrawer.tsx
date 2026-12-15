import React, { useEffect, useRef, useState } from 'react';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  FileSnippetResponse,
  HunkCategory,
} from '../shared/schema.ts';

interface DiffDrawerProps {
  files: ClassifiedFileDiff[];
  diffLoading: boolean;
  diffError: string | null;
  selectedAnchor: CodeAnchor | null;
  selectedLabel: string | null;
  snippet: FileSnippetResponse | null;
  snippetLoading: boolean;
  snippetError: string | null;
  onClearAnchor: () => void;
}

const CATEGORY_COLORS: Record<HunkCategory, string> = {
  logic: 'var(--oc-primary-text, #60a5fa)',
  test: 'var(--oc-success-text, #4ade80)',
  docs: 'var(--oc-info-text, #38bdf8)',
  config: 'var(--oc-warning-text, #fbbf24)',
  generated: 'var(--oc-muted, #8e96a4)',
};

function diffLineColor(line: string): { background?: string; color: string } {
  if (line.startsWith('+') && !line.startsWith('+++')) {
    return {
      background: 'rgba(34, 197, 94, 0.14)',
      color: 'var(--oc-success-text, #86efac)',
    };
  }
  if (line.startsWith('-') && !line.startsWith('---')) {
    return {
      background: 'rgba(239, 68, 68, 0.14)',
      color: 'var(--oc-error-text, #fca5a5)',
    };
  }
  if (line.startsWith('@@')) {
    return {
      background: 'rgba(59, 130, 246, 0.12)',
      color: 'var(--oc-primary-text, #93c5fd)',
    };
  }
  return { color: 'var(--oc-fg, #e6e8ec)' };
}

export function DiffDrawer({
  files,
  diffLoading,
  diffError,
  selectedAnchor,
  selectedLabel,
  snippet,
  snippetLoading,
  snippetError,
  onClearAnchor,
}: DiffDrawerProps) {
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const defaults: Record<string, boolean> = {};
    for (const file of files) {
      defaults[file.filePath] = file.collapsedByDefault;
    }
    setCollapsedMap(defaults);
  }, [files]);

  useEffect(() => {
    if (!selectedAnchor) return;
    const targetPath = selectedAnchor.filePath.replace(/\\/g, '/').replace(/^\.\//, '');
    setCollapsedMap((prev) => ({ ...prev, [targetPath]: false }));
    const el = fileRefs.current[targetPath];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selectedAnchor]);

  const toggleFile = (filePath: string) => {
    setCollapsedMap((prev) => ({ ...prev, [filePath]: !prev[filePath] }));
  };

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderLeft: '1px solid var(--oc-border, #2b303a)',
        background: 'var(--oc-bg, #111317)',
      }}
    >
      {selectedAnchor && (
        <div
          style={{
            borderBottom: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-elevated, #1a1d24)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxHeight: '44%',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12px', fontWeight: 600 }}>
                {selectedLabel ?? 'Anchored Code'}
                {selectedAnchor.symbol ? ` · ${selectedAnchor.symbol}` : ''}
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
              >
                {selectedAnchor.filePath}:{selectedAnchor.startLine}
                {selectedAnchor.endLine ? `-${selectedAnchor.endLine}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearAnchor}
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
              Close
            </button>
          </div>

          {snippetLoading && (
            <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>Loading file snippet...</div>
          )}

          {snippetError && (
            <div style={{ fontSize: '12px', color: 'var(--oc-error-text, #ff8a80)' }}>{snippetError}</div>
          )}

          {snippet && !snippetLoading && (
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
                const anchorEnd = selectedAnchor.endLine ?? selectedAnchor.startLine;
                const inRange =
                  line.lineNumber >= selectedAnchor.startLine && line.lineNumber <= anchorEnd;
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
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 600, fontSize: '13px' }}>Changed Files ({files.length})</span>
          <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
            Logic expanded · tests/docs/config collapsed
          </span>
        </div>

        {diffLoading && (
          <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>Loading git diff...</div>
        )}

        {diffError && (
          <div
            style={{
              padding: '10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-error, #d9534f)',
              color: 'var(--oc-error-text, #ff8a80)',
              fontSize: '12px',
            }}
          >
            {diffError}
          </div>
        )}

        {!diffLoading && !diffError && files.length === 0 && (
          <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>
            No file changes found for this branch comparison.
          </div>
        )}

        {files.map((file) => {
          const isCollapsed = collapsedMap[file.filePath] ?? file.collapsedByDefault;
          const isFocused =
            selectedAnchor?.filePath.replace(/\\/g, '/').replace(/^\.\//, '') === file.filePath;

          return (
            <div
              key={file.filePath}
              ref={(el) => {
                fileRefs.current[file.filePath] = el;
              }}
              style={{
                borderRadius: 'var(--oc-radius, 6px)',
                border: isFocused
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => toggleFile(file.filePath)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '8px 10px',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                    {isCollapsed ? '▸' : '▾'}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--oc-mono, monospace)',
                      fontSize: '12px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={file.filePath}
                  >
                    {file.filePath}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, fontSize: '11px' }}>
                  <span style={{ color: CATEGORY_COLORS[file.category], fontWeight: 600 }}>
                    {file.category}
                  </span>
                  <span style={{ color: 'var(--oc-success-text, #4ade80)' }}>+{file.additions}</span>
                  <span style={{ color: 'var(--oc-error-text, #fca5a5)' }}>-{file.deletions}</span>
                </div>
              </button>

              {!isCollapsed && (
                <div
                  style={{
                    borderTop: '1px solid var(--oc-border, #2b303a)',
                    background: 'var(--oc-bg, #111317)',
                    fontFamily: 'var(--oc-mono, monospace)',
                    fontSize: '11px',
                    lineHeight: 1.45,
                    overflowX: 'auto',
                    padding: '6px 0',
                  }}
                >
                  {file.rawDiff ? (
                    file.rawDiff.split('\n').map((line, idx) => {
                      const style = diffLineColor(line);
                      return (
                        <div
                          key={idx}
                          style={{
                            padding: '0 10px',
                            whiteSpace: 'pre',
                            background: style.background,
                            color: style.color,
                          }}
                        >
                          {line || ' '}
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '6px 10px', color: 'var(--oc-muted, #8e96a4)' }}>
                      Binary or empty diff ({file.status})
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
