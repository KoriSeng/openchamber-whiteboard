import { findUnexplainedLogicFiles, matchesLensPath, normalizeRelPath } from './coverage.ts';
import { localeDirection, localeHtmlLang, viewerMessages, type Locale } from './i18n.ts';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  WhiteboardReview,
} from './schema.ts';

export interface ExportedNodeBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExportedEdgePath {
  id: string;
  points: Array<{ x: number; y: number }>;
  labelBox?: { x: number; y: number; width: number; height: number };
}

export interface ExportedDiagramLayout {
  nodes: ExportedNodeBox[];
  edges: ExportedEdgePath[];
  width: number;
  height: number;
}

export interface ExportHtmlOptions {
  layouts?: Record<string, ExportedDiagramLayout>;
  projectName?: string;
  locale?: Locale;
}

function basenameOf(rawPath?: string): string {
  if (!rawPath) return '';
  const cleaned = rawPath.replace(/[\\/]+$/, '');
  if (!cleaned) return '';
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

function escapeJsonForScript(json: string): string {
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function estimateWrappedLines(text: string, charsPerLine: number): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let lines = 0;
  for (const para of trimmed.split(/\r?\n/)) {
    lines += Math.max(1, Math.ceil(para.length / Math.max(12, charsPerLine)));
  }
  return lines;
}

function estimateNodeHeight(node: DiagramNode): number {
  const labelLines = Math.min(2, Math.max(1, estimateWrappedLines(node.label, 22)));
  const summaryLines = Math.min(4, Math.max(1, estimateWrappedLines(node.summary || '', 30)));
  const footerHeight = node.anchor ? 24 : 8;
  return 34 + labelLines * 18 + summaryLines * 16 + footerHeight + 14;
}

/** Computes a deterministic layered SVG layout when ELK coordinates are not supplied. */
export function computeFallbackDiagramLayout(diagram: DiagramSpec): ExportedDiagramLayout {
  const nodes = diagram.nodes ?? [];
  const edges = diagram.edges ?? [];
  if (nodes.length === 0) {
    return { nodes: [], edges: [], width: 480, height: 220 };
  }

  const isVertical = diagram.type === 'er';
  const nodeWidth = 240;
  const layerById = new Map<string, number>();

  for (const n of nodes) {
    layerById.set(n.id, 0);
  }

  const maxLayer = Math.max(0, nodes.length - 1);
  // Bounded relaxation handles DAGs accurately while breaking cycles cleanly
  for (let pass = 0; pass < nodes.length; pass++) {
    let changed = false;
    for (const e of edges) {
      if (e.source === e.target) continue;
      const sl = layerById.get(e.source);
      const tl = layerById.get(e.target);
      if (sl === undefined || tl === undefined) continue;
      const next = Math.min(maxLayer, sl + 1);
      if (next > tl) {
        layerById.set(e.target, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const columns = new Map<number, DiagramNode[]>();
  for (const n of nodes) {
    const layer = layerById.get(n.id) ?? 0;
    const list = columns.get(layer) ?? [];
    list.push(n);
    columns.set(layer, list);
  }

  const sortedLayers = [...columns.keys()].sort((a, b) => a - b);
  const pad = 28;
  const nodeBoxMap = new Map<string, ExportedNodeBox>();
  let maxRight = 480;
  let maxBottom = 220;

  if (!isVertical) {
    const gapX = 110;
    const gapY = 36;
    let cursorX = pad;
    for (const layerIdx of sortedLayers) {
      const col = columns.get(layerIdx) ?? [];
      let cursorY = pad;
      for (const node of col) {
        const height = estimateNodeHeight(node);
        const box: ExportedNodeBox = { id: node.id, x: cursorX, y: cursorY, width: nodeWidth, height };
        nodeBoxMap.set(node.id, box);
        cursorY += height + gapY;
        maxBottom = Math.max(maxBottom, box.y + box.height + pad);
        maxRight = Math.max(maxRight, box.x + box.width + pad);
      }
      cursorX += nodeWidth + gapX;
    }
  } else {
    const gapX = 48;
    const gapY = 90;
    let cursorY = pad;
    for (const layerIdx of sortedLayers) {
      const row = columns.get(layerIdx) ?? [];
      let cursorX = pad;
      let rowMaxH = 96;
      for (const node of row) {
        const height = estimateNodeHeight(node);
        const box: ExportedNodeBox = { id: node.id, x: cursorX, y: cursorY, width: nodeWidth, height };
        nodeBoxMap.set(node.id, box);
        cursorX += nodeWidth + gapX;
        rowMaxH = Math.max(rowMaxH, height);
        maxRight = Math.max(maxRight, box.x + box.width + pad);
        maxBottom = Math.max(maxBottom, box.y + box.height + pad);
      }
      cursorY += rowMaxH + gapY;
    }
  }

  const pairTotals = new Map<string, number>();
  const pairSeen = new Map<string, number>();
  const pairKey = (e: DiagramEdge) =>
    e.source <= e.target ? `${e.source}::${e.target}` : `${e.target}::${e.source}`;
  for (const e of edges) {
    const k = pairKey(e);
    pairTotals.set(k, (pairTotals.get(k) ?? 0) + 1);
  }

  const edgePaths: ExportedEdgePath[] = [];
  for (const edge of edges) {
    const src = nodeBoxMap.get(edge.source);
    const dst = nodeBoxMap.get(edge.target);
    if (!src || !dst) continue;

    const k = pairKey(edge);
    const total = pairTotals.get(k) ?? 1;
    const idx = pairSeen.get(k) ?? 0;
    pairSeen.set(k, idx + 1);
    const slotOffset = (idx - (total - 1) / 2) * 30;

    let points: Array<{ x: number; y: number }>;
    if (edge.source === edge.target) {
      const x1 = src.x + src.width - 28;
      const y1 = src.y;
      points = [
        { x: x1, y: y1 },
        { x: x1, y: y1 - 28 },
        { x: src.x + src.width + 32, y: y1 - 28 },
        { x: src.x + src.width + 32, y: src.y + 24 },
        { x: src.x + src.width, y: src.y + 24 },
      ];
      maxRight = Math.max(maxRight, src.x + src.width + 90);
    } else if (!isVertical) {
      const forward = src.x <= dst.x;
      const sx = forward ? src.x + src.width : src.x;
      const sy = src.y + src.height / 2 + slotOffset * 0.4;
      const tx = forward ? dst.x : dst.x + dst.width;
      const ty = dst.y + dst.height / 2 + slotOffset * 0.4;
      const midX = (sx + tx) / 2 + slotOffset * 0.35;
      points = [
        { x: sx, y: sy },
        { x: midX, y: sy },
        { x: midX, y: ty },
        { x: tx, y: ty },
      ];
    } else {
      const downward = src.y <= dst.y;
      const sx = src.x + src.width / 2 + slotOffset * 0.4;
      const sy = downward ? src.y + src.height : src.y;
      const tx = dst.x + dst.width / 2 + slotOffset * 0.4;
      const ty = downward ? dst.y : dst.y + dst.height;
      const midY = (sy + ty) / 2 + slotOffset * 0.35;
      points = [
        { x: sx, y: sy },
        { x: sx, y: midY },
        { x: tx, y: midY },
        { x: tx, y: ty },
      ];
    }

    const labelText = [edge.order !== undefined ? `${edge.order}.` : '', edge.label ?? '']
      .filter(Boolean)
      .join(' ')
      .trim();

    let labelBox: ExportedEdgePath['labelBox'];
    if (labelText) {
      const midPt = points[Math.floor(points.length / 2)] ?? points[0];
      const prevPt = points[Math.max(0, Math.floor(points.length / 2) - 1)] ?? midPt;
      const cx = (midPt.x + prevPt.x) / 2;
      const cy = (midPt.y + prevPt.y) / 2 + (total > 1 ? slotOffset * 0.55 : 0);
      const lw = Math.min(200, Math.max(56, labelText.length * 6.8 + 18));
      const lh = 22;
      labelBox = { x: cx - lw / 2, y: cy - lh / 2, width: lw, height: lh };
    }

    edgePaths.push({ id: edge.id, points, ...(labelBox ? { labelBox } : {}) });
  }

  return {
    nodes: [...nodeBoxMap.values()],
    edges: edgePaths,
    width: Math.ceil(maxRight),
    height: Math.ceil(maxBottom),
  };
}

interface HtmlSnapshotPayload {
  title: string;
  projectName: string;
  isExplain: boolean;
  review: Omit<WhiteboardReview, 'projectDir'>;
  files: ClassifiedFileDiff[];
  layouts: Record<string, ExportedDiagramLayout>;
  unexplainedPaths: string[];
  anchoredPaths: string[];
  i18n: Record<string, string>;
}

function collectAllAnchoredPaths(review: WhiteboardReview): string[] {
  const set = new Set<string>();
  const add = (a?: CodeAnchor) => {
    if (!a?.filePath) return;
    const norm = normalizeRelPath(a.filePath);
    if (norm) set.add(norm);
  };
  for (const d of review.diagrams ?? []) {
    for (const n of d.nodes ?? []) add(n.anchor);
    for (const e of d.edges ?? []) add(e.anchor);
  }
  for (const dec of review.decisions ?? []) {
    for (const a of dec.anchors ?? []) add(a);
  }
  for (const c of review.callouts ?? []) add(c.anchor);
  for (const o of review.hunkOverrides ?? []) {
    const norm = normalizeRelPath(o.filePath);
    if (norm) set.add(norm);
  }
  return [...set];
}

function buildInlineStyles(): string {
  return `
:root {
  --bg: #0f1218;
  --elev: #171b24;
  --surface: #1f2532;
  --fg: #e7eaf0;
  --muted: #98a2b3;
  --border: #2c3342;
  --accent: #3b82f6;
  --accent-bg: rgba(59, 130, 246, 0.16);
  --success: #22c55e;
  --success-bg: rgba(34, 197, 94, 0.14);
  --warn: #f59e0b;
  --warn-bg: rgba(245, 158, 11, 0.15);
  --danger: #ef4444;
  --danger-bg: rgba(239, 68, 68, 0.15);
  --info: #38bdf8;
  --info-bg: rgba(56, 189, 248, 0.15);
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --bg: #f6f8fa;
    --elev: #ffffff;
    --surface: #eef2f6;
    --fg: #1b222c;
    --muted: #59636e;
    --border: #d0d7de;
    --accent: #2563eb;
    --accent-bg: rgba(37, 99, 235, 0.10);
    --success: #16a34a;
    --success-bg: rgba(22, 163, 74, 0.10);
    --warn: #d97706;
    --warn-bg: rgba(217, 119, 6, 0.12);
    --danger: #dc2626;
    --danger-bg: rgba(220, 38, 38, 0.10);
    --info: #0284c7;
    --info-bg: rgba(2, 132, 199, 0.10);
  }
}
:root[data-theme="light"] {
  --bg: #f6f8fa;
  --elev: #ffffff;
  --surface: #eef2f6;
  --fg: #1b222c;
  --muted: #59636e;
  --border: #d0d7de;
  --accent: #2563eb;
  --accent-bg: rgba(37, 99, 235, 0.10);
  --success: #16a34a;
  --success-bg: rgba(22, 163, 74, 0.10);
  --warn: #d97706;
  --warn-bg: rgba(217, 119, 6, 0.12);
  --danger: #dc2626;
  --danger-bg: rgba(220, 38, 38, 0.10);
  --info: #0284c7;
  --info-bg: rgba(2, 132, 199, 0.10);
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--fg); font: 13px/1.5 var(--sans); }
.wb-wrap { max-width: 1220px; margin: 0 auto; padding: 18px 20px 44px; display: flex; flex-direction: column; gap: 18px; }
.wb-header { background: var(--elev); border: 1px solid var(--border); border-radius: 10px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
.wb-header-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.wb-title { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.35; }
.wb-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
.wb-pill { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-size: 11px; font-family: var(--mono); color: var(--fg); }
.wb-pill.warn { border-color: var(--warn); background: var(--warn-bg); color: var(--warn); }
.wb-pill.accent { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.wb-pill.danger { border-color: var(--danger); background: var(--danger-bg); color: var(--danger); }
.wb-pill.success { border-color: var(--success); background: var(--success-bg); color: var(--success); }
.wb-pill.info { border-color: var(--info); background: var(--info-bg); color: var(--info); }
.wb-btn { border: 1px solid var(--border); background: var(--surface); color: var(--fg); border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; font-family: inherit; display: inline-flex; align-items: center; gap: 5px; }
.wb-btn:hover { border-color: var(--accent); }
.wb-btn.active { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); font-weight: 600; }
.wb-stats { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
.wb-section { background: var(--elev); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.wb-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.wb-sec-title { margin: 0; font-size: 14px; font-weight: 600; }
.wb-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.wb-canvas-box { position: relative; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); overflow: auto; max-height: 540px; padding: 10px; }
.wb-anchor-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--accent); background: var(--accent-bg); font-size: 12px; }
.wb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 10px; }
.wb-card { border: 1px solid var(--border); background: var(--surface); border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.wb-card.security { border-inline-start: 3px solid var(--danger); }
.wb-card.breaking { border-inline-start: 3px solid var(--warn); }
.wb-card.warning { border-inline-start: 3px solid var(--warn); }
.wb-card.info { border-inline-start: 3px solid var(--info); }
.wb-file { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--bg); scroll-margin-top: 16px; }
.wb-file.highlight { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
.wb-file-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: var(--surface); flex-wrap: wrap; }
.wb-file-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.wb-file-path { font-family: var(--mono); font-size: 12px; font-weight: 600; cursor: pointer; word-break: break-all; background: none; border: 0; color: var(--fg); padding: 0; text-align: start; }
.wb-file-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border); }
.wb-override { border: 1px solid var(--border); border-inline-start: 3px solid var(--accent); background: var(--elev); border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.wb-pre { margin: 0; padding: 8px 10px; border-radius: 6px; background: var(--elev); border: 1px solid var(--border); font: 12px/1.45 var(--mono); overflow-x: auto; white-space: pre; }
.wb-diff-line { display: block; padding: 0 4px; }
.wb-diff-line.add { background: var(--success-bg); color: var(--success); }
.wb-diff-line.del { background: var(--danger-bg); color: var(--danger); }
.wb-diff-line.hunk { color: var(--info); font-weight: 600; }
.wb-search { padding: 5px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-size: 12px; min-width: 210px; }
.wb-svg { display: block; transform-origin: 0 0; }
/* Code, diffs, paths, pills and the diagram canvas stay left-to-right in RTL locales. */
.wb-file-path, .wb-diff-line, .wb-pill, .wb-canvas-box, .wb-svg, pre, code { direction: ltr; unicode-bidi: plaintext; }
.wb-canvas-box, .wb-svg { unicode-bidi: normal; }
.wb-clickable { cursor: pointer; }
.wb-clickable:hover rect.wb-node-rect { stroke: var(--accent); stroke-width: 2; }
.wb-muted { color: var(--muted); }
.wb-alts { margin: 2px 0 0 18px; padding: 0; color: var(--muted); font-size: 12px; }
`;
}

function buildViewerScript(): string {
  return `
(function () {
  var rawEl = document.getElementById('wb-data');
  if (!rawEl) return;
  const DATA = JSON.parse(rawEl.textContent || '{}');
  var I18N = DATA.i18n || {};
  function T(k, vars) {
    var msg = Object.prototype.hasOwnProperty.call(I18N, k) ? I18N[k] : k;
    if (vars) {
      msg = String(msg).replace(/\\{(\\w+)\\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
      });
    }
    return String(msg);
  }
  function kindLabel(kind) {
    var labels = {
      service: T('wb.nodeKind.service'),
      component: T('wb.nodeKind.component'),
      database: T('wb.nodeKind.database'),
      actor: T('wb.nodeKind.actor'),
      'function': T('wb.nodeKind.function'),
      entity: T('wb.nodeKind.entity')
    };
    return Object.prototype.hasOwnProperty.call(labels, kind) ? labels[kind] : String(kind || '').toUpperCase();
  }
  function changeStatusLabel(status) {
    var labels = {
      added: T('wb.changeStatus.added'),
      modified: T('wb.changeStatus.modified'),
      deleted: T('wb.changeStatus.deleted'),
      unchanged: T('wb.changeStatus.unchanged')
    };
    return Object.prototype.hasOwnProperty.call(labels, status) ? labels[status] : String(status || '').toUpperCase();
  }
  function severityLabel(sev) {
    var labels = {
      security: T('wb.severity.security'),
      breaking: T('wb.severity.breaking'),
      warning: T('wb.severity.warning'),
      info: T('wb.severity.info')
    };
    return Object.prototype.hasOwnProperty.call(labels, sev) ? labels[sev] : String(sev || 'info').toUpperCase();
  }
  function autonomyLabel(autonomy) {
    var labels = {
      'agent-autonomous': T('wb.autonomy.agent-autonomous'),
      'user-directed': T('wb.autonomy.user-directed')
    };
    return Object.prototype.hasOwnProperty.call(labels, autonomy) ? labels[autonomy] : String(autonomy || '');
  }
  function importanceLabel(importance) {
    var labels = {
      high: T('wb.importance.high'),
      medium: T('wb.importance.medium'),
      low: T('wb.importance.low')
    };
    return Object.prototype.hasOwnProperty.call(labels, importance)
      ? labels[importance]
      : String(importance || 'medium').toUpperCase();
  }
  var review = DATA.review || {};
  var files = Array.isArray(DATA.files) ? DATA.files : [];
  var layouts = DATA.layouts || {};
  var unexplainedSet = new Set(Array.isArray(DATA.unexplainedPaths) ? DATA.unexplainedPaths : []);
  var diagrams = Array.isArray(review.diagrams) ? review.diagrams : [];
  var callouts = Array.isArray(review.callouts) ? review.callouts : [];
  var decisions = Array.isArray(review.decisions) ? review.decisions : [];
  var lenses = Array.isArray(review.lenses) ? review.lenses : [];

  var state = {
    diagramId: diagrams[0] ? diagrams[0].id : null,
    zoom: 1,
    selectedAnchor: null,
    decFilter: 'all',
    lensId: 'all',
    catFilter: 'all',
    search: '',
    verified: new Set(),
    expandedFiles: new Set(),
    rawDiffFiles: new Set(),
    highlightedFile: null
  };

  files.forEach(function (f) {
    if (!f.collapsedByDefault) state.expandedFiles.add(f.filePath);
  });

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs, text) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function normPath(p) {
    return String(p || '').replace(/\\\\/g, '/').replace(/^\\.\\//, '').trim();
  }

  function matchSegment(seg, pat) {
    if (pat === '*') return true;
    if (pat.indexOf('*') === -1) return seg === pat;
    var parts = pat.split('*');
    var cursor = 0;
    if (parts[0] && seg.indexOf(parts[0]) !== 0) return false;
    cursor = parts[0].length;
    for (var i = 1; i < parts.length - 1; i++) {
      if (!parts[i]) continue;
      var idx = seg.indexOf(parts[i], cursor);
      if (idx === -1) return false;
      cursor = idx + parts[i].length;
    }
    var tail = parts[parts.length - 1];
    if (tail) return seg.length - tail.length >= cursor && seg.slice(seg.length - tail.length) === tail;
    return true;
  }

  function matchLens(filePath, pattern) {
    var nf = normPath(filePath);
    var np = normPath(pattern);
    if (!nf || !np) return false;
    if (np.charAt(np.length - 1) === '/') return nf.indexOf(np) === 0;
    if (np.indexOf('*') === -1) return nf === np || nf.indexOf(np + '/') === 0;
    var fs = nf.split('/');
    var ps = np.split('/');
    var dp = new Array(fs.length + 1).fill(false);
    dp[0] = true;
    ps.forEach(function (p) {
      var next = new Array(fs.length + 1).fill(false);
      if (p === '**') {
        var seen = false;
        for (var i = 0; i <= fs.length; i++) { seen = seen || dp[i]; next[i] = seen; }
      } else {
        for (var i = 1; i <= fs.length; i++) {
          if (dp[i - 1] && matchSegment(fs[i - 1], p)) next[i] = true;
        }
      }
      dp = next;
    });
    return !!dp[fs.length];
  }

  function formatAnchor(a) {
    if (!a || !a.filePath) return '';
    var range = a.endLine && a.endLine > a.startLine ? a.startLine + '-' + a.endLine : String(a.startLine);
    return a.filePath + ':' + range + (a.symbol ? ' (' + a.symbol + ')' : '');
  }

  function jumpToFile(anchor) {
    if (!anchor || !anchor.filePath) return;
    var norm = normPath(anchor.filePath);
    state.selectedAnchor = anchor;
    state.highlightedFile = norm;
    state.catFilter = 'all';
    state.lensId = 'all';
    files.forEach(function (f) {
      if (normPath(f.filePath) === norm) {
        state.expandedFiles.add(f.filePath);
      }
    });
    renderAll();
    var target = document.querySelector('[data-wb-file="' + CSS.escape(norm) + '"]');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function kindColor(kind) {
    var m = {
      service: '#a78bfa',
      component: '#60a5fa',
      database: '#34d399',
      actor: '#f472b6',
      function: '#38bdf8',
      entity: '#fbbf24'
    };
    return m[kind] || '#60a5fa';
  }

  function statusStroke(st) {
    if (st === 'added') return '#22c55e';
    if (st === 'modified') return '#f59e0b';
    if (st === 'deleted') return '#ef4444';
    return '#4b5563';
  }

  function renderSequenceSvg(diag) {
    var parts = Array.isArray(diag.nodes) ? diag.nodes : [];
    var edges = Array.isArray(diag.edges) ? diag.edges.slice() : [];
    edges.sort(function (a, b) {
      var ao = a.order === undefined ? 1e9 : a.order;
      var bo = b.order === undefined ? 1e9 : b.order;
      return ao - bo;
    });
    var colW = 196;
    var gap = 22;
    var padX = 24;
    var headH = 54;
    var rowH = 50;
    var width = Math.max(520, padX * 2 + parts.length * colW + Math.max(0, parts.length - 1) * gap);
    var height = 40 + headH + Math.max(1, edges.length) * rowH + 36;
    var svg = svgEl('svg', {
      class: 'wb-svg',
      width: Math.round(width * state.zoom),
      height: Math.round(height * state.zoom),
      viewBox: '0 0 ' + width + ' ' + height
    });
    var defs = svgEl('defs');
    var marker = svgEl('marker', { id: 'wb-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' });
    marker.appendChild(svgEl('path', { d: 'M0,1 L7,4 L0,7 Z', fill: '#60a5fa' }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    var colIndex = {};
    parts.forEach(function (n, idx) {
      colIndex[n.id] = idx;
      var x = padX + idx * (colW + gap);
      var cx = x + colW / 2;
      svg.appendChild(svgEl('line', {
        x1: cx, y1: 18 + headH, x2: cx, y2: height - 18,
        stroke: 'currentColor', 'stroke-opacity': '0.22', 'stroke-dasharray': '4 4'
      }));
      var g = svgEl('g', { class: n.anchor ? 'wb-clickable' : '' });
      if (n.anchor) {
        g.addEventListener('click', function () { jumpToFile(n.anchor); });
      }
      g.appendChild(svgEl('rect', {
        class: 'wb-node-rect', x: x, y: 16, width: colW, height: headH, rx: 8,
        fill: '#1b202b', stroke: statusStroke(n.changeStatus), 'stroke-width': 1.6
      }));
      g.appendChild(svgEl('text', {
        x: x + 10, y: 33, fill: kindColor(n.kind), 'font-size': 10, 'font-weight': 700
      }, kindLabel(n.kind)));
      g.appendChild(svgEl('text', {
        x: x + 10, y: 52, fill: '#f3f4f6', 'font-size': 12, 'font-weight': 600
      }, (n.label || '').slice(0, 24)));
      svg.appendChild(g);
    });

    edges.forEach(function (e, rIdx) {
      var sIdx = colIndex[e.source];
      var tIdx = colIndex[e.target];
      if (sIdx === undefined || tIdx === undefined) return;
      var y = 18 + headH + 28 + rIdx * rowH;
      var sx = padX + sIdx * (colW + gap) + colW / 2;
      var tx = padX + tIdx * (colW + gap) + colW / 2;
      var g = svgEl('g', { class: e.anchor ? 'wb-clickable' : '' });
      if (e.anchor) g.addEventListener('click', function () { jumpToFile(e.anchor); });
      if (sIdx === tIdx) {
        g.appendChild(svgEl('path', {
          d: 'M ' + sx + ' ' + y + ' L ' + (sx + 48) + ' ' + y + ' L ' + (sx + 48) + ' ' + (y + 20) + ' L ' + (sx + 4) + ' ' + (y + 20),
          fill: 'none', stroke: '#60a5fa', 'stroke-width': 1.6, 'marker-end': 'url(#wb-arrow)'
        }));
      } else {
        g.appendChild(svgEl('line', {
          x1: sx, y1: y, x2: tx, y2: y,
          stroke: '#60a5fa', 'stroke-width': 1.6, 'marker-end': 'url(#wb-arrow)'
        }));
      }
      var lbl = (e.order !== undefined ? e.order + '. ' : '') + (e.label || '');
      var midX = sIdx === tIdx ? sx + 54 : (sx + tx) / 2;
      var anchorAttr = sIdx === tIdx ? 'start' : 'middle';
      var t = svgEl('text', {
        x: midX, y: y - 7, fill: '#e5e7eb', 'font-size': 11, 'text-anchor': anchorAttr
      }, lbl.slice(0, 48));
      g.appendChild(t);
      svg.appendChild(g);
    });

    return svg;
  }

  function renderGraphSvg(diag) {
    var layout = layouts[diag.id] || { nodes: [], edges: [], width: 520, height: 240 };
    var boxById = {};
    (layout.nodes || []).forEach(function (b) { boxById[b.id] = b; });
    var nodeById = {};
    (diag.nodes || []).forEach(function (n) { nodeById[n.id] = n; });
    var edgeById = {};
    (diag.edges || []).forEach(function (e) { edgeById[e.id] = e; });

    var w = Math.max(480, layout.width || 640);
    var h = Math.max(220, layout.height || 320);
    var svg = svgEl('svg', {
      class: 'wb-svg',
      width: Math.round(w * state.zoom),
      height: Math.round(h * state.zoom),
      viewBox: '0 0 ' + w + ' ' + h
    });
    var defs = svgEl('defs');
    var marker = svgEl('marker', { id: 'wb-g-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' });
    marker.appendChild(svgEl('path', { d: 'M0,1 L7,4 L0,7 Z', fill: '#60a5fa' }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    (layout.edges || []).forEach(function (ep) {
      var edge = edgeById[ep.id];
      var pts = (ep.points || []).map(function (pt) { return pt.x + ',' + pt.y; }).join(' ');
      if (!pts) return;
      var g = svgEl('g', { class: edge && edge.anchor ? 'wb-clickable' : '' });
      if (edge && edge.anchor) g.addEventListener('click', function () { jumpToFile(edge.anchor); });
      g.appendChild(svgEl('polyline', {
        points: pts, fill: 'none', stroke: '#60a5fa', 'stroke-opacity': '0.85', 'stroke-width': 1.6, 'marker-end': 'url(#wb-g-arrow)'
      }));
      if (ep.labelBox && edge && (edge.label || edge.order !== undefined)) {
        var lbl = (edge.order !== undefined ? edge.order + '. ' : '') + (edge.label || '');
        g.appendChild(svgEl('rect', {
          x: ep.labelBox.x, y: ep.labelBox.y, width: ep.labelBox.width, height: ep.labelBox.height,
          rx: 5, fill: '#171b24', stroke: '#2c3342', 'stroke-width': 1
        }));
        g.appendChild(svgEl('text', {
          x: ep.labelBox.x + ep.labelBox.width / 2, y: ep.labelBox.y + ep.labelBox.height / 2 + 4,
          fill: '#e7eaf0', 'font-size': 10.5, 'text-anchor': 'middle'
        }, lbl.slice(0, 32)));
      }
      svg.appendChild(g);
    });

    (layout.nodes || []).forEach(function (box) {
      var node = nodeById[box.id];
      if (!node) return;
      var g = svgEl('g', { class: node.anchor ? 'wb-clickable' : '' });
      if (node.anchor) g.addEventListener('click', function () { jumpToFile(node.anchor); });
      g.appendChild(svgEl('rect', {
        class: 'wb-node-rect', x: box.x, y: box.y, width: box.width, height: box.height, rx: 8,
        fill: '#171b24', stroke: statusStroke(node.changeStatus), 'stroke-width': 1.6
      }));
      g.appendChild(svgEl('text', {
        x: box.x + 12, y: box.y + 20, fill: kindColor(node.kind), 'font-size': 10, 'font-weight': 700
      }, kindLabel(node.kind) + (node.changeStatus ? ' · ' + changeStatusLabel(node.changeStatus) : '')));
      g.appendChild(svgEl('text', {
        x: box.x + 12, y: box.y + 39, fill: '#f3f4f6', 'font-size': 13, 'font-weight': 600
      }, (node.label || '').slice(0, 28)));
      var summary = (node.summary || '').slice(0, 86);
      var line1 = summary.slice(0, 36);
      var line2 = summary.slice(36, 72);
      g.appendChild(svgEl('text', { x: box.x + 12, y: box.y + 57, fill: '#98a2b3', 'font-size': 11 }, line1));
      if (line2) g.appendChild(svgEl('text', { x: box.x + 12, y: box.y + 72, fill: '#98a2b3', 'font-size': 11 }, line2));
      if (node.anchor) {
        g.appendChild(svgEl('text', {
          x: box.x + 12, y: box.y + box.height - 10, fill: '#60a5fa', 'font-size': 10
        }, formatAnchor(node.anchor).slice(0, 36)));
      }
      svg.appendChild(g);
    });

    return svg;
  }

  function renderAll() {
    var root = document.getElementById('wb-app');
    if (!root) return;
    while (root.firstChild) root.removeChild(root.firstChild);

    // Header
    var header = el('header', 'wb-header');
    var hTop = el('div', 'wb-header-top');
    var hLeft = el('div');
    hLeft.appendChild(el('h1', 'wb-title', review.summary || T('wb.untitled')));
    var meta = el('div', 'wb-meta');
    if (DATA.projectName) meta.appendChild(el('span', 'wb-pill', DATA.projectName));
    meta.appendChild(el('span', 'wb-pill accent', DATA.isExplain ? T('wb.explainFlow') : (review.baseRef + '...' + review.headRef)));
    if (review.headSha) meta.appendChild(el('span', 'wb-pill', review.headSha.slice(0, 7)));
    if (review.updatedAt) meta.appendChild(el('span', '', T('wb.updated', { time: review.updatedAt.slice(0, 19).replace('T', ' ') })));
    hLeft.appendChild(meta);
    hTop.appendChild(hLeft);

    var themeBtn = el('button', 'wb-btn', T('wb.toggleTheme'));
    themeBtn.type = 'button';
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var next = cur === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
    });
    hTop.appendChild(themeBtn);
    header.appendChild(hTop);

    var logicCount = 0;
    var addSum = 0;
    var delSum = 0;
    var verifiedLogic = 0;
    files.forEach(function (f) {
      addSum += f.additions || 0;
      delSum += f.deletions || 0;
      if (f.category === 'logic') {
        logicCount += 1;
        if (state.verified.has(normPath(f.filePath))) verifiedLogic += 1;
      }
    });

    var stats = el('div', 'wb-stats');
    stats.appendChild(el('span', '', T('wb.filesSummary', { files: files.length, logic: logicCount, add: addSum, del: delSum })));
    stats.appendChild(el('span', '', T('wb.calloutsCount', { count: callouts.length })));
    stats.appendChild(el('span', '', T('wb.decisionsCount', { count: decisions.length })));
    if (logicCount > 0) {
      stats.appendChild(el('span', 'wb-pill success', T('wb.sessionReviewed', { verified: verifiedLogic, total: logicCount })));
    }
    if (unexplainedSet.size > 0) {
      var unexpBtn = el('button', 'wb-btn wb-pill warn', T('wb.unexplainedFilter', { count: unexplainedSet.size }));
      unexpBtn.type = 'button';
      unexpBtn.addEventListener('click', function () {
        state.catFilter = 'unexplained';
        renderAll();
        var diffSec = document.getElementById('wb-diff-sec');
        if (diffSec) diffSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      stats.appendChild(unexpBtn);
    }
    header.appendChild(stats);
    root.appendChild(header);

    // Diagrams
    if (diagrams.length > 0) {
      var sec = el('section', 'wb-section');
      var sHead = el('div', 'wb-sec-head');
      var tabs = el('div', 'wb-tabs');
      diagrams.forEach(function (d) {
        var b = el('button', 'wb-btn' + (state.diagramId === d.id ? ' active' : ''), T('wb.diagramTab', { title: d.title, type: d.type }));
        b.type = 'button';
        b.addEventListener('click', function () {
          state.diagramId = d.id;
          state.zoom = 1;
          renderAll();
        });
        tabs.appendChild(b);
      });
      sHead.appendChild(tabs);

      var zControls = el('div', 'wb-tabs');
      [
        [T('wb.zoomOut'), function () { state.zoom = Math.max(0.5, Number((state.zoom - 0.15).toFixed(2))); renderAll(); }],
        [T('wb.fit', { percent: Math.round(state.zoom * 100) }), function () { state.zoom = 1; renderAll(); }],
        [T('wb.zoomIn'), function () { state.zoom = Math.min(2.0, Number((state.zoom + 0.15).toFixed(2))); renderAll(); }]
      ].forEach(function (pair) {
        var zb = el('button', 'wb-btn', pair[0]);
        zb.type = 'button';
        zb.addEventListener('click', pair[1]);
        zControls.appendChild(zb);
      });
      sHead.appendChild(zControls);
      sec.appendChild(sHead);

      var activeDiag = diagrams.find(function (d) { return d.id === state.diagramId; }) || diagrams[0];
      var canvasBox = el('div', 'wb-canvas-box');
      if (activeDiag.type === 'sequence') {
        canvasBox.appendChild(renderSequenceSvg(activeDiag));
      } else {
        canvasBox.appendChild(renderGraphSvg(activeDiag));
      }
      sec.appendChild(canvasBox);

      if (state.selectedAnchor) {
        var abar = el('div', 'wb-anchor-bar');
        abar.appendChild(el('span', '', T('wb.selectedAnchor', { anchor: formatAnchor(state.selectedAnchor) })));
        var clr = el('button', 'wb-btn', T('wb.clear'));
        clr.type = 'button';
        clr.addEventListener('click', function () { state.selectedAnchor = null; state.highlightedFile = null; renderAll(); });
        abar.appendChild(clr);
        sec.appendChild(abar);
      }
      root.appendChild(sec);
    }

    // Callouts
    if (callouts.length > 0) {
      var cSec = el('section', 'wb-section');
      cSec.appendChild(el('h2', 'wb-sec-title', T('wb.calloutsTitle', { count: callouts.length })));
      var cGrid = el('div', 'wb-grid');
      callouts.forEach(function (c) {
        var card = el('div', 'wb-card ' + (c.severity || 'info'));
        var top = el('div', 'wb-sec-head');
        top.appendChild(el('strong', '', c.title));
        var sevCls = c.severity === 'security' ? 'danger' : (c.severity === 'info' ? 'info' : 'warn');
        top.appendChild(el('span', 'wb-pill ' + sevCls, severityLabel(c.severity)));
        card.appendChild(top);
        card.appendChild(el('div', 'wb-muted', c.body));
        if (c.anchor) {
          var ab = el('button', 'wb-btn', formatAnchor(c.anchor));
          ab.type = 'button';
          ab.addEventListener('click', function () { jumpToFile(c.anchor); });
          card.appendChild(ab);
        }
        cGrid.appendChild(card);
      });
      cSec.appendChild(cGrid);
      root.appendChild(cSec);
    }

    // Decisions
    if (decisions.length > 0) {
      var dSec = el('section', 'wb-section');
      var dHead = el('div', 'wb-sec-head');
      dHead.appendChild(el('h2', 'wb-sec-title', T('wb.decisionsTitle', { count: decisions.length })));
      var dTabs = el('div', 'wb-tabs');
      [
        ['all', T('wb.decisionsAll', { count: decisions.length })],
        ['agent-autonomous', T('wb.autonomyAgentTab')],
        ['user-directed', T('wb.autonomyUserTab')]
      ].forEach(function (pair) {
        var b = el('button', 'wb-btn' + (state.decFilter === pair[0] ? ' active' : ''), pair[1]);
        b.type = 'button';
        b.addEventListener('click', function () { state.decFilter = pair[0]; renderAll(); });
        dTabs.appendChild(b);
      });
      dHead.appendChild(dTabs);
      dSec.appendChild(dHead);

      var dGrid = el('div', 'wb-grid');
      decisions.filter(function (dec) {
        return state.decFilter === 'all' || dec.autonomy === state.decFilter;
      }).forEach(function (dec) {
        var card = el('div', 'wb-card');
        var top = el('div', 'wb-sec-head');
        top.appendChild(el('strong', '', dec.title));
        var isAuto = dec.autonomy === 'agent-autonomous';
        top.appendChild(el('span', 'wb-pill ' + (isAuto ? 'warn' : 'accent'), autonomyLabel(dec.autonomy)));
        card.appendChild(top);
        card.appendChild(el('div', '', dec.rationale));
        if (Array.isArray(dec.alternativesConsidered) && dec.alternativesConsidered.length > 0) {
          card.appendChild(el('div', 'wb-muted', T('wb.alternatives')));
          var ul = el('ul', 'wb-alts');
          dec.alternativesConsidered.forEach(function (alt) { ul.appendChild(el('li', '', alt)); });
          card.appendChild(ul);
        }
        if (Array.isArray(dec.anchors) && dec.anchors.length > 0) {
          var row = el('div', 'wb-tabs');
          dec.anchors.forEach(function (a) {
            var chip = el('button', 'wb-btn', formatAnchor(a));
            chip.type = 'button';
            chip.addEventListener('click', function () { jumpToFile(a); });
            row.appendChild(chip);
          });
          card.appendChild(row);
        }
        dGrid.appendChild(card);
      });
      dSec.appendChild(dGrid);
      root.appendChild(dSec);
    }

    // Changed Files
    if (files.length > 0) {
      var fSec = el('section', 'wb-section');
      fSec.id = 'wb-diff-sec';
      var fHead = el('div', 'wb-sec-head');
      fHead.appendChild(el('h2', 'wb-sec-title', T('wb.changedFilesTitle', { count: files.length })));
      var search = el('input', 'wb-search');
      search.type = 'search';
      search.id = 'wb-search';
      search.placeholder = T('wb.searchPlaceholder');
      search.value = state.search;
      search.addEventListener('input', function (e) {
        state.search = e.target.value;
        renderFilesOnly();
      });
      fHead.appendChild(search);
      fSec.appendChild(fHead);

      if (lenses.length > 0) {
        var lRow = el('div', 'wb-tabs');
        lRow.appendChild(el('span', 'wb-muted', T('wb.lenses')));
        var allL = el('button', 'wb-btn' + (state.lensId === 'all' ? ' active' : ''), T('wb.all'));
        allL.type = 'button';
        allL.addEventListener('click', function () { state.lensId = 'all'; renderAll(); });
        lRow.appendChild(allL);
        lenses.forEach(function (ln) {
          var lb = el('button', 'wb-btn' + (state.lensId === ln.id ? ' active' : ''), ln.title);
          lb.type = 'button';
          lb.addEventListener('click', function () { state.lensId = ln.id; renderAll(); });
          lRow.appendChild(lb);
        });
        fSec.appendChild(lRow);
      }

      var cRow = el('div', 'wb-tabs');
      [
        ['all', T('wb.filesAll', { count: files.length })],
        ['logic', T('wb.filterLogic')],
        ['unexplained', T('wb.unexplainedFilter', { count: unexplainedSet.size })],
        ['test', T('wb.filterTests')],
        ['docs', T('wb.filterDocs')]
      ].forEach(function (pair) {
        var b = el('button', 'wb-btn' + (state.catFilter === pair[0] ? ' active' : ''), pair[1]);
        b.type = 'button';
        b.addEventListener('click', function () { state.catFilter = pair[0]; renderAll(); });
        cRow.appendChild(b);
      });
      fSec.appendChild(cRow);

      var listHolder = el('div');
      listHolder.id = 'wb-files-list';
      listHolder.style.display = 'flex';
      listHolder.style.flexDirection = 'column';
      listHolder.style.gap = '10px';
      fSec.appendChild(listHolder);
      root.appendChild(fSec);
      renderFilesOnly();
    }
  }

  function renderFilesOnly() {
    var holder = document.getElementById('wb-files-list');
    if (!holder) return;
    while (holder.firstChild) holder.removeChild(holder.firstChild);

    var q = state.search.trim().toLowerCase();
    var activeLens = lenses.find(function (l) { return l.id === state.lensId; });
    var filtered = files.filter(function (f) {
      if (activeLens && !activeLens.filePaths.some(function (pat) { return matchLens(f.filePath, pat); })) return false;
      if (state.catFilter === 'logic' && f.category !== 'logic') return false;
      if (state.catFilter === 'test' && f.category !== 'test') return false;
      if (state.catFilter === 'docs' && f.category !== 'docs') return false;
      if (state.catFilter === 'unexplained' && !unexplainedSet.has(normPath(f.filePath))) return false;
      if (q) {
        var inPath = f.filePath.toLowerCase().indexOf(q) !== -1;
        var inSym = Array.isArray(f.hunkSymbols) && f.hunkSymbols.some(function (s) {
          return String(s.symbol || '').toLowerCase().indexOf(q) !== -1;
        });
        if (!inPath && !inSym) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      holder.appendChild(el('div', 'wb-muted', T('wb.noMatch')));
      return;
    }

    filtered.forEach(function (f) {
      var norm = normPath(f.filePath);
      var card = el('article', 'wb-file' + (state.highlightedFile === norm ? ' highlight' : ''));
      card.setAttribute('data-wb-file', norm);

      var head = el('div', 'wb-file-head');
      var left = el('div', 'wb-file-left');
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.title = T('wb.markReviewed');
      chk.checked = state.verified.has(norm);
      chk.addEventListener('change', function () {
        if (chk.checked) state.verified.add(norm); else state.verified.delete(norm);
        renderAll();
      });
      left.appendChild(chk);

      var expanded = state.expandedFiles.has(f.filePath);
      var pathBtn = el('button', 'wb-file-path', (expanded ? '▾ ' : '▸ ') + f.filePath);
      pathBtn.type = 'button';
      pathBtn.addEventListener('click', function () {
        if (state.expandedFiles.has(f.filePath)) state.expandedFiles.delete(f.filePath);
        else state.expandedFiles.add(f.filePath);
        renderFilesOnly();
      });
      left.appendChild(pathBtn);
      left.appendChild(el('span', 'wb-pill', f.category + ' · +' + f.additions + '/-' + f.deletions));
      if (unexplainedSet.has(norm)) left.appendChild(el('span', 'wb-pill warn', T('wb.unexplainedBadge')));
      head.appendChild(left);

      var right = el('div', 'wb-tabs');
      if (Array.isArray(f.overrides) && f.overrides.length > 0) {
        var showingRaw = state.rawDiffFiles.has(f.filePath);
        var toggleBtn = el('button', 'wb-btn', showingRaw ? T('wb.showSummary') : T('wb.showRawDiff'));
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', function () {
          state.expandedFiles.add(f.filePath);
          if (showingRaw) state.rawDiffFiles.delete(f.filePath);
          else state.rawDiffFiles.add(f.filePath);
          renderFilesOnly();
        });
        right.appendChild(toggleBtn);
      }
      head.appendChild(right);
      card.appendChild(head);

      if (expanded) {
        var body = el('div', 'wb-file-body');
        if (Array.isArray(f.hunkSymbols) && f.hunkSymbols.length > 0) {
          var symRow = el('div', 'wb-tabs');
          f.hunkSymbols.forEach(function (s) {
            symRow.appendChild(el('span', 'wb-pill accent', s.kind + ' ' + s.symbol + ':' + s.startLine));
          });
          body.appendChild(symRow);
        }

        var hasOverrides = Array.isArray(f.overrides) && f.overrides.length > 0;
        var showRaw = !hasOverrides || state.rawDiffFiles.has(f.filePath);
        if (hasOverrides && !showRaw) {
          f.overrides.forEach(function (ov) {
            var ovCard = el('div', 'wb-override');
            ovCard.appendChild(el('strong', '', ov.symbol + ' (' + importanceLabel(ov.importance) + ')'));
            var pre = el('pre', 'wb-pre', ov.pseudocode);
            ovCard.appendChild(pre);
            body.appendChild(ovCard);
          });
        } else {
          var diffPre = el('pre', 'wb-pre');
          String(f.rawDiff || '').split(/\\r?\\n/).forEach(function (line) {
            var cls = 'wb-diff-line';
            if (line.indexOf('+') === 0 && line.indexOf('+++') !== 0) cls += ' add';
            else if (line.indexOf('-') === 0 && line.indexOf('---') !== 0) cls += ' del';
            else if (line.indexOf('@@') === 0) cls += ' hunk';
            diffPre.appendChild(el('span', cls, line));
          });
          body.appendChild(diffPre);
        }
        card.appendChild(body);
      }
      holder.appendChild(card);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement && document.activeElement.tagName !== 'INPUT') {
      var s = document.getElementById('wb-search');
      if (s) { e.preventDefault(); s.focus(); }
    } else if (e.key === 'Escape' && state.search) {
      state.search = '';
      renderAll();
    }
  });

  renderAll();
})();
`;
}

/**
 * Exports a WhiteboardReview (plus optional classified diffs and pre-computed diagram layouts)
 * as a self-contained single-file interactive HTML artifact safe for opaque-origin sandboxes.
 */
export function exportReviewToHtml(
  review: WhiteboardReview,
  files?: ClassifiedFileDiff[],
  options: ExportHtmlOptions = {},
): string {
  const isExplain = review.mode === 'explain' || !review.baseRef?.trim();
  const safeFiles = isExplain ? [] : (files ?? []);
  const projectName = (options.projectName ?? '').trim() || basenameOf(review.projectDir);

  const layouts: Record<string, ExportedDiagramLayout> = {};
  for (const diag of review.diagrams ?? []) {
    if (diag.type === 'sequence') continue;
    layouts[diag.id] = options.layouts?.[diag.id] ?? computeFallbackDiagramLayout(diag);
  }

  const { projectDir: _omittedProjectDir, ...safeReview } = review;
  const locale: Locale = options.locale ?? 'en';
  const unexplainedPaths = findUnexplainedLogicFiles(review, safeFiles);
  const anchoredPaths = collectAllAnchoredPaths(review);

  const snapshot: HtmlSnapshotPayload = {
    title: review.summary || 'Whiteboard Review',
    projectName,
    isExplain,
    review: safeReview,
    files: safeFiles,
    layouts,
    unexplainedPaths,
    anchoredPaths,
    i18n: viewerMessages(locale),
  };

  const escapedJson = escapeJsonForScript(JSON.stringify(snapshot));
  const safeTitle = (review.summary || 'Whiteboard Review')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return [
    '<!doctype html>',
    `<html lang="${localeHtmlLang(locale)}" dir="${localeDirection(locale)}">`,
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:;" />',
    `<title>${safeTitle} — Whiteboard Review</title>`,
    `<style>${buildInlineStyles()}</style>`,
    '</head>',
    '<body>',
    '<main id="wb-app" class="wb-wrap"></main>',
    `<script id="wb-data" type="application/json">${escapedJson}</script>`,
    `<script>${buildViewerScript()}</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
