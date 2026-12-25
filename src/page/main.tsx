import '@xyflow/react/dist/style.css';
import './canvas.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { connectHost, isGuestAttachItem, type HostClient, type JsonValue } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import {
  findUnexplainedLogicFiles,
  normalizeRelPath,
  orderStackedReviews,
} from '../shared/coverage.ts';
import { exportReviewToMarkdown } from '../shared/exporter.ts';
import type { ExportedDiagramLayout } from '../shared/exportHtml.ts';
import {
  browserLocaleTags,
  getLocale,
  LOCALES,
  LOCALE_NATIVE_NAMES,
  localeDirection,
  localeHtmlLang,
  parseLocalePreference,
  resolveLocale,
  resolveLocaleWithHost,
  setLocale,
  t,
  type LocalePreference,
} from '../shared/i18n.ts';
import {
  buildDecisionChallengePrompt,
  buildExplainFlowPrompt,
  buildNodeChallengePrompt,
  buildRefreshReviewPrompt,
  buildUnexplainedFilePrompt,
  buildWhiteboardReviewPrompt,
} from '../shared/prompts.ts';
import {
  type AutoReviewMode,
  type AutoReviewSettings,
  DEFAULT_AUTO_REVIEW_MODE,
  DEFAULT_DECISION_TRACKING_MODE,
  DEFAULT_MIN_LOGIC_FILES,
  type DecisionTrackingMode,
  evaluateReviewNudge,
  parseAutoReviewSettings,
} from '../shared/nudge.ts';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  DecisionEntry,
  DiagramNode,
  FileSnippetResponse,
  ReviewFreshness,
  WhiteboardProjectSummary,
  WhiteboardReview,
  WhiteboardReviewSummary,
  WorkspaceChangeStatus,
} from '../shared/schema.ts';
import { describeServiceError, fetchServiceJson, postServiceJson } from '../shared/serviceClient.ts';
import { MAX_TAGS_PER_REVIEW, normalizeTag, tagValue } from '../shared/tags.ts';
import {
  SMALL_MODEL_HUNK_SYSTEM,
  SMALL_MODEL_MAX_TOKENS_HUNK,
  SMALL_MODEL_MAX_TOKENS_REVIEW,
  SMALL_MODEL_REVIEW_SYSTEM,
  buildSmallModelHunkPrompt,
  buildSmallModelReviewPrompt,
  describeGenerateError,
  parseSmallModelHunkResponse,
  parseSmallModelReviewResponse,
} from '../shared/smallModel.ts';
import { CalloutsBanner } from './CalloutsBanner.tsx';
import { CodeSnippetCard } from './CodeSnippetCard.tsx';
import { DecisionLog } from './DecisionLog.tsx';
import { DiagramCanvas, type SelectionTarget } from './DiagramCanvas.tsx';
import { DiffDrawer } from './DiffDrawer.tsx';
import { FlowWalkthrough } from './FlowWalkthrough.tsx';
import { layoutDiagram, type LayoutDensity } from './layout.ts';
import {
  filterSummariesByTag,
  findCurrentTag,
  groupByKind,
  listKindOptions,
  matchesTagFilters,
  matchesTitle,
  normalizeDirPath,
  resolveAutoKind,
  selectTagViewSummaries,
} from './reviewGroups.ts';
import { SequenceCanvas } from './SequenceCanvas.tsx';
import { tRich } from './richText.tsx';
import { useLocale } from './useLocale.ts';

type DrawerTab = 'flow' | 'diff' | 'decisions';
type CompactTab = 'canvas' | 'flow' | 'diff' | 'decisions';
type SequenceViewMode = 'swimlane' | 'graph';

function isExplainReview(item: { mode?: string; baseRef?: string } | null | undefined): boolean {
  if (!item) return false;
  return item.mode === 'explain' || !item.baseRef?.trim();
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return t('time.justNow');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t('time.minutesAgo', { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t('time.hoursAgo', { n: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  return t('time.daysAgo', { n: diffDay });
}

function basenameOf(dir: string | null): string {
  if (!dir) return t('common.noProject');
  const parts = dir.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] ?? dir;
}

function PageApp({ host }: { host: HostClient }) {
  const locale = useLocale();
  const [surface, setSurface] = useState<string>('page');
  const [hostReady, setHostReady] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number>(1024);
  const [panelView, setPanelView] = useState<'list' | 'review'>('review');
  const [compactTab, setCompactTab] = useState<CompactTab>('canvas');

  const [hostDirectory, setHostDirectory] = useState<string | null>(null);
  const [selectedProjectDir, setSelectedProjectDir] = useState<string | null>(null);
  const [projects, setProjects] = useState<WhiteboardProjectSummary[]>([]);
  const [summaries, setSummaries] = useState<WhiteboardReviewSummary[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [review, setReview] = useState<WhiteboardReview | null>(null);
  const [activeDiagramId, setActiveDiagramId] = useState<string | null>(null);
  const [sequenceView, setSequenceView] = useState<SequenceViewMode>('swimlane');

  const [drawerTab, setDrawerTab] = useState<DrawerTab>('diff');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [canvasPercent, setCanvasPercent] = useState(56);
  const [files, setFiles] = useState<ClassifiedFileDiff[]>([]);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [freshness, setFreshness] = useState<ReviewFreshness | null>(null);
  const [verifiedByReview, setVerifiedByReview] = useState<Record<string, string[]>>({});
  const [diffSearchQuery, setDiffSearchQuery] = useState('');
  const [highlightedFilePath, setHighlightedFilePath] = useState<string | null>(null);

  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [selectedAnchor, setSelectedAnchor] = useState<CodeAnchor | null>(null);
  const [snippet, setSnippet] = useState<FileSnippetResponse | null>(null);
  const [snippetLoading, setSnippetLoading] = useState(false);
  const [snippetError, setSnippetError] = useState<string | null>(null);
  const [flowTopic, setFlowTopic] = useState('');
  const [layoutDensity, setLayoutDensity] = useState<LayoutDensity>('compact');
  const [quickDraftBusy, setQuickDraftBusy] = useState(false);
  const [summarizingFile, setSummarizingFile] = useState<string | null>(null);
  const [autoReviewSettings, setAutoReviewSettings] = useState<AutoReviewSettings>({
    mode: DEFAULT_AUTO_REVIEW_MODE,
    minLogicFiles: DEFAULT_MIN_LOGIC_FILES,
    decisionTracking: DEFAULT_DECISION_TRACKING_MODE,
  });
  const [dismissedNudgeByProject, setDismissedNudgeByProject] = useState<Record<string, string>>({});
  const [localePreference, setLocalePreference] = useState<LocalePreference>('auto');
  const hostLocaleRef = useRef<string | null>(null);
  const localePreferenceRef = useRef<LocalePreference>('auto');
  const [changeStatus, setChangeStatus] = useState<WorkspaceChangeStatus | null>(null);
  const [subBarMode, setSubBarMode] = useState<'status' | 'explain' | 'settings'>('status');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  const [listViewMode, setListViewMode] = useState<'project' | 'tags'>('project');
  const [groupKind, setGroupKind] = useState<string>('auto');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagsQuery, setTagsQuery] = useState('');
  const [onlyCurrentTag, setOnlyCurrentTag] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const [allSummaries, setAllSummaries] = useState<WhiteboardReviewSummary[]>([]);
  const [allLoading, setAllLoading] = useState(false);
  const [allError, setAllError] = useState<string | null>(null);
  const [defaultTags, setDefaultTags] = useState<string[]>([]);
  const [tagEditorFor, setTagEditorFor] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [tagEditError, setTagEditError] = useState<string | null>(null);
  const [tagBusy, setTagBusy] = useState(false);
  const [savedMarks, setSavedMarks] = useState<Record<string, number>>({});
  const [tagPaneCollapsed, setTagPaneCollapsed] = useState(false);

  const hostDirRef = useRef<string | null>(null);
  const selectedDirRef = useRef<string | null>(null);
  selectedDirRef.current = selectedProjectDir;
  const activeReviewIdRef = useRef<string | null>(null);
  activeReviewIdRef.current = activeReviewId;
  const autoReviewSettingsRef = useRef<AutoReviewSettings>(autoReviewSettings);
  autoReviewSettingsRef.current = autoReviewSettings;
  const dismissedNudgeRef = useRef<Record<string, string>>(dismissedNudgeByProject);
  dismissedNudgeRef.current = dismissedNudgeByProject;
  const autoDraftAttemptedRef = useRef<Set<string>>(new Set());
  const handleQuickDraftRef = useRef<() => Promise<void>>(async () => {});
  const initializedRef = useRef(false);
  const hostSessionIdRef = useRef<string | null>(null);
  const tagBusyRef = useRef(false);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const mainContainerRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const selectedByProjectRef = useRef<Record<string, string>>({});

  const activeDirectory = selectedProjectDir ?? hostDirectory;
  const isPanelSurface = surface === 'panel';
  const isCompact = containerWidth > 0 && containerWidth < 760;
  const isPanelCompact = isPanelSurface && isCompact;

  const persistSelectedReview = useCallback(
    (projectDir: string, reviewId: string) => {
      selectedByProjectRef.current = {
        ...selectedByProjectRef.current,
        [projectDir]: reviewId,
      };
      void host.storage.set('selectedReviewId', reviewId).catch(() => {});
      void host.storage.set('selectedReviewTarget', { projectDir, reviewId }).catch(() => {});
      void host.storage
        .set('selectedReviewByProject', selectedByProjectRef.current as unknown as JsonValue)
        .catch(() => {});
    },
    [host],
  );

  const loadProjectsIndex = useCallback(async (): Promise<WhiteboardProjectSummary[]> => {
    try {
      const resp = await fetchServiceJson<{ projects: WhiteboardProjectSummary[] }>(
        host,
        '/projects',
      );
      const list = resp.projects ?? [];
      setProjects(list);
      return list;
    } catch {
      return [];
    }
  }, [host]);

  const loadChangeStatus = useCallback(
    async (targetDir: string | null): Promise<WorkspaceChangeStatus | null> => {
      if (!targetDir) {
        setChangeStatus(null);
        return null;
      }
      try {
        const status = await fetchServiceJson<WorkspaceChangeStatus>(host, '/change-status', {
          dir: targetDir,
        });
        if (normalizeDirPath(selectedDirRef.current) === normalizeDirPath(targetDir)) {
          setChangeStatus(status);
        }
        return status;
      } catch {
        if (normalizeDirPath(selectedDirRef.current) === normalizeDirPath(targetDir)) {
          setChangeStatus(null);
        }
        return null;
      }
    },
    [host],
  );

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
          setHighlightedFilePath(null);
          setDiffSearchQuery('');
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
        setFreshness(null);
        setChangeStatus(null);
        return;
      }
      setDiffError(null);
      void loadChangeStatus(targetDir);
      try {
        const [{ reviews }, storedMapRaw, legacyId] = await Promise.all([
          fetchServiceJson<{ reviews: WhiteboardReviewSummary[] }>(host, '/reviews', {
            dir: targetDir,
          }),
          host.storage.get('selectedReviewByProject').catch(() => null),
          host.storage.get('selectedReviewId').catch(() => null),
        ]);

        if (storedMapRaw && typeof storedMapRaw === 'object' && !Array.isArray(storedMapRaw)) {
          const parsedMap: Record<string, string> = {};
          for (const [k, v] of Object.entries(storedMapRaw as Record<string, unknown>)) {
            if (typeof v === 'string') parsedMap[k] = v;
          }
          selectedByProjectRef.current = parsedMap;
        }

        setSummaries(reviews ?? []);
        const currentActive = activeReviewIdRef.current;
        const mapCandidate = selectedByProjectRef.current[targetDir];
        const fallbackStored =
          preferredId !== undefined
            ? preferredId
            : mapCandidate ?? (typeof legacyId === 'string' ? legacyId : null);

        const candidateId =
          isRefresh && currentActive && reviews.some((r) => r.id === currentActive)
            ? currentActive
            : typeof fallbackStored === 'string' && reviews.some((r) => r.id === fallbackStored)
              ? fallbackStored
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
    [host, loadChangeStatus, loadReviewDetail],
  );

  const loadAllReviews = useCallback(async (): Promise<void> => {
    setAllLoading(true);
    try {
      const resp = await fetchServiceJson<{ reviews: WhiteboardReviewSummary[] }>(host, '/all-reviews');
      setAllSummaries(resp.reviews ?? []);
      setAllError(null);
    } catch (err) {
      // Keep the previous list and surface the failure instead of showing an empty state.
      setAllError(describeServiceError(err).message);
    } finally {
      setAllLoading(false);
    }
  }, [host]);

  const loadDefaultTags = useCallback(async (dir: string | null): Promise<void> => {
    if (!dir) {
      setDefaultTags([]);
      return;
    }
    try {
      const resp = await fetchServiceJson<{ defaultTags: string[] }>(host, '/default-tags', { dir });
      setDefaultTags(Array.isArray(resp.defaultTags) ? resp.defaultTags : []);
    } catch {
      setDefaultTags([]);
    }
  }, [host]);

  const changeListViewMode = useCallback(
    (next: 'project' | 'tags') => {
      setListViewMode(next);
      setTagFilter(null);
      setTagEditorFor(null);
      setTagEditError(null);
      void host.storage.set('listViewMode', next).catch(() => {});
    },
    [host],
  );

  const changeGroupKind = useCallback(
    (next: string) => {
      setGroupKind(next);
      setTagFilter(null);
      setTagEditorFor(null);
      setTagEditError(null);
      void host.storage.set('groupKind', next).catch(() => {});
    },
    [host],
  );

  useEffect(() => {
    if (!hostReady || listViewMode !== 'tags') return;
    void loadDefaultTags(activeDirectory);
    if (!isPanelSurface) void loadAllReviews();
  }, [hostReady, isPanelSurface, listViewMode, activeDirectory, loadAllReviews, loadDefaultTags]);

  // Track iframe width for compact rail vs full split-pane adaptation
  useEffect(() => {
    document.documentElement.lang = localeHtmlLang(locale);
    document.documentElement.dir = localeDirection(locale);
  }, [locale]);

  useEffect(() => {
    const el = rootContainerRef.current;
    if (!el) return;
    setContainerWidth(el.clientWidth || window.innerWidth || 1024);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (typeof nextWidth === 'number' && nextWidth > 0) {
        setContainerWidth(nextWidth);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
      .get('uiLocale')
      .then((val) => {
        const pref = parseLocalePreference(val);
        localePreferenceRef.current = pref;
        setLocalePreference(pref);
        setLocale(resolveLocaleWithHost(pref, hostLocaleRef.current, browserLocaleTags()));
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

    void host.storage
      .get('autoReviewSettings')
      .then((val) => {
        const parsed = parseAutoReviewSettings(val);
        autoReviewSettingsRef.current = parsed;
        setAutoReviewSettings(parsed);
      })
      .catch(() => {});

    void host.storage
      .get('dismissedNudgeByProject')
      .then((val) => {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const parsed: Record<string, string> = {};
          for (const [dir, key] of Object.entries(val as Record<string, unknown>)) {
            if (typeof key === 'string') parsed[dir] = key;
          }
          dismissedNudgeRef.current = parsed;
          setDismissedNudgeByProject(parsed);
        }
      })
      .catch(() => {});

    void host.storage
      .get('listViewMode')
      .then((val) => {
        if (val === 'project' || val === 'tags') {
          setListViewMode(val);
        }
      })
      .catch(() => {});

    void host.storage
      .get('groupKind')
      .then((val) => {
        if (typeof val === 'string' && val.trim()) {
          setGroupKind(val.trim());
        }
      })
      .catch(() => {});


    const unsubLocale =
      host.onLocale?.((hostLocale) => {
        hostLocaleRef.current = hostLocale;
        setLocale(
          resolveLocaleWithHost(localePreferenceRef.current, hostLocale, browserLocaleTags()),
        );
      }) ?? (() => {});

    const unsubReady = host.onReady((ctx) => {
      applyHostReady(ctx, document.documentElement);
      hostSessionIdRef.current = ctx.session?.id ?? null;
      hostLocaleRef.current = typeof ctx.locale === 'string' ? ctx.locale : null;
      setLocale(
        resolveLocaleWithHost(
          localePreferenceRef.current,
          hostLocaleRef.current,
          browserLocaleTags(),
        ),
      );
      const nextSurface = typeof ctx.surface === 'string' ? ctx.surface : 'page';
      setSurface(nextSurface);
      setHostReady(true);

      const prevHostDir = hostDirRef.current;
      hostDirRef.current = ctx.directory;
      setHostDirectory(ctx.directory);

      if (!initializedRef.current) {
        initializedRef.current = true;
        if (nextSurface === 'panel') {
          setPanelView('list');
        }
        void (async () => {
          const [projectList, targetRaw] = await Promise.all([
            loadProjectsIndex(),
            host.storage.get('selectedReviewTarget').catch(() => null),
          ]);

          const targetObj =
            targetRaw && typeof targetRaw === 'object' && !Array.isArray(targetRaw)
              ? (targetRaw as Record<string, unknown>)
              : null;
          const targetDir =
            typeof targetObj?.projectDir === 'string' ? targetObj.projectDir : null;
          const targetReviewId =
            typeof targetObj?.reviewId === 'string' ? targetObj.reviewId : null;

          const normHost = normalizeDirPath(ctx.directory);
          const hostProject = projectList.find((p) => normalizeDirPath(p.projectDir) === normHost);

          let initialDir = ctx.directory;
          let initialReviewId: string | null | undefined = undefined;

          if (nextSurface === 'panel') {
            if (targetDir && normalizeDirPath(targetDir) === normHost) {
              initialReviewId = targetReviewId;
            }
          } else if (
            targetDir &&
            projectList.some((p) => normalizeDirPath(p.projectDir) === normalizeDirPath(targetDir))
          ) {
            initialDir = targetDir;
            initialReviewId = targetReviewId;
          } else if ((!hostProject || hostProject.reviewCount === 0) && projectList.length > 0) {
            initialDir = projectList[0]!.projectDir;
          }

          selectedDirRef.current = initialDir;
          setSelectedProjectDir(initialDir);
          await loadWorkspaceReviews(initialDir, initialReviewId);
        })();
        return;
      }

      if (ctx.directory !== prevHostDir) {
        selectedDirRef.current = ctx.directory;
        setSelectedProjectDir(ctx.directory);
        setSelectedAnchor(null);
        setSelectedTargetId(null);
        setSnippet(null);
        setHighlightedFilePath(null);
        void loadProjectsIndex();
        void loadWorkspaceReviews(ctx.directory);
      }
    });

    const unsubDir = host.onDirectory((nextDir) => {
      const prevHostDir = hostDirRef.current;
      hostDirRef.current = nextDir;
      setHostDirectory(nextDir);
      if (nextDir !== prevHostDir) {
        selectedDirRef.current = nextDir;
        setSelectedProjectDir(nextDir);
        setSelectedAnchor(null);
        setSelectedTargetId(null);
        setSnippet(null);
        setHighlightedFilePath(null);
        void loadProjectsIndex();
        void loadWorkspaceReviews(nextDir);
      }
    });

    const unsubSession =
      typeof host.onSession === 'function'
        ? host.onSession((session) => {
            hostSessionIdRef.current = session?.id ?? null;
          })
        : () => {};

    const unsubEvent = host.onServiceEvent((ev) => {
      if (ev.topic !== 'whiteboard:refresh') return;
      void loadProjectsIndex();
      const evData =
        ev.data && typeof ev.data === 'object' && !Array.isArray(ev.data)
          ? (ev.data as Record<string, unknown>)
          : null;
      const evDir = normalizeDirPath(typeof evData?.directory === 'string' ? evData.directory : null);
      const trigger = typeof evData?.trigger === 'string' ? evData.trigger : null;
      const currentSelected = selectedDirRef.current;
      if (currentSelected && (!evDir || evDir === normalizeDirPath(currentSelected))) {
        void loadWorkspaceReviews(currentSelected, undefined, true);
        if (trigger === 'turn-finished') {
          void (async () => {
            const status = await loadChangeStatus(currentSelected);
            const dismissedKey =
              dismissedNudgeRef.current[normalizeDirPath(currentSelected) ?? currentSelected] ?? null;
            const evalResult = evaluateReviewNudge(
              status,
              autoReviewSettingsRef.current,
              dismissedKey,
            );
            if (evalResult.shouldAutoDraft && evalResult.statusKey) {
              const attemptKey = `${currentSelected}::${evalResult.statusKey}`;
              if (!autoDraftAttemptedRef.current.has(attemptKey)) {
                autoDraftAttemptedRef.current.add(attemptKey);
                await handleQuickDraftRef.current();
              }
            }
          })();
        }
      }
    });

    const unsubItem = host.onItem((item) => {
      if (isGuestAttachItem(item)) {
        const data = item.data;
        if (data && typeof data === 'object' && !Array.isArray(data) && typeof data.reviewId === 'string') {
          const itemDir =
            typeof data.projectDir === 'string' && data.projectDir
              ? data.projectDir
              : selectedDirRef.current ?? hostDirRef.current;
          if (itemDir) {
            selectedDirRef.current = itemDir;
            setSelectedProjectDir(itemDir);
            persistSelectedReview(itemDir, data.reviewId);
            setPanelView('review');
            setCompactTab('canvas');
            void loadWorkspaceReviews(itemDir, data.reviewId);
          }
        }
        return;
      }

      if (
        item &&
        'kind' in item &&
        item.kind === 'session' &&
        item.action === 'review-branch-whiteboard'
      ) {
        const promptDir = item.directory ?? selectedDirRef.current ?? hostDirRef.current;
        void host.compose({
          text: buildWhiteboardReviewPrompt(promptDir, item.sessionTitle, getLocale()),
          mode: 'replace',
        });
        void host.toast({
          kind: 'info',
          message: t('toast.promptDrafted'),
        });
      }
    });

    const unsubLate =
      typeof host.onLateGenerateResult === 'function'
        ? host.onLateGenerateResult((late) => {
            void (async () => {
              const stored = await host.storage.get('pendingSmallModelJob').catch(() => null);
              const job =
                stored && typeof stored === 'object' && !Array.isArray(stored)
                  ? (stored as Record<string, unknown>)
                  : null;
              if (!job || job.prompt !== late.request.prompt) return;
              await host.storage.delete('pendingSmallModelJob').catch(() => {});

              if (!late.ok) {
                await host.toast({
                  kind: 'error',
                  message: t('toast.smallModelFailed', { error: String(late.error) }),
                });
                return;
              }

              const targetDir = typeof job.projectDir === 'string' ? job.projectDir : null;
              if (!targetDir) return;

              try {
                if (job.kind === 'draft') {
                  const baseRef = typeof job.baseRef === 'string' ? job.baseRef : 'main';
                  const headRef = typeof job.headRef === 'string' ? job.headRef : 'HEAD';
                  const headSha = typeof job.headSha === 'string' ? job.headSha : undefined;
                  const validFilePaths = Array.isArray(job.validFilePaths)
                    ? job.validFilePaths.filter((p): p is string => typeof p === 'string')
                    : [];
                  const parsed = parseSmallModelReviewResponse(late.result.text, validFilePaths);
                  const created = await postServiceJson<{ review: WhiteboardReview }>(
                    host,
                    '/reviews',
                    {
                      baseRef,
                      headRef,
                      ...(headSha ? { headSha } : {}),
                      summary: parsed.summary,
                      diagrams: parsed.diagrams,
                      hunkOverrides: parsed.hunkOverrides,
                      callouts: parsed.callouts,
                    },
                    { dir: targetDir },
                  );
                  selectedDirRef.current = targetDir;
                  setSelectedProjectDir(targetDir);
                  persistSelectedReview(targetDir, created.review.id);
                  setPanelView('review');
                  await Promise.all([
                    loadProjectsIndex(),
                    loadWorkspaceReviews(targetDir, created.review.id),
                  ]);
                  await host.toast({
                    kind: 'success',
                    message: t('toast.quickDraftSaved'),
                  });
                } else if (
                  job.kind === 'hunk' &&
                  typeof job.reviewId === 'string' &&
                  typeof job.filePath === 'string'
                ) {
                  const overrides = parseSmallModelHunkResponse(late.result.text, job.filePath);
                  await postServiceJson<{ review: WhiteboardReview }>(
                    host,
                    `/reviews/${encodeURIComponent(job.reviewId)}/overrides`,
                    { overrides },
                    { dir: targetDir },
                  );
                  await loadReviewDetail(targetDir, job.reviewId, false);
                  await host.toast({
                    kind: 'success',
                    message: t('toast.hunkSummarySaved', { filePath: job.filePath }),
                  });
                }
              } catch (err) {
                await host.toast({
                  kind: 'error',
                  message: describeGenerateError(err),
                });
              }
            })();
          })
        : () => {};

    return () => {
      unsubReady();
      unsubLocale();
      unsubDir();
      unsubSession();
      unsubEvent();
      unsubItem();
      unsubLate();
    };
  }, [host, loadChangeStatus, loadProjectsIndex, loadReviewDetail, loadWorkspaceReviews, persistSelectedReview]);

  // Global keyboard shortcuts: "/" focuses diff filter, "Escape" clears search + canvas file highlight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        setDiffSearchQuery('');
        setHighlightedFilePath(null);
        if (isEditing && target === searchInputRef.current) {
          target?.blur();
        }
        return;
      }

      if (e.key === '/' && !isEditing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (!review || isExplainReview(review)) return;
        e.preventDefault();
        setDrawerOpen(true);
        setDrawerTab('diff');
        setCompactTab('diff');
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [review]);

  const availableProjects = useMemo<WhiteboardProjectSummary[]>(() => {
    const list = [...projects];
    const normHost = normalizeDirPath(hostDirectory);
    if (normHost && !list.some((p) => normalizeDirPath(p.projectDir) === normHost)) {
      list.unshift({
        projectDir: hostDirectory!,
        name: basenameOf(hostDirectory),
        reviewCount: 0,
        latestUpdatedAt: '',
      });
    }
    return list;
  }, [projects, hostDirectory]);

  const inspectAnchor = useCallback(
    async (anchor: CodeAnchor, label: string) => {
      setSelectedLabel(label);
      setSelectedAnchor(anchor);
      setDrawerOpen(true);

      const targetDir = selectedDirRef.current ?? hostDirRef.current;
      if (!targetDir) return;

      setSnippetLoading(true);
      setSnippetError(null);

      const start = Math.max(1, anchor.startLine - 5);
      const end = (anchor.endLine ?? anchor.startLine) + 5;

      try {
        const resp = await fetchServiceJson<FileSnippetResponse>(host, '/file', {
          dir: targetDir,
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
    [host],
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

  const handleSelectProjectChange = async (nextDir: string, preferredId?: string | null) => {
    selectedDirRef.current = nextDir;
    setSelectedProjectDir(nextDir);
    setActiveReviewId(null);
    setSelectedAnchor(null);
    setSelectedTargetId(null);
    setSnippet(null);
    setActiveDiagramId(null);
    setFreshness(null);
    setHighlightedFilePath(null);
    setDiffSearchQuery('');
    await loadWorkspaceReviews(nextDir, preferredId);
  };

  const handleSelectReviewChange = async (nextReviewId: string, openCanvas = false) => {
    const targetDir = selectedDirRef.current ?? hostDirRef.current;
    setActiveReviewId(nextReviewId);
    setSelectedAnchor(null);
    setSelectedTargetId(null);
    setSnippet(null);
    setActiveDiagramId(null);
    setHighlightedFilePath(null);
    setDiffSearchQuery('');
    if (openCanvas) {
      setPanelView('review');
      setCompactTab('canvas');
    }
    if (targetDir) {
      persistSelectedReview(targetDir, nextReviewId);
      await loadReviewDetail(targetDir, nextReviewId, true);
    }
  };

  const handleOpenReviewFromTags = async (item: WhiteboardReviewSummary) => {
    const targetDir = item.projectDir;
    const currentDir = selectedDirRef.current ?? hostDirRef.current;
    if (isPanelSurface) {
      await handleSelectReviewChange(item.id, true);
    } else if (normalizeDirPath(targetDir) !== normalizeDirPath(currentDir)) {
      await handleSelectProjectChange(targetDir, item.id);
    } else {
      await handleSelectReviewChange(item.id, true);
    }
    setPanelView('review');
    setCompactTab('canvas');
  };

  const showSavedMark = (reviewId: string) => {
    const stamp = Date.now();
    setSavedMarks((prev) => ({ ...prev, [reviewId]: stamp }));
    setTimeout(() => {
      setSavedMarks((prev) => {
        if (prev[reviewId] !== stamp) return prev;
        const next = { ...prev };
        delete next[reviewId];
        return next;
      });
    }, 2000);
  };

  const refreshAfterTagEdit = (reviewId: string) => {
    showSavedMark(reviewId);
    if (activeDirectory) {
      void loadWorkspaceReviews(activeDirectory, activeReviewIdRef.current, true);
    }
    if (!isPanelSurface) {
      void loadAllReviews();
    }
  };

  const tagEditDir = (item: WhiteboardReviewSummary) =>
    isPanelSurface ? activeDirectory : item.projectDir;

  const handleAddTag = async (item: WhiteboardReviewSummary, raw: string) => {
    const targetDir = tagEditDir(item);
    if (!targetDir) return;
    const normalized = normalizeTag(raw);
    if (!normalized) {
      setTagEditError(t('tags.invalidFormat'));
      return;
    }
    const currentTags = Array.isArray(item.tags) ? item.tags : [];
    if (currentTags.includes(normalized)) {
      setTagEditError(t('tags.duplicate'));
      return;
    }
    if (currentTags.length >= MAX_TAGS_PER_REVIEW) {
      setTagEditError(t('tags.limit', { max: MAX_TAGS_PER_REVIEW }));
      return;
    }
    if (tagBusyRef.current) return;
    tagBusyRef.current = true;
    setTagBusy(true);
    setTagEditError(null);
    try {
      await postServiceJson<{ review: WhiteboardReview }>(
        host,
        `/reviews/${encodeURIComponent(item.id)}/tags`,
        { add: [normalized] },
        { dir: targetDir },
      );
      setTagEditorFor(null);
      setTagDraft('');
      refreshAfterTagEdit(item.id);
    } catch (err) {
      const described = describeServiceError(err);
      if (described.code === 'INVALID_TAGS') {
        setTagEditError(t('tags.limit', { max: MAX_TAGS_PER_REVIEW }));
      } else {
        await host
          .toast({ kind: 'error', message: t('tags.saveFailed', { error: described.message }) })
          .catch(() => {});
      }
    } finally {
      tagBusyRef.current = false;
      setTagBusy(false);
    }
  };

  const handleRemoveTag = async (item: WhiteboardReviewSummary, tag: string) => {
    const targetDir = tagEditDir(item);
    if (!targetDir) return;
    if (tagBusyRef.current) return;
    tagBusyRef.current = true;
    setTagBusy(true);
    setTagEditError(null);
    try {
      await postServiceJson<{ review: WhiteboardReview }>(
        host,
        `/reviews/${encodeURIComponent(item.id)}/tags`,
        { remove: [tag] },
        { dir: targetDir },
      );
      if (tagFilter === tag) {
        setTagFilter(null);
      }
      refreshAfterTagEdit(item.id);
    } catch (err) {
      const described = describeServiceError(err);
      await host
        .toast({ kind: 'error', message: t('tags.saveFailed', { error: described.message }) })
        .catch(() => {});
    } finally {
      tagBusyRef.current = false;
      setTagBusy(false);
    }
  };

  const sendChallengeToAgent = useCallback(
    async (kind: 'node' | 'decision', targetId: string, title: string, prompt: string, anchor?: CodeAnchor) => {
      if (!review) return;

      const data: Record<string, JsonValue> = {
        reviewId: review.id,
        projectDir: review.projectDir,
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
        // Strict attach validators shouldn't block compose
      }

      await host.compose({ text: prompt, mode: 'replace' });
      await host.toast({
        kind: 'info',
        message: t('toast.contextSent'),
      });
    },
    [host, review],
  );

  const handleChallengeNode = useCallback(
    (node: DiagramNode) => {
      if (!review) return;
      const prompt = buildNodeChallengePrompt(review, node, getLocale());
      void sendChallengeToAgent('node', node.id, t('toast.verifyNode', { label: node.label }), prompt, node.anchor);
    },
    [review, sendChallengeToAgent],
  );

  const handleChallengeDecision = useCallback(
    (decision: DecisionEntry) => {
      if (!review) return;
      const prompt = buildDecisionChallengePrompt(review, decision, getLocale());
      void sendChallengeToAgent(
        'decision',
        decision.id,
        t('toast.decisionTitle', { title: decision.title }),
        prompt,
        decision.anchors[0],
      );
    },
    [review, sendChallengeToAgent],
  );

  const handleAskCreateReview = async () => {
    await host.compose({
      text: buildWhiteboardReviewPrompt(activeDirectory, undefined, getLocale()),
      mode: 'replace',
    });
    await host.toast({
      kind: 'info',
      message: t('toast.promptInserted'),
    });
  };

  const handleQuickDraft = useCallback(async () => {
    if (!activeDirectory || quickDraftBusy) return;
    setQuickDraftBusy(true);
    try {
      const preview = await fetchServiceJson<{
        baseRef: string;
        headRef: string;
        headSha?: string;
        files: ClassifiedFileDiff[];
      }>(host, '/diff-preview', { dir: activeDirectory });

      if (!preview.files || preview.files.length === 0) {
        await host.toast({
          kind: 'info',
          message: t('toast.noChangedFiles', { base: preview.baseRef, head: preview.headRef }),
        });
        return;
      }

      const built = buildSmallModelReviewPrompt(preview.baseRef, preview.headRef, preview.files);
      const validFilePaths = preview.files.map((f) => f.filePath);

      await host.storage
        .set('pendingSmallModelJob', {
          kind: 'draft',
          projectDir: activeDirectory,
          baseRef: preview.baseRef,
          headRef: preview.headRef,
          ...(preview.headSha ? { headSha: preview.headSha } : {}),
          validFilePaths,
          prompt: built.prompt,
        })
        .catch(() => {});

      const generated = await host.generate({
        system: SMALL_MODEL_REVIEW_SYSTEM,
        prompt: built.prompt,
        maxOutputTokens: SMALL_MODEL_MAX_TOKENS_REVIEW,
      });

      await host.storage.delete('pendingSmallModelJob').catch(() => {});

      const parsed = parseSmallModelReviewResponse(generated.text, validFilePaths);
      const created = await postServiceJson<{ review: WhiteboardReview }>(
        host,
        '/reviews',
        {
          baseRef: preview.baseRef,
          headRef: preview.headRef,
          ...(preview.headSha ? { headSha: preview.headSha } : {}),
          ...(hostSessionIdRef.current ? { sessionId: hostSessionIdRef.current } : {}),
          summary: parsed.summary,
          diagrams: parsed.diagrams,
          hunkOverrides: parsed.hunkOverrides,
          callouts: parsed.callouts,
        },
        { dir: activeDirectory },
      );

      persistSelectedReview(activeDirectory, created.review.id);
      setPanelView('review');
      await Promise.all([
        loadProjectsIndex(),
        loadWorkspaceReviews(activeDirectory, created.review.id),
        ...(!isPanelSurface && listViewMode === 'tags' ? [loadAllReviews()] : []),
      ]);
      await host.toast({
        kind: 'success',
        message: built.truncated
          ? t('toast.quickDraftCreatedTruncated', {
              included: built.includedFiles,
              total: built.totalFiles,
            })
          : t('toast.quickDraftCreated', { base: preview.baseRef, head: preview.headRef }),
      });
    } catch (err) {
      await host.storage.delete('pendingSmallModelJob').catch(() => {});
      await host.toast({
        kind: 'error',
        message: describeGenerateError(err),
      });
    } finally {
      setQuickDraftBusy(false);
    }
  }, [
    activeDirectory,
    host,
    isPanelSurface,
    listViewMode,
    loadAllReviews,
    loadProjectsIndex,
    loadWorkspaceReviews,
    persistSelectedReview,
    quickDraftBusy,
  ]);

  handleQuickDraftRef.current = handleQuickDraft;

  const syncLiveInstructions = useCallback(
    async (targetDir: string | null, mode: DecisionTrackingMode, showToast: boolean) => {
      if (!targetDir) return;
      try {
        const resp = await postServiceJson<{
          applied: boolean;
          decisionTracking: DecisionTrackingMode;
          warning?: string;
          warningCode?: string;
        }>(host, '/instructions', { decisionTracking: mode }, { dir: targetDir });

        if (!showToast) return;
        if (resp.applied) {
          await host.toast({
            kind: 'success',
            message:
              mode === 'live-loop'
                ? t('toast.liveLoopEnabled', { project: basenameOf(targetDir) })
                : t('toast.liveLoopCleared', { project: basenameOf(targetDir) }),
          });
        } else if (resp.warning) {
          await host.toast({
            kind: 'error',
            message:
              resp.warningCode === 'HOST_REJECTED_INSTRUCTIONS'
                ? t('toast.instructionsRejected')
                : t('toast.instructionsWarning', { warning: resp.warning }),
          });
        }
      } catch (err) {
        if (showToast) {
          await host.toast({
            kind: 'error',
            message: describeServiceError(err).message,
          });
        }
      }
    },
    [host],
  );

  const updateAutoReviewSettings = useCallback(
    (patch: Partial<AutoReviewSettings>) => {
      const next = parseAutoReviewSettings({
        ...autoReviewSettingsRef.current,
        ...patch,
      });
      autoReviewSettingsRef.current = next;
      setAutoReviewSettings(next);
      void host.storage
        .set('autoReviewSettings', next as unknown as JsonValue)
        .catch(() => {});
    },
    [host],
  );

  const handleLocalePreferenceChange = useCallback(
    (next: LocalePreference) => {
      localePreferenceRef.current = next;
      setLocalePreference(next);
      void host.storage.set('uiLocale', next).catch(() => {});
      setLocale(resolveLocaleWithHost(next, hostLocaleRef.current, browserLocaleTags()));
    },
    [host],
  );

  useEffect(() => {
    if (activeDirectory && autoReviewSettings.decisionTracking === 'live-loop') {
      void syncLiveInstructions(activeDirectory, 'live-loop', false);
    }
  }, [activeDirectory, autoReviewSettings.decisionTracking, syncLiveInstructions]);

  const normalizedActiveDir = normalizeDirPath(activeDirectory);
  const dismissedKey = normalizedActiveDir ? dismissedNudgeByProject[normalizedActiveDir] ?? null : null;
  const nudgeEval = useMemo(
    () => evaluateReviewNudge(changeStatus, autoReviewSettings, dismissedKey),
    [changeStatus, autoReviewSettings, dismissedKey],
  );

  useEffect(() => {
    if (typeof host.setBadge !== 'function') return;
    void host.setBadge(nudgeEval.badgeCount).catch(() => {});
  }, [host, nudgeEval.badgeCount]);

  const handleDismissNudge = useCallback(() => {
    const dirKey = normalizeDirPath(activeDirectory);
    if (!dirKey || !nudgeEval.statusKey) return;
    setDismissedNudgeByProject((prev) => {
      const next = { ...prev, [dirKey]: nudgeEval.statusKey! };
      dismissedNudgeRef.current = next;
      void host.storage
        .set('dismissedNudgeByProject', next as unknown as JsonValue)
        .catch(() => {});
      return next;
    });
  }, [activeDirectory, host, nudgeEval.statusKey]);

  const handleSummarizeFile = useCallback(
    async (file: ClassifiedFileDiff) => {
      if (!activeDirectory || !review || summarizingFile) return;
      setSummarizingFile(file.filePath);
      try {
        const prompt = buildSmallModelHunkPrompt(file);
        await host.storage
          .set('pendingSmallModelJob', {
            kind: 'hunk',
            projectDir: activeDirectory,
            reviewId: review.id,
            filePath: file.filePath,
            prompt,
          })
          .catch(() => {});

        const generated = await host.generate({
          system: SMALL_MODEL_HUNK_SYSTEM,
          prompt,
          maxOutputTokens: SMALL_MODEL_MAX_TOKENS_HUNK,
        });

        await host.storage.delete('pendingSmallModelJob').catch(() => {});

        const overrides = parseSmallModelHunkResponse(generated.text, file.filePath);
        await postServiceJson<{ review: WhiteboardReview }>(
          host,
          `/reviews/${encodeURIComponent(review.id)}/overrides`,
          { overrides },
          { dir: activeDirectory },
        );
        await loadReviewDetail(activeDirectory, review.id, false);
        await host.toast({
          kind: 'success',
          message: t('toast.summarizeAdded', { count: overrides.length, filePath: file.filePath }),
        });
      } catch (err) {
        await host.storage.delete('pendingSmallModelJob').catch(() => {});
        await host.toast({
          kind: 'error',
          message: describeGenerateError(err),
        });
      } finally {
        setSummarizingFile(null);
      }
    },
    [activeDirectory, host, loadReviewDetail, review, summarizingFile],
  );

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
      text: buildRefreshReviewPrompt(review, freshness.commitsBehind, getLocale()),
      mode: 'replace',
    });
    await host.toast({
      kind: 'info',
      message: t('toast.refreshPromptInserted'),
    });
  }, [host, review, freshness]);

  const handleAskAboutUnexplainedFile = useCallback(
    (filePath: string) => {
      if (!review) return;
      void sendChallengeToAgent(
        'node',
        `file:${filePath}`,
        t('toast.unexplainedFileTitle', { filePath }),
        buildUnexplainedFilePrompt(review, filePath, getLocale()),
        { filePath, startLine: 1 },
      );
    },
    [review, sendChallengeToAgent],
  );

  const handleAskExplainFlow = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await host.compose({
      text: buildExplainFlowPrompt(flowTopic, activeDirectory, getLocale()),
      mode: 'replace',
    });
    setSubBarMode('status');
    await host.toast({
      kind: 'info',
      message: t('toast.explainFlowPromptInserted'),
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
  const callouts = review?.callouts ?? [];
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

  const stackedSummaries = useMemo(() => orderStackedReviews(summaries), [summaries]);

  const tagViewSummaries = selectTagViewSummaries(surface, summaries, allSummaries);

  const tagKindOptions = useMemo(() => listKindOptions(tagViewSummaries), [tagViewSummaries]);
  const autoKind = useMemo(() => resolveAutoKind(tagViewSummaries), [tagViewSummaries]);
  const resolvedKind = groupKind === 'auto' ? autoKind : groupKind;
  const currentTag = resolvedKind ? findCurrentTag(defaultTags, resolvedKind) : null;

  useEffect(() => {
    // A stale "only current" value must never silently apply after the kind or directory changes.
    setOnlyCurrentTag(null);
  }, [resolvedKind, activeDirectory]);

  const filteredTagSummaries = useMemo(() => {
    if (!resolvedKind) return [];
    let list: readonly WhiteboardReviewSummary[] = tagViewSummaries;
    if (tagFilter) {
      list = filterSummariesByTag(list, tagFilter);
    }
    return list.filter(
      (item) =>
        matchesTitle(item, tagsQuery) &&
        matchesTagFilters(item, { onlyCurrentTag, currentTag }),
    );
  }, [tagViewSummaries, resolvedKind, tagFilter, onlyCurrentTag, currentTag, tagsQuery]);

  const tagGroups = useMemo(() => {
    if (resolvedKind) return groupByKind(filteredTagSummaries, resolvedKind, { currentTag });
    // No tags anywhere yet: keep reviews reachable as one unassigned group so tags can be added inline.
    let list: readonly WhiteboardReviewSummary[] = tagViewSummaries;
    if (tagFilter) list = filterSummariesByTag(list, tagFilter);
    const ungrouped = list.filter((item) => matchesTitle(item, tagsQuery));
    if (ungrouped.length === 0) return [];
    return [{ tag: null, kind: '', reviews: ungrouped, projectCount: 0 }];
  }, [filteredTagSummaries, resolvedKind, currentTag, tagViewSummaries, tagFilter, tagsQuery]);

  const clearAllTagFilters = () => {
    setTagFilter(null);
    setOnlyCurrentTag(null);
    setTagsQuery('');
    setTagEditorFor(null);
    setTagEditError(null);
  };

  const toggleGroupCollapsed = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleTagFilter = (tag: string) => {
    setTagFilter((prev) => (prev === tag ? null : tag));
  };

  const handleCopyMarkdown = useCallback(async () => {
    if (!review) return;
    const md = exportReviewToMarkdown(review, explainMode ? undefined : files, getLocale());
    let copied = false;
    try {
      await host.writeClipboard(md);
      copied = true;
    } catch {
      // Fallback to browser Clipboard API / textarea when running standalone or under older hosts
    }
    if (!copied && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(md);
        copied = true;
      } catch {
        // Fallback below
      }
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = md;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    await host
      .toast({
        kind: copied ? 'info' : 'error',
        message: copied ? t('toast.copiedMarkdown') : t('toast.copyMarkdownFailed'),
      })
      .catch(() => {});
  }, [host, review, files, explainMode]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as globalThis.Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);

  const handleSaveExport = useCallback(
    async (format: 'html' | 'markdown') => {
      if (!review || exportBusy) return;
      const targetDir = review.projectDir || activeDirectory;
      if (!targetDir) return;

      setExportBusy(true);
      try {
        let layouts: Record<string, ExportedDiagramLayout> | undefined;
        if (format === 'html') {
          const computed: Record<string, ExportedDiagramLayout> = {};
          for (const diag of review.diagrams) {
            if (diag.type === 'sequence') continue;
            try {
              const laid = await layoutDiagram(diag, layoutDensity);
              let maxW = 520;
              let maxH = 240;
              const nodes = laid.nodes.map((n) => {
                const w = typeof n.width === 'number' ? n.width : n.data.width;
                const h = typeof n.height === 'number' ? n.height : n.data.estimatedHeight;
                maxW = Math.max(maxW, n.position.x + w + 28);
                maxH = Math.max(maxH, n.position.y + h + 28);
                return { id: n.id, x: n.position.x, y: n.position.y, width: w, height: h };
              });
              const edges = laid.edges.map((e) => ({
                id: e.id,
                points: e.data?.elkPoints ?? [],
                ...(e.data?.elkLabel ? { labelBox: e.data.elkLabel } : {}),
              }));
              computed[diag.id] = {
                nodes,
                edges,
                width: Math.ceil(maxW),
                height: Math.ceil(maxH),
              };
            } catch {
              // Fallback layout in exportReviewToHtml handles any ELK error cleanly
            }
          }
          if (Object.keys(computed).length > 0) {
            layouts = computed;
          }
        }

        const res = await postServiceJson<{
          reviewId: string;
          format: 'html' | 'markdown';
          filename: string;
          outputPath: string;
          bytes: number;
        }>(
          host,
          `/reviews/${encodeURIComponent(review.id)}/export`,
          { format, ...(layouts ? { layouts } : {}), locale: getLocale() },
          { dir: targetDir },
        );

        const sizeKb = Math.max(1, Math.round(res.bytes / 1024));
        const rawMsg = t('toast.exportSaved', {
          filename: res.filename,
          sizeKb,
          outputPath: res.outputPath,
        });
        const message =
          rawMsg.length > 480
            ? t('toast.exportSavedTruncated', {
                filename: res.filename,
                sizeKb,
                tail: res.outputPath.slice(-400),
              })
            : rawMsg;

        await host
          .toast({
            kind: 'success',
            message,
            copy: { text: res.outputPath },
            persistent: true,
            dismiss: true,
          })
          .catch(() => host.toast({ kind: 'success', message }).catch(() => {}));
      } catch (err) {
        await host
          .toast({
            kind: 'error',
            message: describeServiceError(err).message,
          })
          .catch(() => {});
      } finally {
        setExportBusy(false);
      }
    },
    [review, exportBusy, activeDirectory, layoutDensity, host],
  );

  const renderCanvas = () => {
    if (!activeDiagram) {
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
          {t('canvas.noDiagrams')}
        </div>
      );
    }

    if (activeDiagram.type === 'sequence' && sequenceView === 'swimlane') {
      return (
        <SequenceCanvas
          diagram={activeDiagram}
          selectedId={selectedTargetId}
          highlightedFilePath={highlightedFilePath}
          onSelectTarget={(target) => void handleSelectTarget(target)}
          onChallengeNode={handleChallengeNode}
        />
      );
    }

    return (
      <DiagramCanvas
        diagram={activeDiagram}
        density={layoutDensity}
        selectedId={selectedTargetId}
        highlightedFilePath={highlightedFilePath}
        onSelectTarget={(target) => void handleSelectTarget(target)}
        onChallengeNode={handleChallengeNode}
      />
    );
  };

  const renderDrawerBody = (activeTab: DrawerTab) => (
    <>
      {callouts.length > 0 && (
        <CalloutsBanner
          callouts={callouts}
          onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
        />
      )}

      {selectedAnchor && (
        <CodeSnippetCard
          anchor={selectedAnchor}
          label={selectedLabel}
          snippet={snippet}
          loading={snippetLoading}
          error={snippetError}
          showJumpToDiff={!explainMode && activeTab !== 'diff'}
          onJumpToDiff={() => {
            setDrawerTab('diff');
            setCompactTab('diff');
          }}
          onClose={() => {
            setSelectedAnchor(null);
            setSelectedTargetId(null);
            setSnippet(null);
          }}
        />
      )}

      {activeTab === 'flow' ? (
        <FlowWalkthrough
          reviewSummary={review?.summary ?? ''}
          diagram={activeDiagram}
          onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
        />
      ) : activeTab === 'diff' ? (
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
          searchQuery={diffSearchQuery}
          onSearchQueryChange={setDiffSearchQuery}
          searchInputRef={searchInputRef}
          highlightedFilePath={highlightedFilePath}
          onHighlightFile={setHighlightedFilePath}
          onSummarizeFile={explainMode ? undefined : (file) => void handleSummarizeFile(file)}
          summarizingFile={summarizingFile}
        />
      ) : (
        <DecisionLog
          decisions={decisions}
          onInspectAnchor={(anchor, label) => void inspectAnchor(anchor, label)}
          onChallengeDecision={handleChallengeDecision}
        />
      )}
    </>
  );

  const renderWorkspaceBar = (compactCard: boolean) => {
    if (!activeDirectory) return null;

    const barStyle: React.CSSProperties = compactCard
      ? {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 10px',
          borderRadius: 'var(--oc-radius, 6px)',
          border: '1px solid var(--oc-border, #2b303a)',
          background: 'var(--oc-elevated, #1a1d24)',
          fontSize: '11.5px',
        }
      : {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '6px 12px',
          borderTop: '1px solid var(--oc-border, #2b303a)',
          background: 'var(--oc-bg, #111317)',
          fontSize: '11.5px',
        };

    if (subBarMode === 'settings') {
      const modes: Array<{ id: AutoReviewMode; label: string }> = [
        { id: 'off', label: t('settings.modeOff') },
        { id: 'nudge', label: t('settings.modeNudge') },
        { id: 'auto-draft', label: t('settings.modeAutoDraft') },
      ];
      const decisionModes: Array<{ id: DecisionTrackingMode; label: string }> = [
        { id: 'on-demand', label: t('settings.onDemand') },
        { id: 'live-loop', label: t('settings.liveLoop') },
      ];
      return (
        <div style={barStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--oc-muted, #9aa3b2)', fontWeight: 600 }}>
                {t('settings.postTurn')}
              </span>
              <div
                style={{
                  display: 'inline-flex',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  overflow: 'hidden',
                }}
              >
                {modes.map((m) => {
                  const active = autoReviewSettings.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateAutoReviewSettings({ mode: m.id })}
                      style={{
                        padding: '3px 8px',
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
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: 'var(--oc-muted, #9aa3b2)',
              }}
            >
              <span>{t('settings.minLogicFiles')}</span>
              <select
                value={autoReviewSettings.minLogicFiles}
                onChange={(e) =>
                  updateAutoReviewSettings({ minLogicFiles: Number.parseInt(e.target.value, 10) || 3 })
                }
                style={{
                  padding: '2px 5px',
                  borderRadius: '4px',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-elevated, #1a1d24)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  fontSize: '11px',
                }}
              >
                {[1, 2, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: 'var(--oc-muted, #9aa3b2)',
              }}
            >
              <span>{t('settings.language')}</span>
              <select
                value={localePreference}
                onChange={(e) => handleLocalePreferenceChange(parseLocalePreference(e.target.value))}
                style={{
                  padding: '2px 5px',
                  borderRadius: '4px',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-elevated, #1a1d24)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  fontSize: '11px',
                }}
              >
                <option value="auto">{t('settings.localeAuto')}</option>
                {LOCALES.map((tag) => (
                  <option key={tag} value={tag} dir="auto">
                    {LOCALE_NATIVE_NAMES[tag]}
                  </option>
                ))}
              </select>
            </label>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--oc-muted, #9aa3b2)', fontWeight: 600 }}>
                {t('settings.decisions')}
              </span>
              <div
                style={{
                  display: 'inline-flex',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  overflow: 'hidden',
                }}
                title={t('settings.decisionTrackingTitle')}
              >
                {decisionModes.map((dm) => {
                  const active = autoReviewSettings.decisionTracking === dm.id;
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => {
                        updateAutoReviewSettings({ decisionTracking: dm.id });
                        void syncLiveInstructions(activeDirectory, dm.id, true);
                      }}
                      style={{
                        padding: '3px 8px',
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
                      }}
                    >
                      {dm.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <span style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '11px' }}>
              {t('settings.decisionsHint')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubBarMode('status')}
            style={{
              padding: '3px 9px',
              borderRadius: '4px',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'transparent',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            {t('settings.done')}
          </button>
        </div>
      );
    }

    if (subBarMode === 'explain' && !compactCard) {
      return (
        <form onSubmit={(e) => void handleAskExplainFlow(e)} style={barStyle}>
          <input
            type="text"
            value={flowTopic}
            onChange={(e) => setFlowTopic(e.target.value)}
            placeholder={t('explain.placeholder')}
            autoFocus
            style={{
              flex: 1,
              minWidth: '180px',
              padding: '4px 10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-fg, #e6e8ec)',
              fontSize: '12px',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              type="submit"
              style={{
                padding: '4px 11px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: 'none',
                background: 'var(--oc-primary, #3b82f6)',
                color: 'var(--oc-primary-fg, #ffffff)',
                cursor: 'pointer',
                fontSize: '11.5px',
                fontWeight: 500,
              }}
            >
              {t('explain.draftPrompt')}
            </button>
            <button
              type="button"
              onClick={() => setSubBarMode('status')}
              style={{
                padding: '4px 9px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11.5px',
              }}
            >
              {t('explain.cancel')}
            </button>
          </div>
        </form>
      );
    }

    const isNudging = Boolean(nudgeEval.shouldNudge && changeStatus);
    const activeStyle: React.CSSProperties = isNudging
      ? {
          ...barStyle,
          background: 'rgba(245, 158, 11, 0.11)',
          ...(compactCard ? { border: '1px solid rgba(245, 158, 11, 0.4)' } : {}),
        }
      : barStyle;

    return (
      <div style={activeStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '999px',
              flexShrink: 0,
              background: isNudging
                ? 'var(--oc-warning, #f59e0b)'
                : changeStatus?.hasFreshReview
                  ? 'var(--oc-success, #22c55e)'
                  : 'var(--oc-muted, #64748b)',
            }}
          />
          <span
            style={{
              color: isNudging ? 'var(--oc-fg, #e6e8ec)' : 'var(--oc-muted, #9aa3b2)',
              minWidth: 0,
            }}
          >
            {isNudging && changeStatus ? (
              tRich('status.nudging', {
                count: <strong>{changeStatus.logicFiles}</strong>,
                s: changeStatus.logicFiles === 1 ? '' : 's',
                add: changeStatus.totalAdditions,
                del: changeStatus.totalDeletions,
                base: <code style={{ fontFamily: 'var(--oc-mono, monospace)' }}>{changeStatus.baseRef}</code>,
              })
            ) : changeStatus?.hasFreshReview ? (
              tRich('status.fresh', {
                head: <code style={{ fontFamily: 'var(--oc-mono, monospace)' }}>{changeStatus.headRef}</code>,
              })
            ) : changeStatus && changeStatus.totalFiles > 0 ? (
              tRich('status.changedVsBase', {
                logic: changeStatus.logicFiles,
                total: changeStatus.totalFiles,
                s: changeStatus.totalFiles === 1 ? '' : 's',
                base: <code style={{ fontFamily: 'var(--oc-mono, monospace)' }}>{changeStatus.baseRef}</code>,
              })
            ) : (
              t('status.ready')
            )}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
          {!compactCard && (
            <button
              type="button"
              onClick={() => setSubBarMode('explain')}
              style={{
                padding: '3px 9px',
                borderRadius: '4px',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              {t('explain.explainFlow')}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleQuickDraft()}
            disabled={quickDraftBusy}
            style={{
              padding: '3px 9px',
              borderRadius: '4px',
              border: isNudging
                ? '1px solid rgba(245, 158, 11, 0.7)'
                : '1px solid var(--oc-primary, #3b82f6)',
              background: isNudging
                ? 'rgba(245, 158, 11, 0.18)'
                : 'var(--oc-selection, rgba(59,130,246,0.14))',
              color: isNudging
                ? 'var(--oc-warning-text, #fbbf24)'
                : 'var(--oc-primary-text, #60a5fa)',
              cursor: quickDraftBusy ? 'wait' : 'pointer',
              fontSize: '11px',
              fontWeight: 600,
            }}
            title={t('explain.quickDraftTitle')}
          >
            {quickDraftBusy ? t('explain.drafting') : t('explain.quickDraft')}
          </button>
          <button
            type="button"
            onClick={() => void handleAskCreateReview()}
            style={{
              padding: '3px 9px',
              borderRadius: '4px',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            {t('explain.reviewInChat')}
          </button>
          {isNudging && (
            <button
              type="button"
              onClick={handleDismissNudge}
              style={{
                padding: '3px 7px',
                borderRadius: '4px',
                border: '1px solid transparent',
                background: 'transparent',
                color: 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
              title={t('explain.muteTitle')}
            >
              {t('explain.mute')}
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderEditableTagChip = (item: WhiteboardReviewSummary, tag: string) => {
    const active = tagFilter === tag;
    return (
      <span
        key={tag}
        title={tag}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          maxWidth: '100%',
          padding: '1.5px 6px',
          borderRadius: '999px',
          border: active
            ? '1px solid var(--oc-primary, #3b82f6)'
            : '1px solid var(--oc-border, #2b303a)',
          background: active
            ? 'var(--oc-selection, rgba(59,130,246,0.22))'
            : 'var(--oc-muted-surface, #242933)',
          color: 'var(--oc-primary-text, #60a5fa)',
          fontSize: '11px',
          lineHeight: 1.3,
        }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleTagFilter(tag);
          }}
          title={tag}
          style={{
            padding: 0,
            border: 'none',
            background: 'transparent',
            color: 'inherit',
            cursor: 'pointer',
            font: 'inherit',
            maxWidth: '180px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {tagValue(tag)}
        </button>
        <button
          type="button"
          disabled={tagBusy}
          onClick={(e) => {
            e.stopPropagation();
            void handleRemoveTag(item, tag);
          }}
          title={t('tags.removeTitle', { tag })}
          aria-label={t('tags.removeTitle', { tag })}
          style={{
            padding: 0,
            border: 'none',
            background: 'transparent',
            color: 'inherit',
            cursor: tagBusy ? 'wait' : 'pointer',
            fontSize: '12px',
            lineHeight: 1,
          }}
        >
          ×
        </button>
      </span>
    );
  };

  const renderTagGroupCard = (item: WhiteboardReviewSummary) => {
    const cardTags = Array.isArray(item.tags) ? item.tags : [];
    const isExplain = isExplainReview(item);
    const isEditing = tagEditorFor === item.id;
    const saved = savedMarks[item.id] !== undefined;
    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => void handleOpenReviewFromTags(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            void handleOpenReviewFromTags(item);
          }
        }}
        style={{
          textAlign: 'left',
          padding: '10px',
          borderRadius: 'var(--oc-radius, 6px)',
          border:
            item.id === activeReviewId
              ? '1px solid var(--oc-primary, #3b82f6)'
              : '1px solid var(--oc-border, #2b303a)',
          background:
            item.id === activeReviewId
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
              fontFamily: isExplain ? 'inherit' : 'var(--oc-mono, monospace)',
              fontWeight: isExplain ? 600 : 400,
              fontSize: '11px',
              color: 'var(--oc-primary-text, #60a5fa)',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {isExplain ? t('list.explainPrefix') : `${item.baseRef} → ${item.headRef}`}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--oc-muted, #8e96a4)',
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            {saved && <span style={{ color: 'var(--oc-success, #22c55e)' }}>{t('tags.saved')}</span>}
            {formatRelativeTime(item.updatedAt)}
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
          {item.summary}
        </div>
        <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: 'var(--oc-muted, #8e96a4)', flexWrap: 'wrap' }}>
          <span>
            {item.diagramCount === 1
              ? t('list.diagrams_one', { count: item.diagramCount })
              : t('list.diagrams_many', { count: item.diagramCount })}
          </span>
          <span>•</span>
          <span>
            {item.decisionCount === 1
              ? t('list.decisions_one', { count: item.decisionCount })
              : t('list.decisions_many', { count: item.decisionCount })}
          </span>
        </div>
        {!isPanelSurface && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <span
              title={item.projectDir}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                maxWidth: '100%',
                padding: '1.5px 7px',
                borderRadius: '999px',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-bg, #111317)',
                fontSize: '10.5px',
                color: 'var(--oc-muted, #9aa3b2)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{t('tags.projectPill')}</span>
              <span
                style={{
                  color: 'var(--oc-fg, #e6e8ec)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {basenameOf(item.projectDir)}
              </span>
            </span>
          </div>
        )}
        <div
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px' }}
          onClick={(e) => e.stopPropagation()}
        >
          {cardTags.length > 0 ? (
            cardTags.map((tag) => renderEditableTagChip(item, tag))
          ) : (
            <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
              {t('tags.noTagsOnReview')}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isEditing) {
                setTagEditorFor(null);
                setTagDraft('');
                setTagEditError(null);
              } else {
                setTagEditorFor(item.id);
                setTagDraft('');
                setTagEditError(null);
              }
            }}
            aria-expanded={isEditing}
            title={t('tags.addButton')}
            aria-label={t('tags.addButton')}
            style={{
              width: '20px',
              height: '20px',
              padding: 0,
              borderRadius: '999px',
              border: '1px dashed var(--oc-border, #2b303a)',
              background: 'transparent',
              color: 'var(--oc-primary-text, #60a5fa)',
              cursor: 'pointer',
              fontSize: '12px',
              lineHeight: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ＋
          </button>
        </div>
        {isEditing && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
          >
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <input
                type="text"
                value={tagDraft}
                autoFocus
                onChange={(e) => {
                  setTagDraft(e.target.value);
                  if (tagEditError) setTagEditError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleAddTag(item, tagDraft);
                  } else if (e.key === 'Escape') {
                    e.stopPropagation();
                    setTagEditorFor(null);
                    setTagDraft('');
                    setTagEditError(null);
                  }
                }}
                placeholder={t('tags.addPlaceholder')}
                aria-label={t('tags.addPlaceholder')}
                spellCheck={false}
                autoComplete="off"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '4px 7px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: tagEditError
                    ? '1px solid var(--oc-error, #d9534f)'
                    : '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-bg, #111317)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  fontSize: '11.5px',
                }}
              />
              <button
                type="button"
                disabled={tagBusy}
                onClick={() => void handleAddTag(item, tagDraft)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: 'none',
                  background: 'var(--oc-primary, #3b82f6)',
                  color: 'var(--oc-primary-fg, #ffffff)',
                  cursor: tagBusy ? 'wait' : 'pointer',
                  fontSize: '11.5px',
                  fontWeight: 500,
                }}
              >
                {t('tags.addButton')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTagEditorFor(null);
                  setTagDraft('');
                  setTagEditError(null);
                }}
                style={{
                  padding: '4px 7px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'transparent',
                  color: 'var(--oc-muted, #9aa3b2)',
                  cursor: 'pointer',
                  fontSize: '11.5px',
                }}
              >
                {t('explain.cancel')}
              </button>
            </div>
            {tagEditError && (
              <div role="alert" style={{ fontSize: '11px', color: 'var(--oc-error-text, #ff8a80)' }}>
                {tagEditError}
              </div>
            )}
            <div style={{ fontSize: '10.5px', color: 'var(--oc-muted, #8e96a4)' }}>
              {t('tags.addHint')}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderTagGroupsList = () => {
    if (!resolvedKind && tagViewSummaries.length === 0) {
      return (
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
          <div style={{ fontWeight: 500 }}>{t('tags.emptyNoTags')}</div>
          <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', lineHeight: 1.4 }}>
            {t('tags.emptyNoTagsHint')}
          </div>
        </div>
      );
    }
    if (tagGroups.length === 0) {
      return (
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
          <div style={{ fontWeight: 500 }}>{t('tags.emptyTitle')}</div>
          <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', lineHeight: 1.4 }}>
            {t('tags.emptySub')}
          </div>
          <button
            type="button"
            onClick={clearAllTagFilters}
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
            {t('tags.clearAll')}
          </button>
        </div>
      );
    }
    return (
      <>
        {tagGroups.map((group) => {
          const key = group.tag ?? '__unassigned__';
          const collapsed = collapsedGroups.has(key);
          const groupTag = group.tag;
          const isCurrent = groupTag !== null && groupTag === currentTag;
          const filterActive = groupTag !== null && tagFilter === groupTag;
          return (
            <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
                <button
                  type="button"
                  onClick={() => toggleGroupCollapsed(key)}
                  aria-expanded={!collapsed}
                  title={collapsed ? t('tags.expandGroup') : t('tags.collapseGroup')}
                  style={{
                    width: '20px',
                    height: '20px',
                    padding: 0,
                    borderRadius: '4px',
                    border: '1px solid var(--oc-border, #2b303a)',
                    background: 'transparent',
                    color: 'var(--oc-muted, #9aa3b2)',
                    cursor: 'pointer',
                    fontSize: '10px',
                    lineHeight: 1,
                    flexShrink: 0,
                  }}
                >
                  {collapsed ? '▸' : '▾'}
                </button>
                {groupTag !== null ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleTagFilter(groupTag)}
                      title={groupTag}
                      style={{
                        maxWidth: '100%',
                        padding: '1.5px 7px',
                        borderRadius: '999px',
                        border: filterActive
                          ? '1px solid var(--oc-primary, #3b82f6)'
                          : '1px solid var(--oc-border, #2b303a)',
                        background: filterActive
                          ? 'var(--oc-selection, rgba(59,130,246,0.22))'
                          : 'var(--oc-muted-surface, #242933)',
                        color: 'var(--oc-primary-text, #60a5fa)',
                        cursor: 'pointer',
                        fontFamily: 'var(--oc-mono, monospace)',
                        fontSize: '11px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {groupTag}
                    </button>
                    <span
                      title={tagValue(groupTag)}
                      style={{
                        fontWeight: 600,
                        fontSize: '12.5px',
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: '1 1 auto',
                      }}
                    >
                      {tagValue(groupTag)}
                    </span>
                    {isCurrent && (
                      <span
                        style={{
                          fontSize: '10.5px',
                          padding: '1px 6px',
                          borderRadius: '999px',
                          background: 'var(--oc-selection, rgba(59,130,246,0.18))',
                          color: 'var(--oc-primary-text, #60a5fa)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {t('tags.currentBadge')}
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--oc-muted, #8e96a4)',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {isPanelSurface
                        ? t('tags.groupStatsCount', { count: group.reviews.length })
                        : t('tags.groupStats', {
                            count: group.reviews.length,
                            projects: group.projectCount,
                          })}
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '1.5px 7px',
                        borderRadius: '999px',
                        border: '1px dashed var(--oc-border, #2b303a)',
                        color: 'var(--oc-muted, #9aa3b2)',
                      }}
                    >
                      {resolvedKind
                        ? t('tags.unassigned', { kind: resolvedKind, count: group.reviews.length })
                        : t('tags.unassignedAll', { count: group.reviews.length })}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                      {resolvedKind
                        ? t('tags.unassignedNote', { kind: resolvedKind })
                        : t('tags.unassignedAllNote')}
                    </span>
                  </>
                )}
              </div>
              {!collapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {group.reviews.map((reviewItem) => renderTagGroupCard(reviewItem))}
                </div>
              )}
            </div>
          );
        })}
      </>
    );
  };

  const renderTagBrowser = () => {
    const selectKinds =
      groupKind !== 'auto' && !tagKindOptions.includes(groupKind)
        ? [...tagKindOptions, groupKind]
        : tagKindOptions;
    return (
      <>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              color: 'var(--oc-muted, #9aa3b2)',
            }}
          >
            <span>{t('tags.groupBy')}</span>
            <select
              value={groupKind}
              onChange={(e) => changeGroupKind(e.target.value)}
              title={t('tags.groupHint')}
              aria-label={t('tags.groupBy')}
              style={{
                padding: '3px 5px',
                borderRadius: '4px',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'var(--oc-elevated, #1a1d24)',
                color: 'var(--oc-fg, #e6e8ec)',
                fontSize: '11px',
              }}
            >
              <option value="auto">{t('tags.groupAuto')}</option>
              {selectKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </label>
          <input
            type="text"
            value={tagsQuery}
            onChange={(e) => setTagsQuery(e.target.value)}
            placeholder={t('tags.searchPlaceholder')}
            aria-label={t('tags.searchPlaceholder')}
            style={{
              flex: '1 1 110px',
              minWidth: '80px',
              padding: '4px 7px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-fg, #e6e8ec)',
              fontSize: '11.5px',
            }}
          />
        </div>
        <div style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)', lineHeight: 1.4 }}>
          {t('tags.groupHint')}
        </div>
        {currentTag && (
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11.5px',
              color: 'var(--oc-fg, #e6e8ec)',
              cursor: 'pointer',
            }}
            title={t('tags.currentTitle')}
          >
            <input
              type="checkbox"
              checked={onlyCurrentTag === currentTag}
              onChange={(e) => setOnlyCurrentTag(e.target.checked ? currentTag : null)}
            />
            <span>{t('tags.currentOnly', { tag: currentTag })}</span>
          </label>
        )}
        {tagFilter && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11.5px' }}>
            <span style={{ color: 'var(--oc-muted, #9aa3b2)' }}>{t('tags.filtering')}</span>
            <span
              title={tagFilter}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                maxWidth: '100%',
                padding: '1.5px 7px',
                borderRadius: '999px',
                border: '1px solid var(--oc-primary, #3b82f6)',
                background: 'var(--oc-selection, rgba(59,130,246,0.18))',
                color: 'var(--oc-primary-text, #60a5fa)',
                fontFamily: 'var(--oc-mono, monospace)',
                fontSize: '11px',
              }}
            >
              <button
                type="button"
                onClick={() => setTagFilter(null)}
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                  font: 'inherit',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {tagFilter}
              </button>
              <button
                type="button"
                onClick={() => setTagFilter(null)}
                title={t('tags.clearFilter')}
                aria-label={t('tags.clearFilter')}
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                  font: 'inherit',
                }}
              >
                ×
              </button>
            </span>
            <button
              type="button"
              onClick={() => setTagFilter(null)}
              style={{
                padding: 0,
                border: 'none',
                background: 'transparent',
                color: 'var(--oc-primary-text, #60a5fa)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              {t('tags.clearFilter')}
            </button>
          </div>
        )}
        {isPanelSurface && !isPanelCompact && diffError && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '8px 10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-error, #d9534f)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-error-text, #ff8a80)',
              fontSize: '12px',
            }}
          >
            <span style={{ minWidth: 0 }}>{t('tags.loadFailed', { error: diffError })}</span>
            <button
              type="button"
              onClick={() =>
                void loadWorkspaceReviews(activeDirectory, activeReviewIdRef.current, true)
              }
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '11.5px',
                flexShrink: 0,
              }}
            >
              {t('common.refresh')}
            </button>
          </div>
        )}
        {!isPanelSurface && allError && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '8px 10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-error, #d9534f)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-error-text, #ff8a80)',
              fontSize: '12px',
            }}
          >
            <span style={{ minWidth: 0 }}>{t('tags.loadFailed', { error: allError })}</span>
            <button
              type="button"
              onClick={() => void loadAllReviews()}
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '11.5px',
                flexShrink: 0,
              }}
            >
              {t('common.refresh')}
            </button>
          </div>
        )}
        {!isPanelSurface && allLoading && allSummaries.length === 0 ? (
          <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', padding: '12px 0' }}>
            {t('tags.loading')}
          </div>
        ) : (!isPanelSurface && !!allError && allSummaries.length === 0) ||
          (isPanelSurface && !!diffError && summaries.length === 0) ? null : (
          renderTagGroupsList()
        )}
      </>
    );
  };

  // Compact rail panel list view: renders review list directly and opens diagram in place on click
  return (
    <div
      ref={rootContainerRef}
      style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}
    >
      {isPanelCompact && panelView === 'list' ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            height: '100%',
            padding: '12px',
            gap: '10px',
            fontSize: '13px',
            overflow: 'hidden',
          }}
        >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: '14px' }}>Whiteboard</div>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--oc-muted, #8e96a4)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={activeDirectory ?? undefined}
            >
              {basenameOf(activeDirectory)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <div
              style={{
                display: 'inline-flex',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                overflow: 'hidden',
              }}
              title={t('tags.viewToggleTitle')}
            >
              {(
                [
                  { id: 'project', label: t('tags.viewByProject') },
                  { id: 'tags', label: t('tags.viewByTags') },
                ] as Array<{ id: 'project' | 'tags'; label: string }>
              ).map((mode) => {
                const active = listViewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => changeListViewMode(mode.id)}
                    style={{
                      padding: '4px 8px',
                      border: 'none',
                      background: active
                        ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                        : 'transparent',
                      color: active
                        ? 'var(--oc-primary-text, #60a5fa)'
                        : 'var(--oc-muted, #9aa3b2)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: active ? 600 : 400,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setSubBarMode((prev) => (prev === 'settings' ? 'status' : 'settings'))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: subBarMode === 'settings'
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: subBarMode === 'settings'
                  ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                  : 'transparent',
                color: subBarMode === 'settings'
                  ? 'var(--oc-primary-text, #60a5fa)'
                  : 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '12px',
              }}
              title={t('settings.title')}
            >
              <span>{t('settings.button')}</span>
              {(autoReviewSettings.mode === 'auto-draft' ||
                autoReviewSettings.decisionTracking === 'live-loop') && (
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '999px',
                    background: 'var(--oc-primary, #3b82f6)',
                  }}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                void loadProjectsIndex();
                void loadWorkspaceReviews(activeDirectory, activeReviewId, true);
              }}
              disabled={!activeDirectory}
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: 'var(--oc-fg, #e6e8ec)',
                cursor: activeDirectory ? 'pointer' : 'not-allowed',
                fontSize: '12px',
              }}
            >
              {t('common.refresh')}
            </button>
          </div>
        </div>

        {renderWorkspaceBar(true)}

        {activeDirectory && (
          <form onSubmit={(e) => void handleAskExplainFlow(e)} style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              value={flowTopic}
              onChange={(e) => setFlowTopic(e.target.value)}
              placeholder={t('list.explainPlaceholder')}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '5px 8px',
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
                padding: '5px 9px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: 'none',
                background: 'var(--oc-primary, #3b82f6)',
                color: 'var(--oc-primary-fg, #ffffff)',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 500,
                flexShrink: 0,
              }}
            >
              {t('list.explainButton')}
            </button>
          </form>
        )}

        {diffError && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-error, #d9534f)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: 'var(--oc-error-text, #ff8a80)',
              fontSize: '12px',
            }}
          >
            {diffError}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {listViewMode === 'tags' ? (
            renderTagBrowser()
          ) : (
            <>
          {!activeDirectory && (
            <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', padding: '12px 0' }}>
              {t('list.openProjectHint')}
            </div>
          )}

          {activeDirectory && !diffError && summaries.length === 0 && (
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
              <div style={{ fontWeight: 500 }}>{t('list.emptyTitle')}</div>
              <div style={{ color: 'var(--oc-muted, #8e96a4)', fontSize: '12px', lineHeight: 1.4 }}>
                {t('list.emptyHint')}
              </div>
              <button
                type="button"
                onClick={() => void handleAskCreateReview()}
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
                {t('list.explainChanges')}
              </button>
            </div>
          )}

          {stackedSummaries.map(({ summary: item, depth }) => {
            const isSelected = item.id === activeReviewId;
            const isExplain = isExplainReview(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleSelectReviewChange(item.id, true)}
                style={{
                  marginInlineStart: depth > 0 ? `${depth * 12}px` : undefined,
                  textAlign: 'start',
                  padding: '10px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: isSelected
                    ? '1px solid var(--oc-primary, #3b82f6)'
                    : '1px solid var(--oc-border, #2b303a)',
                  borderInlineStart:
                    depth > 0 && !isSelected ? '3px solid var(--oc-primary, #3b82f6)' : undefined,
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
                      fontFamily: isExplain ? 'inherit' : 'var(--oc-mono, monospace)',
                      fontWeight: isExplain ? 600 : 400,
                      fontSize: '11px',
                      color: 'var(--oc-primary-text, #60a5fa)',
                    }}
                  >
                    {depth > 0 ? '↳ ' : ''}
                    {isExplain ? t('list.explainPrefix') : `${item.baseRef} → ${item.headRef}`}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                    {formatRelativeTime(item.updatedAt)}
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
                  {item.summary}
                </div>
                <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: 'var(--oc-muted, #8e96a4)' }}>
                  <span>
                    {item.diagramCount === 1
                      ? t('list.diagrams_one', { count: item.diagramCount })
                      : t('list.diagrams_many', { count: item.diagramCount })}
                  </span>
                  <span>•</span>
                  <span>
                    {item.decisionCount === 1
                      ? t('list.decisions_one', { count: item.decisionCount })
                      : t('list.decisions_many', { count: item.decisionCount })}
                  </span>
                </div>
                {Array.isArray(item.tags) && item.tags.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '4px',
                      flexWrap: 'wrap',
                      maxWidth: '100%',
                      overflow: 'hidden',
                    }}
                  >
                    {item.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        title={tag}
                        style={{
                          fontSize: '10px',
                          padding: '1.5px 7px',
                          borderRadius: '999px',
                          background: 'var(--oc-muted-surface, #242933)',
                          color: 'var(--oc-primary-text, #60a5fa)',
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                    {item.tags.length > 4 && (
                      <span
                        title={item.tags.join(', ')}
                        style={{
                          fontSize: '10px',
                          padding: '1.5px 7px',
                          borderRadius: '999px',
                          background: 'var(--oc-muted-surface, #242933)',
                          color: 'var(--oc-muted, #9aa3b2)',
                        }}
                      >
                        {`+${item.tags.length - 4}`}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
            </>
          )}
        </div>
      </div>
      ) : (
        <>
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
            gap: '8px',
            padding: '8px 12px',
            flexWrap: isCompact ? 'wrap' : 'nowrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
            {isPanelCompact && (
              <button
                type="button"
                onClick={() => setPanelView('list')}
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-bg, #111317)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '11.5px',
                  whiteSpace: 'nowrap',
                }}
              >
                {t('review.backToReviews')}
              </button>
            )}
            {!isCompact && (
              <span style={{ fontWeight: 700, fontSize: '14px', whiteSpace: 'nowrap' }}>
                Whiteboard Review
              </span>
            )}
            {surface !== 'panel' && availableProjects.length > 0 && (
              <select
                value={activeDirectory ?? ''}
                onChange={(e) => void handleSelectProjectChange(e.target.value)}
                title={t('review.switchProjectTitle')}
                style={{
                  maxWidth: '190px',
                  minWidth: '100px',
                  padding: '4px 7px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-bg, #111317)',
                  color: 'var(--oc-primary-text, #60a5fa)',
                  fontSize: '11.5px',
                  fontWeight: 600,
                }}
              >
                {availableProjects.map((proj) => (
                  <option key={proj.projectDir} value={proj.projectDir}>
                    {proj.name} ({proj.reviewCount})
                  </option>
                ))}
              </select>
            )}
            {summaries.length > 0 && (
              <select
                value={activeReviewId ?? ''}
                onChange={(e) => void handleSelectReviewChange(e.target.value)}
                style={{
                  flex: 1,
                  maxWidth: '380px',
                  minWidth: '120px',
                  padding: '4px 8px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-bg, #111317)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  fontSize: '12px',
                }}
              >
                {stackedSummaries.map(({ summary: item, depth }) => {
                  const prefix = isExplainReview(item)
                    ? t('list.explainPrefix')
                    : `${item.baseRef} → ${item.headRef}`;
                  const indent = depth > 0 ? `${'  '.repeat(depth)}↳ ` : '';
                  return (
                    <option key={item.id} value={item.id}>
                      {indent}{prefix}: {item.summary.slice(0, 64)}
                    </option>
                  );
                })}
              </select>
            )}
            {!isCompact && review && !explainMode && (
              <span
                style={{
                  fontFamily: 'var(--oc-mono, monospace)',
                  fontSize: '11px',
                  fontWeight: 400,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: 'var(--oc-muted-surface, #242933)',
                  color: 'var(--oc-primary-text, #60a5fa)',
                  whiteSpace: 'nowrap',
                }}
              >
                {`${review.baseRef}...${review.headRef}`}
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
                title={t('review.staleTitle', {
                  recorded: freshness.recordedHeadSha?.slice(0, 7) ?? '',
                  current: freshness.currentHeadSha?.slice(0, 7) ?? '',
                })}
              >
                {freshness.commitsBehind > 0
                  ? t('review.staleRefreshCount', { count: freshness.commitsBehind })
                  : t('review.staleRefresh')}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
            {!(isPanelCompact && panelView === 'list') && (
              <div
                style={{
                  display: 'inline-flex',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
                title={t('tags.viewToggleTitle')}
              >
                {(['project', 'tags'] as const).map((mode) => {
                  const active = listViewMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        changeListViewMode(mode);
                        if (isPanelCompact && panelView === 'review') {
                          setPanelView('list');
                        }
                      }}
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
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {mode === 'project' ? t('tags.viewByProject') : t('tags.viewByTags')}
                    </button>
                  );
                })}
              </div>
            )}
            {!isCompact && review && (
              <div ref={exportMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 9px',
                    borderRadius: 'var(--oc-radius, 6px)',
                    border: exportMenuOpen
                      ? '1px solid var(--oc-primary, #3b82f6)'
                      : '1px solid var(--oc-border, #2b303a)',
                    background: 'var(--oc-muted-surface, #242933)',
                    color: 'var(--oc-fg, #e6e8ec)',
                    cursor: exportBusy ? 'wait' : 'pointer',
                    opacity: exportBusy ? 0.65 : 1,
                    fontSize: '12px',
                    whiteSpace: 'nowrap',
                  }}
                  title={t('export.title')}
                >
                  <span>{exportBusy ? t('export.saving') : t('export.button')}</span>
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>▾</span>
                </button>
                {exportMenuOpen && (
                  <div
                    role="menu"
                    style={{
                      position: 'absolute',
                      insetInlineEnd: 0,
                      top: 'calc(100% + 4px)',
                      minWidth: '268px',
                      zIndex: 40,
                      borderRadius: 'var(--oc-radius, 8px)',
                      border: '1px solid var(--oc-border, #2b303a)',
                      background: 'var(--oc-elevated, #1a1d24)',
                      boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
                      padding: '4px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleCopyMarkdown();
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        width: '100%',
                        padding: '7px 9px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--oc-fg, #e6e8ec)',
                        cursor: 'pointer',
                        textAlign: 'start',
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>{t('export.copyMarkdown')}</span>
                      <span style={{ fontSize: '11px', color: 'var(--oc-muted, #9aa3b2)' }}>
                        {t('export.copyMarkdownDesc')}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleSaveExport('markdown');
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        width: '100%',
                        padding: '7px 9px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--oc-fg, #e6e8ec)',
                        cursor: 'pointer',
                        textAlign: 'start',
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>{t('export.saveMarkdown')}</span>
                      <span style={{ fontSize: '11px', color: 'var(--oc-muted, #9aa3b2)' }}>
                        {t('export.saveMarkdownDesc')}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleSaveExport('html');
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        width: '100%',
                        padding: '7px 9px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--oc-fg, #e6e8ec)',
                        cursor: 'pointer',
                        textAlign: 'start',
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>
                        {t('export.saveHtml')}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--oc-muted, #9aa3b2)' }}>
                        {t('export.saveHtmlDesc')}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSubBarMode((prev) => (prev === 'settings' ? 'status' : 'settings'))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 9px',
                borderRadius: 'var(--oc-radius, 6px)',
                border: subBarMode === 'settings'
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: subBarMode === 'settings'
                  ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                  : 'transparent',
                color: subBarMode === 'settings'
                  ? 'var(--oc-primary-text, #60a5fa)'
                  : 'var(--oc-fg, #e6e8ec)',
                cursor: 'pointer',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
              title={t('settings.title')}
            >
              <span>{t('settings.button')}</span>
              {(autoReviewSettings.mode === 'auto-draft' ||
                autoReviewSettings.decisionTracking === 'live-loop') && (
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '999px',
                    background: 'var(--oc-primary, #3b82f6)',
                  }}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                void loadProjectsIndex();
                void loadWorkspaceReviews(activeDirectory, activeReviewId, true);
              }}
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
              {t('common.refresh')}
            </button>
          </div>
        </div>

        {renderWorkspaceBar(false)}

        {review && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '6px 12px',
              borderTop: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-bg, #111317)',
              flexWrap: isCompact ? 'wrap' : 'nowrap',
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
              {activeDiagram?.type === 'sequence' && (
                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: 'var(--oc-radius, 6px)',
                    border: '1px solid var(--oc-border, #2b303a)',
                    overflow: 'hidden',
                  }}
                  title={t('review.viewModeTitle')}
                >
                  {(['swimlane', 'graph'] as const).map((mode) => {
                    const active = sequenceView === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setSequenceView(mode)}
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
                        {mode === 'swimlane' ? t('review.viewSwimlane') : t('review.viewGraph')}
                      </button>
                    );
                  })}
                </div>
              )}

              {(activeDiagram?.type !== 'sequence' || sequenceView === 'graph') && (
                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: 'var(--oc-radius, 6px)',
                    border: '1px solid var(--oc-border, #2b303a)',
                    overflow: 'hidden',
                  }}
                  title={t('review.densityTitle')}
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
                        {mode === 'compact' ? t('review.densityCompact') : t('review.densityWide')}
                      </button>
                    );
                  })}
                </div>
              )}

              {isCompact ? (
                <>
                  {(
                    [
                      { id: 'canvas', label: t('review.tabCanvas') },
                      { id: 'flow', label: t('review.tabWalkthrough') },
                      ...(!explainMode
                        ? [{ id: 'diff', label: t('review.tabDiff', { count: files.length }) }]
                        : []),
                      { id: 'decisions', label: t('review.tabDecisions', { count: decisions.length }) },
                    ] as Array<{ id: CompactTab; label: string }>
                  ).map((tab) => {
                    const active = compactTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCompactTab(tab.id)}
                        style={{
                          padding: '4px 9px',
                          borderRadius: 'var(--oc-radius, 6px)',
                          border: active
                            ? '1px solid var(--oc-primary, #3b82f6)'
                            : '1px solid var(--oc-border, #2b303a)',
                          background: active
                            ? 'var(--oc-selection, rgba(59,130,246,0.18))'
                            : 'transparent',
                          color: active ? 'var(--oc-primary-text, #60a5fa)' : 'var(--oc-fg, #e6e8ec)',
                          cursor: 'pointer',
                          fontSize: '11.5px',
                          fontWeight: 500,
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </>
              ) : (
                <>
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
                    {t('review.tabWalkthrough')}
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
                      {t('review.tabDiff', { count: files.length })}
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
                    <span>{t('review.tabDecisions', { count: decisions.length })}</span>
                    {autonomousCount > 0 && (
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '999px',
                          background: 'var(--oc-warning, #f59e0b)',
                        }}
                        title={t('review.autonomousCount', { count: autonomousCount })}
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
                    title={drawerOpen ? t('review.drawerToggleTitleHide') : t('review.drawerToggleTitleShow')}
                  >
                    {drawerOpen ? t('review.hideDrawer') : t('review.showDrawer')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main ref={mainContainerRef} style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {listViewMode === 'tags' && !isPanelCompact && !isCompact && (
          <section
            aria-label={t('tags.reviewsPane')}
            style={{
              width: tagPaneCollapsed ? '64px' : '348px',
              flexShrink: 0,
              height: '100%',
              overflowY: 'auto',
              borderRight: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-bg, #111317)',
              padding: tagPaneCollapsed ? '8px 4px' : '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '13px',
            }}
          >
            {tagPaneCollapsed ? (
              <button
                type="button"
                onClick={() => setTagPaneCollapsed(false)}
                title={t('tags.expandList')}
                style={{
                  padding: '4px 2px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'transparent',
                  color: 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '10px',
                  lineHeight: 1.3,
                  whiteSpace: 'normal',
                }}
              >
                {t('tags.expandList')}
              </button>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: '13px' }}>{t('tags.reviewsPane')}</span>
                  <button
                    type="button"
                    onClick={() => setTagPaneCollapsed(true)}
                    title={t('tags.collapseList')}
                    style={{
                      padding: '3px 7px',
                      borderRadius: 'var(--oc-radius, 6px)',
                      border: '1px solid var(--oc-border, #2b303a)',
                      background: 'transparent',
                      color: 'var(--oc-muted, #9aa3b2)',
                      cursor: 'pointer',
                      fontSize: '11px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t('tags.collapseList')}
                  </button>
                </div>
                {renderTagBrowser()}
              </>
            )}
          </section>
        )}
        {listViewMode === 'tags' && !isPanelCompact && isCompact ? (
          <section
            aria-label={t('tags.reviewsPane')}
            style={{
              flex: 1,
              minWidth: 0,
              height: '100%',
              overflowY: 'auto',
              background: 'var(--oc-bg, #111317)',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '13px',
            }}
          >
            {renderTagBrowser()}
          </section>
        ) : summaries.length === 0 && !diffLoading && !diffError ? (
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
              <div style={{ fontWeight: 600, fontSize: '15px' }}>
                {activeDirectory
                  ? t('canvas.noDiagramsTitleFor', { project: basenameOf(activeDirectory) })
                  : t('canvas.noDiagramsTitle')}
              </div>
              <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--oc-muted, #9aa3b2)' }}>
                {activeDirectory ? t('canvas.emptyHint') : t('canvas.openWorkspaceHint')}
              </div>
              {activeDirectory && (
                <>
                  <form
                    onSubmit={(e) => void handleAskExplainFlow(e)}
                    style={{ display: 'flex', gap: '8px' }}
                  >
                    <input
                      type="text"
                      value={flowTopic}
                      onChange={(e) => setFlowTopic(e.target.value)}
                      placeholder={t('canvas.explainPlaceholder')}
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
                      {t('canvas.explainDataFlow')}
                    </button>
                  </form>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => void handleQuickDraft()}
                      disabled={quickDraftBusy}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 'var(--oc-radius, 6px)',
                        border: '1px solid var(--oc-border, #2b303a)',
                        background: 'var(--oc-muted-surface, #242933)',
                        color: 'var(--oc-primary-text, #60a5fa)',
                        cursor: quickDraftBusy ? 'wait' : 'pointer',
                        fontSize: '12px',
                        fontWeight: 500,
                      }}
                      title={t('canvas.quickDraftTitle')}
                    >
                      {quickDraftBusy ? t('canvas.draftingReview') : t('canvas.quickDraftSmallModel')}
                    </button>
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
                      {t('canvas.reviewBranchDiffChat')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : isCompact ? (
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
            {compactTab === 'canvas' ? (
              <>
                {selectedAnchor && (
                  <CodeSnippetCard
                    anchor={selectedAnchor}
                    label={selectedLabel}
                    snippet={snippet}
                    loading={snippetLoading}
                    error={snippetError}
                    showJumpToDiff={!explainMode}
                    onJumpToDiff={() => setCompactTab('diff')}
                    onClose={() => {
                      setSelectedAnchor(null);
                      setSelectedTargetId(null);
                      setSnippet(null);
                    }}
                  />
                )}
                <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>{renderCanvas()}</div>
              </>
            ) : (
              renderDrawerBody(compactTab === 'flow' ? 'flow' : compactTab === 'decisions' ? 'decisions' : 'diff')
            )}
          </section>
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
              {renderCanvas()}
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
                  title={t('canvas.resizeTitle')}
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
                  {renderDrawerBody(drawerTab)}
                </section>
              </>
            )}
          </>
        )}
      </main>
        </>
      )}
    </div>
  );
}

const initialLocale = resolveLocale('auto', browserLocaleTags());
setLocale(initialLocale);
document.documentElement.lang = localeHtmlLang(initialLocale);
document.documentElement.dir = localeDirection(initialLocale);
const host = connectHost();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<PageApp host={host} />);
}
