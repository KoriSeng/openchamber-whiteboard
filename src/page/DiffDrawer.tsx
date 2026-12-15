import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  HunkCategory,
  SemanticHunkOverride,
} from '../shared/schema.ts';

type DiffFilter = 'all' | 'logic' | 'test' | 'docs' | 'other';

interface DiffDrawerProps {
  files: ClassifiedFileDiff[];
  diffLoading: boolean;
  diffError: string | null;
  selectedAnchor: CodeAnchor | null;
  onInspectAnchor: (anchor: CodeAnchor, label: string) => void;
}

const CATEGORY_COLORS: Record<HunkCategory, string> = {
  logic: 'var(--oc-primary-text, #60a5fa)',
  test: 'var(--oc-success-text, #4ade80)',
  docs: 'var(--oc-info-text, #38bdf8)',
  config: 'var(--oc-warning-text, #fbbf24)',
  generated: 'var(--oc-muted, #8e96a4)',
};

const IMPORTANCE_COLORS: Record<SemanticHunkOverride['importance'], string> = {
  high: 'var(--oc-warning-text, #fbbf24)',
  medium: 'var(--oc-primary-text, #60a5fa)',
  low: 'var(--oc-muted, #8e96a4)',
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

function matchesFilter(file: ClassifiedFileDiff, filter: DiffFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'other') return file.category === 'config' || file.category === 'generated';
  return file.category === filter;
}

export function DiffDrawer({
  files,
  diffLoading,
  diffError,
  selectedAnchor,
  onInspectAnchor,
}: DiffDrawerProps) {
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [rawDiffShownMap, setRawDiffShownMap] = useState<Record<string, boolean>>({});
  const [pseudoCollapsedMap, setPseudoCollapsedMap] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const defaults: Record<string, boolean> = {};
    const rawDefaults: Record<string, boolean> = {};
    const pseudoDefaults: Record<string, boolean> = {};
    for (const file of files) {
      defaults[file.filePath] = file.collapsedByDefault;
      rawDefaults[file.filePath] = file.overrides.length === 0;
      for (const override of file.overrides) {
        pseudoDefaults[`${file.filePath}::${override.symbol}`] = Boolean(override.collapsedByDefault);
      }
    }
    setCollapsedMap(defaults);
    setRawDiffShownMap(rawDefaults);
    setPseudoCollapsedMap(pseudoDefaults);
  }, [files]);

  useEffect(() => {
    if (!selectedAnchor) return;
    const targetPath = selectedAnchor.filePath.replace(/\\/g, '/').replace(/^\.\//, '');
    const targetFile = files.find((f) => f.filePath === targetPath);
    if (targetFile && !matchesFilter(targetFile, filter)) {
      setFilter('all');
    }
    setCollapsedMap((prev) => ({ ...prev, [targetPath]: false }));
    requestAnimationFrame(() => {
      const el = fileRefs.current[targetPath];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, [selectedAnchor, files, filter]);

  const counts = useMemo(() => {
    let logic = 0;
    let test = 0;
    let docs = 0;
    let other = 0;
    for (const file of files) {
      if (file.category === 'logic') logic += 1;
      else if (file.category === 'test') test += 1;
      else if (file.category === 'docs') docs += 1;
      else other += 1;
    }
    return { all: files.length, logic, test, docs, other };
  }, [files]);

  const visibleFiles = useMemo(
    () => files.filter((file) => matchesFilter(file, filter)),
    [files, filter],
  );

  const filterPills: Array<{ id: DiffFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'logic', label: 'Logic Only', count: counts.logic },
    { id: 'test', label: 'Tests', count: counts.test },
    { id: 'docs', label: 'Docs', count: counts.docs },
    ...(counts.other > 0 ? [{ id: 'other' as const, label: 'Other', count: counts.other }] : []),
  ];

  const toggleFile = (filePath: string) => {
    setCollapsedMap((prev) => ({ ...prev, [filePath]: !prev[filePath] }));
  };

  const toggleRawDiff = (filePath: string) => {
    setRawDiffShownMap((prev) => ({ ...prev, [filePath]: !prev[filePath] }));
  };

  const togglePseudo = (key: string) => {
    setPseudoCollapsedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
        {filterPills.map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              style={{
                padding: '4px 9px',
                borderRadius: '999px',
                border: active
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: active ? 'var(--oc-selection, rgba(59,130,246,0.18))' : 'transparent',
                color: active ? 'var(--oc-primary-text, #60a5fa)' : 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: active ? 600 : 500,
              }}
            >
              {pill.label} ({pill.count})
            </button>
          );
        })}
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

      {!diffLoading && !diffError && visibleFiles.length === 0 && (
        <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>
          {files.length === 0
            ? 'No file changes found for this branch comparison.'
            : 'No changed files match the selected filter.'}
        </div>
      )}

      {visibleFiles.map((file) => {
        const isCollapsed = collapsedMap[file.filePath] ?? file.collapsedByDefault;
        const isFocused =
          selectedAnchor?.filePath.replace(/\\/g, '/').replace(/^\.\//, '') === file.filePath;
        const hasOverrides = file.overrides.length > 0;
        const showRawDiff = rawDiffShownMap[file.filePath] ?? !hasOverrides;
        const symbols = file.hunkSymbols ?? [];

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
              flexShrink: 0,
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
                {hasOverrides && (
                  <span
                    style={{
                      padding: '1px 5px',
                      borderRadius: '4px',
                      background: 'var(--oc-muted-surface, #242933)',
                      color: 'var(--oc-primary-text, #60a5fa)',
                      fontSize: '10px',
                    }}
                  >
                    {file.overrides.length} {file.overrides.length === 1 ? 'summary' : 'summaries'}
                  </span>
                )}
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
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {symbols.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      padding: '8px 10px',
                      borderBottom: '1px solid var(--oc-border, #2b303a)',
                      background: 'var(--oc-bg, #111317)',
                    }}
                  >
                    {symbols.map((sym) => (
                      <button
                        key={`${sym.symbol}-${sym.startLine}-${sym.endLine}`}
                        type="button"
                        onClick={() =>
                          onInspectAnchor(
                            {
                              filePath: file.filePath,
                              startLine: sym.startLine,
                              endLine: sym.endLine,
                              symbol: sym.symbol,
                            },
                            `${sym.kind} ${sym.symbol}`,
                          )
                        }
                        style={{
                          padding: '2px 7px',
                          borderRadius: '4px',
                          border: '1px solid var(--oc-border, #2b303a)',
                          background: 'var(--oc-elevated, #1a1d24)',
                          color: 'var(--oc-primary-text, #60a5fa)',
                          fontFamily: 'var(--oc-mono, monospace)',
                          fontSize: '10.5px',
                          cursor: 'pointer',
                        }}
                        title={`${sym.kind} ${sym.symbol} (lines ${sym.startLine}-${sym.endLine}, ${sym.source})`}
                      >
                        {sym.kind} {sym.symbol} :{sym.startLine}
                      </button>
                    ))}
                  </div>
                )}

                {hasOverrides && (
                  <div
                    style={{
                      padding: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      background: 'var(--oc-elevated, #1a1d24)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--oc-muted, #9aa3b2)' }}>
                        PSEUDOCODE SUMMARY
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRawDiff(file.filePath)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: '4px',
                          border: '1px solid var(--oc-border, #2b303a)',
                          background: 'var(--oc-bg, #111317)',
                          color: 'var(--oc-fg, #e6e8ec)',
                          cursor: 'pointer',
                          fontSize: '11px',
                        }}
                      >
                        {showRawDiff ? 'Hide Raw Diff' : 'Show Raw Diff'}
                      </button>
                    </div>

                    {file.overrides.map((override) => {
                      const pseudoKey = `${file.filePath}::${override.symbol}`;
                      const pseudoCollapsed = pseudoCollapsedMap[pseudoKey] ?? false;
                      const matchedSym = symbols.find(
                        (s) =>
                          s.symbol === override.symbol ||
                          s.symbol.endsWith(`.${override.symbol}`),
                      );
                      return (
                        <div
                          key={pseudoKey}
                          style={{
                            borderRadius: 'var(--oc-radius, 6px)',
                            border: '1px solid var(--oc-border, #2b303a)',
                            background: 'var(--oc-bg, #111317)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              padding: '6px 9px',
                              borderBottom: pseudoCollapsed
                                ? 'none'
                                : '1px solid var(--oc-border, #2b303a)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => togglePseudo(pseudoKey)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                border: 'none',
                                background: 'transparent',
                                color: 'var(--oc-fg, #e6e8ec)',
                                cursor: 'pointer',
                                fontFamily: 'var(--oc-mono, monospace)',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                padding: 0,
                              }}
                            >
                              <span>{pseudoCollapsed ? '▸' : '▾'}</span>
                              <span>{override.symbol}</span>
                            </button>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px' }}>
                              {matchedSym && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onInspectAnchor(
                                      {
                                        filePath: file.filePath,
                                        startLine: matchedSym.startLine,
                                        endLine: matchedSym.endLine,
                                        symbol: matchedSym.symbol,
                                      },
                                      override.symbol,
                                    )
                                  }
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: 'var(--oc-primary-text, #60a5fa)',
                                    fontFamily: 'var(--oc-mono, monospace)',
                                    fontSize: '10.5px',
                                    cursor: 'pointer',
                                    padding: 0,
                                  }}
                                >
                                  L{matchedSym.startLine}-{matchedSym.endLine}
                                </button>
                              )}
                              <span
                                style={{
                                  textTransform: 'uppercase',
                                  fontWeight: 600,
                                  color: IMPORTANCE_COLORS[override.importance],
                                }}
                              >
                                {override.importance}
                              </span>
                            </div>
                          </div>
                          {!pseudoCollapsed && (
                            <pre
                              style={{
                                margin: 0,
                                padding: '8px 10px',
                                fontFamily: 'var(--oc-mono, monospace)',
                                fontSize: '11px',
                                lineHeight: 1.5,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                color: 'var(--oc-fg, #e6e8ec)',
                              }}
                            >
                              {override.pseudocode}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {showRawDiff && (
                  <div
                    style={{
                      borderTop: hasOverrides ? '1px solid var(--oc-border, #2b303a)' : 'none',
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
            )}
          </div>
        );
      })}
    </div>
  );
}
