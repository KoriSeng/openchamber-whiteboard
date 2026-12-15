import ELK from 'elkjs/lib/elk.bundled.js';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { DiagramEdge, DiagramNode, DiagramSpec } from '../shared/schema.ts';

export interface WhiteboardNodeData extends Record<string, unknown> {
  node: DiagramNode;
  selected: boolean;
}

export interface WhiteboardEdgeData extends Record<string, unknown> {
  edge: DiagramEdge;
}

const elk = new ELK();

const NODE_WIDTH = 260;
const NODE_HEIGHT = 108;

/** Computes deterministic React Flow node and edge coordinates via ELK.js. */
export async function layoutDiagram(spec: DiagramSpec): Promise<{
  nodes: Node<WhiteboardNodeData>[];
  edges: Edge<WhiteboardEdgeData>[];
}> {
  const direction = spec.type === 'er' ? 'DOWN' : 'RIGHT';
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const validEdges = spec.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  const graph = {
    id: spec.id,
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.spacing.nodeNode': '48',
      'elk.layered.spacing.nodeNodeBetweenLayers': '88',
      'elk.edgeRouting': 'ORTHOGONAL',
    },
    children: spec.nodes.map((node) => ({
      id: node.id,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    })),
    edges: validEdges.map((edge) => ({
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
    })),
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
    const pos = positions.get(node.id) ?? { x: (index % 3) * 300, y: Math.floor(index / 3) * 150 };
    return {
      id: node.id,
      type: 'whiteboardNode',
      position: pos,
      data: {
        node,
        selected: false,
      },
      style: {
        width: NODE_WIDTH,
      },
    };
  });

  const edges: Edge<WhiteboardEdgeData>[] = validEdges.map((edge) => {
    const orderPrefix = edge.order !== undefined ? `${edge.order}. ` : '';
    const labelText = edge.label ? `${orderPrefix}${edge.label}` : orderPrefix.trim() || undefined;

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: labelText,
      type: 'smoothstep',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
      },
      labelStyle: {
        fill: 'var(--oc-fg, #e6e8ec)',
        fontSize: 11,
        fontWeight: 500,
      },
      labelBgStyle: {
        fill: 'var(--oc-elevated, #1a1d24)',
        fillOpacity: 0.92,
      },
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 4,
      style: {
        stroke: edge.anchor ? 'var(--oc-primary, #3b82f6)' : 'var(--oc-border, #4b5563)',
        strokeWidth: edge.anchor ? 2 : 1.5,
      },
      data: { edge },
    };
  });

  return { nodes, edges };
}
