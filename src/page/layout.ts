import {
  layout,
  layoutWithLines,
  prepare,
  prepareWithSegments,
  type PreparedText,
  type PreparedTextWithSegments,
} from '@chenglou/pretext';
import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { t } from '../shared/i18n.ts';
import type { DiagramEdge, DiagramNode, DiagramSpec } from '../shared/schema.ts';

export type LayoutDensity = 'compact' | 'wide';

export interface Point {
  x: number;
  y: number;
}

export interface ElkLabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WhiteboardNodeData extends Record<string, unknown> {
  node: DiagramNode;
  selected: boolean;
  estimatedHeight: number;
  width: number;
}

export interface CurvedParallelPathResult {
  path: string;
  labelX: number;
  labelY: number;
}

/** Computes a quadratic Bézier arc and collision-free midpoint for dragged parallel edges at any angle. */
export function buildCurvedParallelPath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  sourceId: string,
  targetId: string,
  parallelIndex: number,
  parallelCount: number,
  labelWidth = 140,
  labelHeight = 44,
): CurvedParallelPathResult {
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const len = Math.hypot(dx, dy);
  const sign = sourceId <= targetId ? 1 : -1;
  const nx = len > 0.5 ? (-dy / len) * sign : 0;
  const ny = len > 0.5 ? (dx / len) * sign : 1;

  const pad = 14;
  const stepForY = Math.abs(ny) > 0.08 ? (labelHeight + pad) / Math.abs(ny) : Number.POSITIVE_INFINITY;
  const stepForX = Math.abs(nx) > 0.08 ? (labelWidth + pad) / Math.abs(nx) : Number.POSITIVE_INFINITY;
  const peakStep = Math.max(40, Math.min(stepForX, stepForY));

  // Quadratic Bézier midpoint displacement at t=0.5 is 0.5 * controlOffset, so double peakStep
  const slot = parallelIndex - (parallelCount - 1) / 2;
  const controlOffset = slot * peakStep * 2;
  const cx = (sourceX + targetX) / 2 + nx * controlOffset;
  const cy = (sourceY + targetY) / 2 + ny * controlOffset;

  return {
    path: `M ${sourceX} ${sourceY} Q ${cx} ${cy} ${targetX} ${targetY}`,
    labelX: (sourceX + 2 * cx + targetX) / 4,
    labelY: (sourceY + 2 * cy + targetY) / 4,
  };
}

export interface WhiteboardEdgeData extends Record<string, unknown> {
  edge: DiagramEdge;
  labelText?: string;
  elkPoints: Point[];
  elkLabel?: ElkLabelBox;
  labelMaxWidth: number;
  parallelIndex: number;
  parallelCount: number;
  parallelLabelWidth: number;
  parallelLabelHeight: number;
}

interface DensityPreset {
  nodeWidth: number;
  labelMaxWidth: number;
  nodeNode: string;
  edgeNode: string;
  edgeEdge: string;
  betweenLayersRight: string;
  betweenLayersDown: string;
}

const DENSITY_PRESETS: Record<LayoutDensity, DensityPreset> = {
  compact: {
    nodeWidth: 252,
    labelMaxWidth: 184,
    nodeNode: '32',
    edgeNode: '20',
    edgeEdge: '16',
    betweenLayersRight: '34',
    betweenLayersDown: '44',
  },
  wide: {
    nodeWidth: 300,
    labelMaxWidth: 230,
    nodeNode: '56',
    edgeNode: '32',
    edgeEdge: '24',
    betweenLayersRight: '72',
    betweenLayersDown: '76',
  },
};

const elk = new ELK();

export const NODE_WIDTH = DENSITY_PRESETS.compact.nodeWidth;

const DEFAULT_CANVAS_FONT_FAMILY = 'system-ui, -apple-system, sans-serif';
const MAX_PREPARE_CACHE = 500;
const preparedCache = new Map<string, PreparedText>();
const preparedSegmentsCache = new Map<string, PreparedTextWithSegments>();

function canUsePretext(): boolean {
  try {
    if (typeof OffscreenCanvas !== 'undefined') return true;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      return Boolean(canvas?.getContext?.('2d'));
    }
    return false;
  } catch {
    return false;
  }
}

function resolveCanvasFontFamily(): string {
  try {
    if (typeof document !== 'undefined' && document.body && typeof getComputedStyle === 'function') {
      const computed = getComputedStyle(document.body).fontFamily?.trim();
      if (computed) return computed;
    }
  } catch {
    // Ignore DOM lookup errors in restricted environments
  }
  return DEFAULT_CANVAS_FONT_FAMILY;
}

function prepareCached(text: string, font: string): PreparedText {
  const key = `${font}\0${text}`;
  const cached = preparedCache.get(key);
  if (cached) return cached;
  if (preparedCache.size >= MAX_PREPARE_CACHE) {
    preparedCache.clear();
  }
  const prepared = prepare(text, font);
  preparedCache.set(key, prepared);
  return prepared;
}

function prepareWithSegmentsCached(text: string, font: string): PreparedTextWithSegments {
  const key = `${font}\0${text}`;
  const cached = preparedSegmentsCache.get(key);
  if (cached) return cached;
  if (preparedSegmentsCache.size >= MAX_PREPARE_CACHE) {
    preparedSegmentsCache.clear();
  }
  const prepared = prepareWithSegments(text, font);
  preparedSegmentsCache.set(key, prepared);
  return prepared;
}

/** Deterministic character-count node height fallback for non-canvas environments (e.g., Node tests). */
export function estimateNodeHeightFallback(node: DiagramNode, nodeWidth: number): number {
  const charsPerLabelLine = Math.max(20, Math.floor((nodeWidth - 36) / 8.2));
  const charsPerSummaryLine = Math.max(26, Math.floor((nodeWidth - 36) / 6.8));
  const labelLines = Math.max(1, Math.min(3, Math.ceil(node.label.length / charsPerLabelLine)));
  const summaryLines = Math.max(1, Math.min(5, Math.ceil(node.summary.length / charsPerSummaryLine)));
  const anchorHeight = node.anchor ? 22 : 0;
  return Math.max(134, 86 + labelLines * 18 + summaryLines * 16 + anchorHeight);
}

/** Measures node card height using @chenglou/pretext in browsers, falling back cleanly in Node. */
export function measureNodeHeight(node: DiagramNode, nodeWidth: number): number {
  if (!canUsePretext()) {
    return estimateNodeHeightFallback(node, nodeWidth);
  }

  try {
    const contentWidth = Math.max(80, nodeWidth - 28);
    const fontFamily = resolveCanvasFontFamily();

    const titleRes = layout(
      prepareCached(node.label || ' ', `600 13px ${fontFamily}`),
      contentWidth,
      17,
    );
    const titleHeight = Math.max(17, Math.ceil(titleRes.height));

    const summaryRes = layout(
      prepareCached(node.summary || ' ', `400 11.5px ${fontFamily}`),
      contentWidth,
      16.1,
    );
    const summaryLines = Math.max(1, Math.min(5, summaryRes.lineCount));
    const summaryHeight = Math.ceil(summaryLines * 16.1);

    // 20px padding + 4px border + 18px flex gaps + 20px kind badge row + 24px footer row + 6px buffer = 92px
    return Math.max(134, 92 + titleHeight + summaryHeight);
  } catch {
    return estimateNodeHeightFallback(node, nodeWidth);
  }
}

function buildEdgeLabelText(edge: DiagramEdge): string | undefined {
  const orderPrefix = edge.order !== undefined ? `${edge.order}. ` : '';
  const text = edge.label ? `${orderPrefix}${edge.label}` : orderPrefix.trim();
  return text || undefined;
}

/** Deterministic character-count edge label size fallback for non-canvas environments. */
export function estimateEdgeLabelSizeFallback(
  text: string,
  maxWidth: number,
): { width: number; height: number } {
  const words = text.split(/\s+/).filter(Boolean);
  const longestWordWidth = words.reduce(
    (max, word) => Math.max(max, Math.ceil(word.length * 6.8 + 18)),
    64,
  );
  const singleLineWidth = Math.ceil(text.length * 6.6 + 18);
  const width = Math.min(maxWidth, Math.max(longestWordWidth, Math.min(maxWidth, singleLineWidth)));

  const innerChars = Math.max(12, Math.floor((width - 14) / 6.5));
  let lines = 1;
  let lineLen = 0;
  for (const word of words) {
    if (word.length > innerChars) {
      if (lineLen > 0) {
        lines += 1;
        lineLen = 0;
      }
      lines += Math.ceil(word.length / innerChars) - 1;
      lineLen = word.length % innerChars || innerChars;
      continue;
    }
    const addLen = lineLen === 0 ? word.length : word.length + 1;
    if (lineLen + addLen > innerChars && lineLen > 0) {
      lines += 1;
      lineLen = word.length;
    } else {
      lineLen += addLen;
    }
  }

  return {
    width,
    height: lines * 15 + 14,
  };
}

/** Measures edge label pill box using @chenglou/pretext in browsers, falling back cleanly in Node. */
export function measureEdgeLabelSize(
  text: string,
  maxWidth: number,
): { width: number; height: number } {
  if (!canUsePretext()) {
    return estimateEdgeLabelSizeFallback(text, maxWidth);
  }

  try {
    const innerMaxWidth = Math.max(48, maxWidth - 16);
    const fontFamily = resolveCanvasFontFamily();
    const res = layoutWithLines(
      prepareWithSegmentsCached(text, `600 11px ${fontFamily}`),
      innerMaxWidth,
      15,
    );
    const longestLineWidth = res.lines.reduce((max, line) => Math.max(max, line.width), 0);
    const width = Math.min(maxWidth, Math.max(48, Math.ceil(longestLineWidth) + 18));
    const height = Math.max(24, Math.ceil(res.height) + 10);
    return { width, height };
  } catch {
    return estimateEdgeLabelSizeFallback(text, maxWidth);
  }
}

/** Computes deterministic React Flow node and edge coordinates via ELK.js with exact ELK edge routing. */
export async function layoutDiagram(
  spec: DiagramSpec,
  density: LayoutDensity = 'compact',
): Promise<{
  nodes: Node<WhiteboardNodeData>[];
  edges: Edge<WhiteboardEdgeData>[];
}> {
  const preset = DENSITY_PRESETS[density] ?? DENSITY_PRESETS.compact;
  const isVertical = spec.type === 'er';
  const direction = isVertical ? 'DOWN' : 'RIGHT';
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const validEdges = spec.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  // Track parallel edges between the same pair of nodes for smooth dragged-node fallback
  const pairTotals = new Map<string, number>();
  for (const edge of validEdges) {
    const pairKey = [edge.source, edge.target].sort().join('::');
    pairTotals.set(pairKey, (pairTotals.get(pairKey) ?? 0) + 1);
  }
  const pairSeen = new Map<string, number>();
  const parallelMeta = new Map<string, { index: number; count: number }>();
  for (const edge of validEdges) {
    const pairKey = [edge.source, edge.target].sort().join('::');
    const idx = pairSeen.get(pairKey) ?? 0;
    pairSeen.set(pairKey, idx + 1);
    parallelMeta.set(edge.id, { index: idx, count: pairTotals.get(pairKey) ?? 1 });
  }

  const pairMaxWidth = new Map<string, number>();
  const pairMaxHeight = new Map<string, number>();

  const elkEdges = validEdges.map((edge) => {
    const labelText = buildEdgeLabelText(edge);
    if (!labelText) {
      return {
        id: edge.id,
        sources: [edge.source],
        targets: [edge.target],
      };
    }
    const { width, height } = measureEdgeLabelSize(labelText, preset.labelMaxWidth);
    const pairKey = [edge.source, edge.target].sort().join('::');
    pairMaxWidth.set(pairKey, Math.max(pairMaxWidth.get(pairKey) ?? 0, width));
    pairMaxHeight.set(pairKey, Math.max(pairMaxHeight.get(pairKey) ?? 0, height));
    return {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
      labels: [{ text: labelText, width, height }],
    };
  });

  const nodeHeights = new Map<string, number>();
  for (const node of spec.nodes) {
    nodeHeights.set(node.id, measureNodeHeight(node, preset.nodeWidth));
  }

  const betweenLayers = isVertical ? preset.betweenLayersDown : preset.betweenLayersRight;

  const graph: ElkNode = {
    id: spec.id,
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.spacing.nodeNode': preset.nodeNode,
      'elk.spacing.edgeNode': preset.edgeNode,
      'elk.spacing.edgeEdge': preset.edgeEdge,
      'elk.layered.spacing.nodeNodeBetweenLayers': betweenLayers,
      'elk.layered.spacing.edgeNodeBetweenLayers': betweenLayers,
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.edgeLabels.placement': 'CENTER',
    },
    children: spec.nodes.map((node) => ({
      id: node.id,
      width: preset.nodeWidth,
      height: nodeHeights.get(node.id) ?? 140,
    })),
    edges: elkEdges,
  };

  const laidOut = await elk.layout(graph);
  const positions = new Map<string, Point>();
  for (const child of laidOut.children ?? []) {
    positions.set(child.id, {
      x: child.x ?? 0,
      y: child.y ?? 0,
    });
  }

  const laidOutEdgesById = new Map<string, ElkExtendedEdge>();
  for (const laidEdge of laidOut.edges ?? []) {
    laidOutEdgesById.set(laidEdge.id, laidEdge);
  }

  const nodes: Node<WhiteboardNodeData>[] = spec.nodes.map((node, index) => {
    const height = nodeHeights.get(node.id) ?? 140;
    const pos = positions.get(node.id) ?? {
      x: (index % 3) * (preset.nodeWidth + 60),
      y: Math.floor(index / 3) * 180,
    };
    return {
      id: node.id,
      type: 'whiteboardNode',
      position: pos,
      width: preset.nodeWidth,
      height,
      initialWidth: preset.nodeWidth,
      initialHeight: height,
      data: {
        node,
        selected: false,
        estimatedHeight: height,
        width: preset.nodeWidth,
      },
      style: {
        width: preset.nodeWidth,
        minHeight: height,
      },
    };
  });

  const edges: Edge<WhiteboardEdgeData>[] = validEdges.map((edge) => {
    const labelText = buildEdgeLabelText(edge);
    const laidEdge = laidOutEdgesById.get(edge.id);
    const section = laidEdge?.sections?.[0];
    const elkPoints: Point[] = [];
    if (section?.startPoint && section?.endPoint) {
      elkPoints.push({ x: section.startPoint.x, y: section.startPoint.y });
      for (const bend of section.bendPoints ?? []) {
        elkPoints.push({ x: bend.x, y: bend.y });
      }
      elkPoints.push({ x: section.endPoint.x, y: section.endPoint.y });
    }

    const rawLabel = laidEdge?.labels?.[0];
    const elkLabel: ElkLabelBox | undefined =
      rawLabel &&
      typeof rawLabel.x === 'number' &&
      typeof rawLabel.y === 'number' &&
      typeof rawLabel.width === 'number' &&
      typeof rawLabel.height === 'number'
        ? {
            x: rawLabel.x,
            y: rawLabel.y,
            width: rawLabel.width,
            height: rawLabel.height,
          }
        : undefined;

    const meta = parallelMeta.get(edge.id) ?? { index: 0, count: 1 };
    const pairKey = [edge.source, edge.target].sort().join('::');

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'whiteboardEdge',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
      },
      style: {
        stroke: edge.anchor ? 'var(--oc-primary, #3b82f6)' : 'var(--oc-border, #4b5563)',
        strokeWidth: edge.anchor ? 2 : 1.5,
      },
      data: {
        edge,
        labelText,
        elkPoints,
        elkLabel,
        labelMaxWidth: preset.labelMaxWidth,
        parallelIndex: meta.index,
        parallelCount: meta.count,
        parallelLabelWidth: pairMaxWidth.get(pairKey) ?? 120,
        parallelLabelHeight: pairMaxHeight.get(pairKey) ?? 36,
      },
    };
  });

  return { nodes, edges };
}

export interface SequenceParticipant {
  node: DiagramNode;
  colIndex: number;
}

export interface SequenceRow {
  edge: DiagramEdge;
  index: number;
  labelText: string;
  fromCol: number;
  toCol: number;
  isSelfCall: boolean;
  direction: 'right' | 'left' | 'self';
}

export interface SequenceLayoutModel {
  participants: SequenceParticipant[];
  rows: SequenceRow[];
}

/** Builds deterministic swimlane participants and stably ordered message rows from a DiagramSpec. */
export function buildSequenceRows(diagram: DiagramSpec): SequenceLayoutModel {
  const participants: SequenceParticipant[] = diagram.nodes.map((node, colIndex) => ({
    node,
    colIndex,
  }));
  const colById = new Map<string, number>();
  for (const p of participants) {
    colById.set(p.node.id, p.colIndex);
  }

  const validIndexed = diagram.edges
    .map((edge, rawIdx) => ({ edge, rawIdx }))
    .filter(({ edge }) => colById.has(edge.source) && colById.has(edge.target));

  validIndexed.sort((a, b) => {
    const aOrd = a.edge.order ?? Number.POSITIVE_INFINITY;
    const bOrd = b.edge.order ?? Number.POSITIVE_INFINITY;
    if (aOrd !== bOrd) return aOrd - bOrd;
    return a.rawIdx - b.rawIdx;
  });

  const rows: SequenceRow[] = validIndexed.map(({ edge }, index) => {
    const fromCol = colById.get(edge.source) ?? 0;
    const toCol = colById.get(edge.target) ?? 0;
    const isSelfCall = fromCol === toCol;
    const direction: SequenceRow['direction'] = isSelfCall
      ? 'self'
      : toCol > fromCol
        ? 'right'
        : 'left';
    const orderNum = edge.order ?? index + 1;
    const labelText = edge.label ? `${orderNum}. ${edge.label}` : t('canvas.stepLabel', { n: orderNum });
    return {
      edge,
      index,
      labelText,
      fromCol,
      toCol,
      isSelfCall,
      direction,
    };
  });

  return { participants, rows };
}
