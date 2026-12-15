import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import type {
  ChangeStatus,
  CodeAnchor,
  DiagramNode,
  DiagramSpec,
  NodeKind,
} from '../shared/schema.ts';
import {
  layoutDiagram,
  NODE_WIDTH,
  type WhiteboardEdgeData,
  type WhiteboardNodeData,
} from './layout.ts';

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
  onChallengeNode?: (node: DiagramNode) => void;
}

interface CanvasCallbacks {
  onChallengeNode?: (node: DiagramNode) => void;
  onSelectTarget: (target: SelectionTarget) => void;
  selectedId: string | null;
}

const CanvasCallbacksContext = createContext<CanvasCallbacks>({
  onSelectTarget: () => {},
  selectedId: null,
});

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

function formatAnchorPath(anchor: CodeAnchor): string {
  const normalized = anchor.filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  const full = `${normalized}:${anchor.startLine}`;
  if (full.length <= 34) return full;

  const parts = normalized.split('/');
  if (parts.length >= 2) {
    const tail = `${parts[parts.length - 2]}/${parts[parts.length - 1]}:${anchor.startLine}`;
    if (tail.length <= 34) return `…/${tail}`;
  }
  const file = parts[parts.length - 1] ?? normalized;
  const shortFile = `${file}:${anchor.startLine}`;
  return shortFile.length <= 34 ? `…/${shortFile}` : `…${shortFile.slice(-33)}`;
}

function WhiteboardNodeCard({ data }: NodeProps<Node<WhiteboardNodeData>>) {
  const { node, selected, estimatedHeight } = data;
  const { onChallengeNode } = useContext(CanvasCallbacksContext);
  const status: ChangeStatus = node.changeStatus ?? 'unchanged';
  const borderColor = selected ? 'var(--oc-primary, #3b82f6)' : STATUS_COLORS[status];

  return (
    <div
      style={{
        width: `${NODE_WIDTH}px`,
        minHeight: `${estimatedHeight}px`,
        padding: '10px 12px',
        borderRadius: 'var(--oc-radius, 8px)',
        border: `2px solid ${borderColor}`,
        background: 'var(--oc-elevated, #1a1d24)',
        color: 'var(--oc-fg, #e6e8ec)',
        boxShadow: selected
          ? '0 0 0 3px rgba(59, 130, 246, 0.25)'
          : '0 2px 10px rgba(0, 0, 0, 0.28)',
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

      <div
        style={{
          fontWeight: 600,
          fontSize: '13px',
          lineHeight: 1.3,
          wordBreak: 'break-word',
        }}
      >
        {node.label}
      </div>

      <div
        style={{
          fontSize: '11.5px',
          lineHeight: 1.4,
          color: 'var(--oc-muted, #9aa3b2)',
          wordBreak: 'break-word',
          display: '-webkit-box',
          WebkitLineClamp: 5,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
        title={node.summary}
      >
        {node.summary}
      </div>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        {node.anchor ? (
          <span
            style={{
              fontFamily: 'var(--oc-mono, monospace)',
              fontSize: '10px',
              color: 'var(--oc-primary-text, #60a5fa)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
            title={`${node.anchor.filePath}:${node.anchor.startLine}`}
          >
            {formatAnchorPath(node.anchor)}
          </span>
        ) : (
          <span style={{ fontSize: '10px', color: 'var(--oc-subtle, #6b7280)' }}>Unanchored</span>
        )}

        {onChallengeNode && (
          <button
            type="button"
            className="nodrag nopan"
            onClick={(e) => {
              e.stopPropagation();
              onChallengeNode(node);
            }}
            style={{
              flexShrink: 0,
              padding: '2px 7px',
              borderRadius: '4px',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-muted-surface, #242933)',
              color: 'var(--oc-fg, #e6e8ec)',
              fontSize: '10px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
            title="Ask OpenCode agent about this node"
          >
            Ask Agent
          </button>
        )}
      </div>

      <Handle type="source" position={Position.Right} style={{ opacity: 0.5 }} />
    </div>
  );
}

function WhiteboardEdgeLine({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps<Edge<WhiteboardEdgeData>>) {
  const { onSelectTarget, selectedId } = useContext(CanvasCallbacksContext);
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 12,
  });

  const edgeItem = data?.edge;
  const labelText = data?.labelText;
  const isSelected = Boolean(edgeItem && edgeItem.id === selectedId);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: isSelected
            ? 'var(--oc-primary, #3b82f6)'
            : style?.stroke ?? 'var(--oc-border, #4b5563)',
          strokeWidth: isSelected ? 2.5 : style?.strokeWidth ?? 1.5,
        }}
      />
      {labelText && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            onClick={(e) => {
              e.stopPropagation();
              if (!edgeItem) return;
              onSelectTarget({
                id: edgeItem.id,
                label: edgeItem.label ?? `${edgeItem.source} → ${edgeItem.target}`,
                kind: 'edge',
                anchor: edgeItem.anchor,
              });
            }}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              maxWidth: '170px',
              whiteSpace: 'normal',
              wordBreak: 'break-word',
              textAlign: 'center',
              padding: '3px 7px',
              borderRadius: '5px',
              border: isSelected
                ? '1px solid var(--oc-primary, #3b82f6)'
                : '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              color: edgeItem?.anchor
                ? 'var(--oc-primary-text, #60a5fa)'
                : 'var(--oc-fg, #e6e8ec)',
              fontSize: '11px',
              fontWeight: 500,
              lineHeight: 1.25,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
              zIndex: 10,
              pointerEvents: 'all',
              cursor: edgeItem?.anchor ? 'pointer' : 'default',
            }}
            title={
              edgeItem?.anchor
                ? `${labelText} (${edgeItem.anchor.filePath}:${edgeItem.anchor.startLine})`
                : labelText
            }
          >
            {labelText}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const NODE_TYPES = {
  whiteboardNode: WhiteboardNodeCard,
};

const EDGE_TYPES = {
  whiteboardEdge: WhiteboardEdgeLine,
};

export function DiagramCanvas({
  diagram,
  selectedId,
  onSelectTarget,
  onChallengeNode,
}: DiagramCanvasProps) {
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

  const callbacksValue = useMemo<CanvasCallbacks>(
    () => ({ onChallengeNode, onSelectTarget, selectedId }),
    [onChallengeNode, onSelectTarget, selectedId],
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
    <CanvasCallbacksContext.Provider value={callbacksValue}>
      <div style={{ width: '100%', height: '100%' }}>
        <ReactFlow
          nodes={renderedNodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.16, maxZoom: 1.05 }}
          minZoom={0.2}
          maxZoom={2}
          nodesDraggable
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
            bgColor="var(--oc-elevated, #1a1d24)"
            maskColor="rgba(0, 0, 0, 0.45)"
            nodeColor={(n) => {
              const status = (n.data as WhiteboardNodeData | undefined)?.node?.changeStatus;
              if (status === 'added') return '#22c55e';
              if (status === 'modified') return '#f59e0b';
              if (status === 'deleted') return '#ef4444';
              return '#4b5563';
            }}
            style={{
              background: 'var(--oc-elevated, #1a1d24)',
              border: '1px solid var(--oc-border, #2b303a)',
            }}
          />
        </ReactFlow>
      </div>
    </CanvasCallbacksContext.Provider>
  );
}
