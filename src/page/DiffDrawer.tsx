import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeVerificationProgress,
  matchesLensPath,
  normalizeRelPath,
} from '../shared/coverage.ts';
import { t, type MessageKey } from '../shared/i18n.ts';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  DiffLens,
  HunkCategory,
  SemanticHunkOverride,
} from '../shared/schema.ts';
import { useLocale } from './useLocale.ts';

type DiffFilter = 'all' | 'logic' | 'unexplained' | 'test' | 'docs' | 'other';

interface DiffDrawerProps {
  files: ClassifiedFileDiff[];
  diffLoading: boolean;
  diffError: string | null;
  selectedAnchor: CodeAnchor | null;
  onInspectAnchor: (anchor: CodeAnchor, label: string) => void;
  lenses?: DiffLens[];
  unexplainedPaths?: string[];
  verifiedPaths?: Set<string>;
  onToggleVerified?: (filePath: string) => void;
  onMarkAllVerified?: () => void;
  onClearVerified?: () => void;
  onAskAboutFile?: (filePath: string) => void;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  highlightedFilePath?: string | null;
  onHighlightFile?: (filePath: string | null) => void;
  onSummarizeFile?: (file: ClassifiedFileDiff) => void;
  summarizingFile?: string | null;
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
  lenses = [],
  unexplainedPaths = [],
  verifiedPaths = new Set<string>(),
  onToggleVerified,
  onMarkAllVerified,
  onClearVerified,
  onAskAboutFile,
  searchQuery = '',
  onSearchQueryChange,
  searchInputRef,
  highlightedFilePath = null,
  onHighlightFile,
  onSummarizeFile,
  summarizingFile = null,
}: DiffDrawerProps) {
  useLocale();
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [activeLensId, setActiveLensId] = useState<string>('all');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [rawDiffShownMap, setRawDiffShownMap] = useState<Record<string, boolean>>({});
  const [pseudoCollapsedMap, setPseudoCollapsedMap] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (activeLensId !== 'all' && !lenses.some((l) => l.id === activeLensId)) {
      setActiveLensId('all');
    }
  }, [lenses, activeLensId]);

  const unexplainedSet = useMemo(
    () => new Set(unexplainedPaths.map((p) => normalizeRelPath(p))),
    [unexplainedPaths],
  );

  const activeLens = useMemo(
    () => (activeLensId === 'all' ? null : lenses.find((l) => l.id === activeLensId) ?? null),
    [lenses, activeLensId],
  );

  const lensCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const lens of lenses) {
      let count = 0;
      for (const file of files) {
        if (lens.filePaths.some((pat) => matchesLensPath(file.filePath, pat))) {
          count += 1;
        }
      }
      map.set(lens.id, count);
    }
    return map;
  }, [lenses, files]);

  const lensFilteredFiles = useMemo(() => {
    if (!activeLens) return files;
    return files.filter((file) =>
      activeLens.filePaths.some((pat) => matchesLensPath(file.filePath, pat)),
    );
  }, [files, activeLens]);

  const progress = useMemo(
    () => computeVerificationProgress(files, verifiedPaths),
    [files, verifiedPaths],
  );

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
    const targetPath = normalizeRelPath(selectedAnchor.filePath);
    const targetFile = files.find((f) => f.filePath === targetPath);
    if (targetFile) {
      if (
        activeLens &&
        !activeLens.filePaths.some((pat) => matchesLensPath(targetFile.filePath, pat))
      ) {
        setActiveLensId('all');
      }
      const hiddenByFilter =
        filter === 'unexplained'
          ? !unexplainedSet.has(normalizeRelPath(targetFile.filePath))
          : !matchesFilter(targetFile, filter);
      if (hiddenByFilter) {
        setFilter('all');
      }
    }
    setCollapsedMap((prev) => ({ ...prev, [targetPath]: false }));
    requestAnimationFrame(() => {
      const el = fileRefs.current[targetPath];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, [selectedAnchor, files, filter, activeLens, unexplainedSet]);

  const counts = useMemo(() => {
    let logic = 0;
    let unexplained = 0;
    let test = 0;
    let docs = 0;
    let other = 0;
    for (const file of lensFilteredFiles) {
      if (unexplainedSet.has(normalizeRelPath(file.filePath))) {
        unexplained += 1;
      }
      if (file.category === 'logic') logic += 1;
      else if (file.category === 'test') test += 1;
      else if (file.category === 'docs') docs += 1;
      else other += 1;
    }
    return { all: lensFilteredFiles.length, logic, unexplained, test, docs, other };
  }, [lensFilteredFiles, unexplainedSet]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFiles = useMemo(() => {
    const byCategory =
      filter === 'unexplained'
        ? lensFilteredFiles.filter((file) =>
            unexplainedSet.has(normalizeRelPath(file.filePath)),
          )
        : lensFilteredFiles.filter((file) => matchesFilter(file, filter));
    if (!normalizedQuery) return byCategory;
    return byCategory.filter((file) => {
      if (file.filePath.toLowerCase().includes(normalizedQuery)) return true;
      if ((file.hunkSymbols ?? []).some((s) => s.symbol.toLowerCase().includes(normalizedQuery))) {
        return true;
      }
      return file.overrides.some((o) => o.symbol.toLowerCase().includes(normalizedQuery));
    });
  }, [lensFilteredFiles, filter, unexplainedSet, normalizedQuery]);

  const filterPills: Array<{ id: DiffFilter; label: string; count: number; warn?: boolean }> = [
    { id: 'all', label: t('diff.filterAll'), count: counts.all },
    { id: 'logic', label: t('diff.filterLogic'), count: counts.logic },
    ...(counts.unexplained > 0
      ? [{ id: 'unexplained' as const, label: t('diff.filterUnexplained'), count: counts.unexplained, warn: true }]
      : []),
    { id: 'test', label: t('diff.filterTests'), count: counts.test },
    { id: 'docs', label: t('diff.filterDocs'), count: counts.docs },
    ...(counts.other > 0 ? [{ id: 'other' as const, label: t('diff.filterOther'), count: counts.other }] : []),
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
      {!diffLoading && files.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '7px 10px',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-elevated, #1a1d24)',
            fontSize: '11px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, color: 'var(--oc-fg, #e6e8ec)' }}>
              {t('diff.verifiedCount', { verified: progress.verifiedLogic, total: progress.totalLogic })}
            </span>
            {progress.foldedNonLogic > 0 && (
              <span style={{ color: 'var(--oc-muted, #8e96a4)' }}>
                • {t('diff.foldedNonLogic', { count: progress.foldedNonLogic })}
              </span>
            )}
            {unexplainedPaths.length > 0 && (
              <span style={{ color: 'var(--oc-warning-text, #fbbf24)', fontWeight: 500 }}>
                • {t('diff.unexplainedCount', { count: unexplainedPaths.length })}
              </span>
            )}
          </div>
          {onToggleVerified && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              {onMarkAllVerified && progress.verifiedLogic < progress.totalLogic && (
                <button
                  type="button"
                  onClick={onMarkAllVerified}
                  style={{
                    padding: '2px 7px',
                    borderRadius: '4px',
                    border: '1px solid var(--oc-border, #2b303a)',
                    background: 'var(--oc-bg, #111317)',
                    color: 'var(--oc-fg, #e6e8ec)',
                    cursor: 'pointer',
                    fontSize: '10.5px',
                  }}
                >
                  {t('diff.verifyLogic')}
                </button>
              )}
              {onClearVerified && progress.verifiedAll > 0 && (
                <button
                  type="button"
                  onClick={onClearVerified}
                  style={{
                    padding: '2px 7px',
                    borderRadius: '4px',
                    border: '1px solid var(--oc-border, #2b303a)',
                    background: 'transparent',
                    color: 'var(--oc-muted, #9aa3b2)',
                    cursor: 'pointer',
                    fontSize: '10.5px',
                  }}
                >
                  {t('diff.reset')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {lenses.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            padding: '7px 10px',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px solid var(--oc-border, #2b303a)',
            background: 'var(--oc-elevated, #1a1d24)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--oc-muted, #8e96a4)', marginRight: '2px' }}>
              {t('diff.lensesLabel')}
            </span>
            <button
              type="button"
              onClick={() => setActiveLensId('all')}
              style={{
                padding: '3px 8px',
                borderRadius: '999px',
                border:
                  activeLensId === 'all'
                    ? '1px solid var(--oc-primary, #3b82f6)'
                    : '1px solid var(--oc-border, #2b303a)',
                background:
                  activeLensId === 'all' ? 'var(--oc-selection, rgba(59,130,246,0.18))' : 'transparent',
                color:
                  activeLensId === 'all'
                    ? 'var(--oc-primary-text, #60a5fa)'
                    : 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '10.5px',
                fontWeight: activeLensId === 'all' ? 600 : 500,
              }}
            >
              {t('diff.lensAll', { count: files.length })}
            </button>
            {lenses.map((lens) => {
              const active = activeLensId === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  onClick={() => setActiveLensId(lens.id)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '999px',
                    border: active
                      ? '1px solid var(--oc-primary, #3b82f6)'
                      : '1px solid var(--oc-border, #2b303a)',
                    background: active ? 'var(--oc-selection, rgba(59,130,246,0.18))' : 'transparent',
                    color: active ? 'var(--oc-primary-text, #60a5fa)' : 'var(--oc-fg, #e6e8ec)',
                    cursor: 'pointer',
                    fontSize: '10.5px',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  {lens.title} ({lensCounts.get(lens.id) ?? 0})
                </button>
              );
            })}
          </div>
          {activeLens?.description && (
            <div style={{ fontSize: '11px', color: 'var(--oc-muted, #9aa3b2)', lineHeight: 1.4 }}>
              {activeLens.description}
            </div>
          )}
        </div>
      )}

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
                  ? pill.warn
                    ? '1px solid var(--oc-warning, #f59e0b)'
                    : '1px solid var(--oc-primary, #3b82f6)'
                  : pill.warn
                    ? '1px solid rgba(245, 158, 11, 0.45)'
                    : '1px solid var(--oc-border, #2b303a)',
                background: active
                  ? pill.warn
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'var(--oc-selection, rgba(59,130,246,0.18))'
                  : 'transparent',
                color: pill.warn
                  ? 'var(--oc-warning-text, #fbbf24)'
                  : active
                    ? 'var(--oc-primary-text, #60a5fa)'
                    : 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: active ? 600 : 500,
              }}
            >
              {pill.label} ({pill.count})
            </button>
          );
        })}
        {onSearchQueryChange && (
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t('diff.searchPlaceholder')}
            style={{
              marginInlineStart: 'auto',
              minWidth: '140px',
              flex: '1 1 150px',
              maxWidth: '220px',
              padding: '3px 8px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-fg, #e6e8ec)',
              fontSize: '11px',
            }}
          />
        )}
      </div>

      {diffLoading && (
        <div style={{ fontSize: '12px', color: 'var(--oc-muted, #8e96a4)' }}>{t('diff.loading')}</div>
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
            ? t('diff.emptyNoChanges')
            : t('diff.emptyNoMatch')}
        </div>
      )}

      {visibleFiles.map((file) => {
        const isCollapsed = collapsedMap[file.filePath] ?? file.collapsedByDefault;
        const normPath = normalizeRelPath(file.filePath);
        const isFocused =
          selectedAnchor ? normalizeRelPath(selectedAnchor.filePath) === normPath : false;
        const isVerified = verifiedPaths.has(normPath);
        const isUnexplained = unexplainedSet.has(normPath);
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
                : isVerified
                  ? '1px solid rgba(34, 197, 94, 0.35)'
                  : '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 10px',
                opacity: isVerified ? 0.78 : 1,
              }}
            >
              {onToggleVerified && (
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={() => onToggleVerified(file.filePath)}
                  title={isVerified ? t('diff.verifiedTitleOn') : t('diff.verifiedTitleOff')}
                  style={{ margin: 0, cursor: 'pointer', flexShrink: 0 }}
                />
              )}
              <button
                type="button"
                onClick={() => toggleFile(file.filePath)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: 0,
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
                      textDecoration: isVerified ? 'line-through' : 'none',
                    }}
                    title={file.filePath}
                  >
                    {file.filePath}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0, fontSize: '11px' }}>
                  {onHighlightFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const isCurrentlyHighlighted =
                          highlightedFilePath && normalizeRelPath(highlightedFilePath) === normPath;
                        onHighlightFile(isCurrentlyHighlighted ? null : normPath);
                      }}
                      style={{
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border:
                          highlightedFilePath && normalizeRelPath(highlightedFilePath) === normPath
                            ? '1px solid var(--oc-info-text, #38bdf8)'
                            : '1px solid var(--oc-border, #2b303a)',
                        background:
                          highlightedFilePath && normalizeRelPath(highlightedFilePath) === normPath
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'transparent',
                        color:
                          highlightedFilePath && normalizeRelPath(highlightedFilePath) === normPath
                            ? 'var(--oc-info-text, #38bdf8)'
                            : 'var(--oc-muted, #9aa3b2)',
                        fontSize: '10px',
                        cursor: 'pointer',
                      }}
                      title={t('diff.highlightTitle')}
                    >
                      {t('diff.canvas')}
                    </button>
                  )}
                  {isUnexplained && (
                    <span
                      style={{
                        padding: '1px 5px',
                        borderRadius: '4px',
                        background: 'rgba(245, 158, 11, 0.16)',
                        color: 'var(--oc-warning-text, #fbbf24)',
                        fontSize: '10px',
                        fontWeight: 600,
                      }}
                      title={t('diff.unexplainedTitle')}
                    >
                      {t('diff.unexplainedBadge')}
                    </span>
                  )}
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
                      {file.overrides.length === 1
                        ? t('diff.overrides_one', { count: file.overrides.length })
                        : t('diff.overrides_many', { count: file.overrides.length })}
                    </span>
                  )}
                  <span style={{ color: CATEGORY_COLORS[file.category], fontWeight: 600 }}>
                    {t(`category.${file.category}` as MessageKey)}
                  </span>
                  <span style={{ color: 'var(--oc-success-text, #4ade80)' }}>+{file.additions}</span>
                  <span style={{ color: 'var(--oc-error-text, #fca5a5)' }}>-{file.deletions}</span>
                </div>
              </button>
            </div>

            {!isCollapsed && (
              <div
                style={{
                  borderTop: '1px solid var(--oc-border, #2b303a)',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {isUnexplained && onAskAboutFile && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '6px 10px',
                      borderBottom: '1px solid var(--oc-border, #2b303a)',
                      background: 'rgba(245, 158, 11, 0.08)',
                      fontSize: '11px',
                    }}
                  >
                    <span style={{ color: 'var(--oc-warning-text, #fbbf24)' }}>
                      {t('diff.notReferenced')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAskAboutFile(file.filePath)}
                      style={{
                        flexShrink: 0,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        border: '1px solid var(--oc-warning, #f59e0b)',
                        background: 'transparent',
                        color: 'var(--oc-warning-text, #fbbf24)',
                        cursor: 'pointer',
                        fontSize: '10.5px',
                        fontWeight: 600,
                      }}
                    >
                      {t('common.askAgent')}
                    </button>
                  </div>
                )}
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
                        title={t('diff.symbolTitle', {
                          kind: sym.kind,
                          symbol: sym.symbol,
                          start: sym.startLine,
                          end: sym.endLine,
                          source: sym.source,
                        })}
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--oc-muted, #9aa3b2)' }}>
                        {t('diff.pseudocodeSummary')}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {onSummarizeFile && file.category !== 'generated' && file.rawDiff.trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() => onSummarizeFile(file)}
                            disabled={Boolean(summarizingFile)}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '4px',
                              border: '1px solid var(--oc-border, #2b303a)',
                              background: 'var(--oc-bg, #111317)',
                              color: 'var(--oc-primary-text, #60a5fa)',
                              cursor: summarizingFile ? 'wait' : 'pointer',
                              fontSize: '11px',
                            }}
                            title={t('diff.resummarizeTitle')}
                          >
                            {summarizingFile === file.filePath ? t('diff.summarizing') : t('diff.resummarize')}
                          </button>
                        )}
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
                          {showRawDiff ? t('diff.hideRawDiff') : t('diff.showRawDiff')}
                        </button>
                      </div>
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
                                {t(`importance.${override.importance}` as MessageKey)}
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

                {!hasOverrides &&
                  onSummarizeFile &&
                  file.category !== 'generated' &&
                  file.rawDiff.trim().length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '6px 10px',
                        borderBottom: '1px solid var(--oc-border, #2b303a)',
                        background: 'var(--oc-elevated, #1a1d24)',
                        fontSize: '11px',
                      }}
                    >
                      <span style={{ color: 'var(--oc-muted, #9aa3b2)' }}>
                        {t('diff.noPseudocode')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSummarizeFile(file)}
                        disabled={Boolean(summarizingFile)}
                        style={{
                          flexShrink: 0,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          border: '1px solid var(--oc-border, #2b303a)',
                          background: 'var(--oc-bg, #111317)',
                          color: 'var(--oc-primary-text, #60a5fa)',
                          cursor: summarizingFile ? 'wait' : 'pointer',
                          fontSize: '10.5px',
                          fontWeight: 500,
                        }}
                        title={t('diff.summarizeTitle')}
                      >
                        {summarizingFile === file.filePath ? t('diff.summarizing') : t('diff.summarizeSmallModel')}
                      </button>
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
                        {t('diff.binaryOrEmpty', { status: file.status })}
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
