import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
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

export interface WhiteboardEdgeData extends Record<string, unknown> {
  edge: DiagramEdge;
  labelText?: string;
  elkPoints: Point[];
  elkLabel?: ElkLabelBox;
  labelMaxWidth: number;
  parallelIndex: number;
  parallelCount: number;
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

function estimateNodeHeight(node: DiagramNode, nodeWidth: number): number {
  const charsPerLabelLine = Math.max(20, Math.floor((nodeWidth - 36) / 8.2));
  const charsPerSummaryLine = Math.max(26, Math.floor((nodeWidth - 36) / 6.8));
  const labelLines = Math.max(1, Math.min(3, Math.ceil(node.label.length / charsPerLabelLine)));
  const summaryLines = Math.max(1, Math.min(5, Math.ceil(node.summary.length / charsPerSummaryLine)));
  const anchorHeight = node.anchor ? 22 : 0;
  return Math.max(134, 86 + labelLines * 18 + summaryLines * 16 + anchorHeight);
}

function buildEdgeLabelText(edge: DiagramEdge): string | undefined {
  const orderPrefix = edge.order !== undefined ? `${edge.order}. ` : '';
  const text = edge.label ? `${orderPrefix}${edge.label}` : orderPrefix.trim();
  return text || undefined;
}

function estimateEdgeLabelSize(text: string, maxWidth: number): { width: number; height: number } {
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

  const elkEdges = validEdges.map((edge) => {
    const labelText = buildEdgeLabelText(edge);
    if (!labelText) {
      return {
        id: edge.id,
        sources: [edge.source],
        targets: [edge.target],
      };
    }
    const { width, height } = estimateEdgeLabelSize(labelText, preset.labelMaxWidth);
    return {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
      labels: [{ text: labelText, width, height }],
    };
  });

  const nodeHeights = new Map<string, number>();
  for (const node of spec.nodes) {
    nodeHeights.set(node.id, estimateNodeHeight(node, preset.nodeWidth));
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
      },
    };
  });

  return { nodes, edges };
}
