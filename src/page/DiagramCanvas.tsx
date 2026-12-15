import React, { useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import type { ChangeStatus, CodeAnchor, DiagramSpec, NodeKind } from '../shared/schema.ts';
import { layoutDiagram, type WhiteboardEdgeData, type WhiteboardNodeData } from './layout.ts';

export interface SelectionTarget {
  id: string;
  label: string;
  kind: string;
  anchor?: CodeAnchor;
}

interface DiagramCanvasProps {
  diagram: DiagramSpec | null;
  selectedId: string | null;
  onSelectTarget: (target: SelectionTarget) => void;
}

const KIND_LABELS: Record<NodeKind, string> = {
  service: 'SVC',
  component: 'CMP',
  database: 'DB',
  actor: 'ACT',
  function: 'FN',
  entity: 'ENT',
};

const STATUS_COLORS: Record<ChangeStatus, string> = {
  added: 'var(--oc-success, #22c55e)',
  modified: 'var(--oc-warning, #f59e0b)',
  deleted: 'var(--oc-error, #ef4444)',
  unchanged: 'var(--oc-border, #2b303a)',
};

function WhiteboardNodeCard({ data }: NodeProps<Node<WhiteboardNodeData>>) {
  const { node, selected } = data;
  const status: ChangeStatus = node.changeStatus ?? 'unchanged';
  const borderColor = selected
    ? 'var(--oc-primary, #3b82f6)'
    : STATUS_COLORS[status];

  return (
    <div
      style={{
        width: '260px',
        minHeight: '104px',
        padding: '10px 12px',
        borderRadius: 'var(--oc-radius, 8px)',
        border: `2px solid ${borderColor}`,
        background: 'var(--oc-elevated, #1a1d24)',
        color: 'var(--oc-fg, #e6e8ec)',
        boxShadow: selected
          ? '0 0 0 3px rgba(59, 130, 246, 0.25)'
          : '0 2px 8px rgba(0, 0, 0, 0.28)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        cursor: 'pointer',
      }}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0.5 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
        <span
          style={{
            fontFamily: 'var(--oc-mono, monospace)',
            fontSize: '10px',
            fontWeight: 700,
            padding: '2px 5px',
            borderRadius: '4px',
            background: 'var(--oc-muted-surface, #242933)',
            color: 'var(--oc-primary-text, #60a5fa)',
          }}
        >
          {KIND_LABELS[node.kind] ?? node.kind.toUpperCase()}
        </span>
        {node.changeStatus && node.changeStatus !== 'unchanged' && (
          <span
            style={{
              fontSize: '10px',
              fontWeight: 600,
              textTransform: 'uppercase',
              color: STATUS_COLORS[status],
            }}
          >
            {node.changeStatus}
          </span>
        )}
      </div>
      <div style={{ fontWeight: 600, fontSize: '13px', lineHeight: 1.25 }}>{node.label}</div>
      <div
        style={{
          fontSize: '11px',
          lineHeight: 1.35,
          color: 'var(--oc-muted, #9aa3b2)',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
        title={node.summary}
      >
        {node.summary}
      </div>
      {node.anchor && (
        <div
          style={{
            marginTop: 'auto',
            fontFamily: 'var(--oc-mono, monospace)',
            fontSize: '10px',
            color: 'var(--oc-primary-text, #60a5fa)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={`${node.anchor.filePath}:${node.anchor.startLine}`}
        >
          {node.anchor.filePath}:{node.anchor.startLine}
        </div>
      )}
      <Handle type="source" position={Position.Right} style={{ opacity: 0.5 }} />
    </div>
  );
}

const NODE_TYPES = {
  whiteboardNode: WhiteboardNodeCard,
};

export function DiagramCanvas({ diagram, selectedId, onSelectTarget }: DiagramCanvasProps) {
  const [nodes, setNodes] = useState<Node<WhiteboardNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge<WhiteboardEdgeData>[]>([]);
  const [layoutError, setLayoutError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!diagram) {
      setNodes([]);
      setEdges([]);
      setLayoutError(null);
      return;
    }

    setLayoutError(null);
    void layoutDiagram(diagram)
      .then((result) => {
        if (!cancelled) {
          setNodes(result.nodes);
          setEdges(result.edges);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLayoutError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [diagram]);

  const renderedNodes = useMemo(
    () =>
      nodes.map((item) => ({
        ...item,
        data: {
          ...item.data,
          selected: item.id === selectedId,
        },
      })),
    [nodes, selectedId],
  );

  if (!diagram) {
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
        This review has no diagrams yet.
      </div>
    );
  }

  if (layoutError) {
    return (
      <div style={{ padding: '16px', color: 'var(--oc-error-text, #ff8a80)', fontSize: '13px' }}>
        Failed to lay out diagram: {layoutError}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <ReactFlow
        nodes={renderedNodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        onNodeClick={(_ev, rfNode) => {
          const item = rfNode.data.node;
          onSelectTarget({
            id: item.id,
            label: item.label,
            kind: item.kind,
            anchor: item.anchor,
          });
        }}
        onEdgeClick={(_ev, rfEdge) => {
          const item = rfEdge.data?.edge;
          if (!item) return;
          onSelectTarget({
            id: item.id,
            label: item.label ?? `${item.source} → ${item.target}`,
            kind: 'edge',
            anchor: item.anchor,
          });
        }}
      >
        <Background gap={18} size={1} color="var(--oc-border, #2b303a)" />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          style={{
            background: 'var(--oc-elevated, #1a1d24)',
            border: '1px solid var(--oc-border, #2b303a)',
          }}
        />
      </ReactFlow>
    </div>
  );
}
