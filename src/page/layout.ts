import ELK from 'elkjs/lib/elk.bundled.js';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { DiagramEdge, DiagramNode, DiagramSpec } from '../shared/schema.ts';

export interface WhiteboardNodeData extends Record<string, unknown> {
  node: DiagramNode;
  selected: boolean;
  estimatedHeight: number;
}

export interface WhiteboardEdgeData extends Record<string, unknown> {
  edge: DiagramEdge;
  labelText?: string;
}

const elk = new ELK();

export const NODE_WIDTH = 292;

function estimateNodeHeight(node: DiagramNode): number {
  const labelLines = Math.max(1, Math.min(3, Math.ceil(node.label.length / 28)));
  const summaryLines = Math.max(1, Math.min(5, Math.ceil(node.summary.length / 36)));
  const anchorHeight = node.anchor ? 22 : 0;
  return Math.max(138, 88 + labelLines * 18 + summaryLines * 16 + anchorHeight);
}

function buildEdgeLabelText(edge: DiagramEdge): string | undefined {
  const orderPrefix = edge.order !== undefined ? `${edge.order}. ` : '';
  const text = edge.label ? `${orderPrefix}${edge.label}` : orderPrefix.trim();
  return text || undefined;
}

/** Computes deterministic React Flow node and edge coordinates via ELK.js with readable label spacing. */
export async function layoutDiagram(spec: DiagramSpec): Promise<{
  nodes: Node<WhiteboardNodeData>[];
  edges: Edge<WhiteboardEdgeData>[];
}> {
  const isVertical = spec.type === 'er';
  const direction = isVertical ? 'DOWN' : 'RIGHT';
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const validEdges = spec.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  let maxLabelWidth = 96;
  const elkEdges = validEdges.map((edge) => {
    const labelText = buildEdgeLabelText(edge);
    if (!labelText) {
      return {
        id: edge.id,
        sources: [edge.source],
        targets: [edge.target],
      };
    }
    const width = Math.min(180, Math.max(72, Math.round(labelText.length * 7.2 + 20)));
    const height = labelText.length > 24 ? 40 : 26;
    if (width > maxLabelWidth) maxLabelWidth = width;
    return {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
      labels: [{ text: labelText, width, height }],
    };
  });

  const nodeHeights = new Map<string, number>();
  for (const node of spec.nodes) {
    nodeHeights.set(node.id, estimateNodeHeight(node));
  }

  const betweenLayers = isVertical ? 120 : Math.max(180, maxLabelWidth + 56);

  const graph = {
    id: spec.id,
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.spacing.nodeNode': '64',
      'elk.spacing.edgeNode': '40',
      'elk.spacing.edgeEdge': '28',
      'elk.layered.spacing.nodeNodeBetweenLayers': String(betweenLayers),
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.edgeLabels.placement': 'CENTER',
    },
    children: spec.nodes.map((node) => ({
      id: node.id,
      width: NODE_WIDTH,
      height: nodeHeights.get(node.id) ?? 144,
    })),
    edges: elkEdges,
  };

  const laidOut = await elk.layout(graph);
  const positions = new Map<string, { x: number; y: number }>();
  for (const child of laidOut.children ?? []) {
    positions.set(child.id, {
      x: child.x ?? 0,
      y: child.y ?? 0,
    });
  }

  const nodes: Node<WhiteboardNodeData>[] = spec.nodes.map((node, index) => {
    const height = nodeHeights.get(node.id) ?? 144;
    const pos = positions.get(node.id) ?? { x: (index % 3) * 360, y: Math.floor(index / 3) * 200 };
    return {
      id: node.id,
      type: 'whiteboardNode',
      position: pos,
      width: NODE_WIDTH,
      height,
      initialWidth: NODE_WIDTH,
      initialHeight: height,
      data: {
        node,
        selected: false,
        estimatedHeight: height,
      },
      style: {
        width: NODE_WIDTH,
        minHeight: height,
      },
    };
  });

  const edges: Edge<WhiteboardEdgeData>[] = validEdges.map((edge) => {
    const labelText = buildEdgeLabelText(edge);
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
      },
    };
  });

  return { nodes, edges };
}
