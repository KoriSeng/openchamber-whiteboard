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
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { normalizeRelPath } from '../shared/coverage.ts';
import { hasMessageKey, t, type MessageKey } from '../shared/i18n.ts';
import type {
  ChangeStatus,
  CodeAnchor,
  DiagramEdge,
  DiagramNode,
  DiagramSpec,
  NodeKind,
} from '../shared/schema.ts';
import {
  buildCurvedParallelPath,
  layoutDiagram,
  type LayoutDensity,
  type Point,
  type WhiteboardEdgeData,
  type WhiteboardNodeData,
} from './layout.ts';
import { useLocale } from './useLocale.ts';

export interface SelectionTarget {
  id: string;
  label: string;
  kind: string;
  anchor?: CodeAnchor;
}

interface DiagramCanvasProps {
  diagram: DiagramSpec | null;
  density?: LayoutDensity;
  selectedId: string | null;
  highlightedFilePath?: string | null;
  onSelectTarget: (target: SelectionTarget) => void;
  onChallengeNode?: (node: DiagramNode) => void;
}

interface CanvasCallbacks {
  onChallengeNode?: (node: DiagramNode) => void;
  onSelectTarget: (target: SelectionTarget) => void;
  selectedId: string | null;
  activeStepEdgeId: string | null;
  draggedNodeIds: Set<string>;
  highlightedFilePath: string | null;
}

const CanvasCallbacksContext = createContext<CanvasCallbacks>({
  onSelectTarget: () => {},
  selectedId: null,
  activeStepEdgeId: null,
  draggedNodeIds: new Set(),
  highlightedFilePath: null,
});

const KIND_META: Record<NodeKind, { color: string; bg: string }> = {
  service: { color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)' },
  component: { color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.14)' },
  database: { color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)' },
  actor: { color: '#f472b6', bg: 'rgba(244, 114, 182, 0.14)' },
  function: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
  entity: { color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.14)' },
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
  if (full.length <= 32) return full;

  const parts = normalized.split('/');
  if (parts.length >= 2) {
    const tail = `${parts[parts.length - 2]}/${parts[parts.length - 1]}:${anchor.startLine}`;
    if (tail.length <= 32) return `…/${tail}`;
  }
  const file = parts[parts.length - 1] ?? normalized;
  const shortFile = `${file}:${anchor.startLine}`;
  return shortFile.length <= 32 ? `…/${shortFile}` : `…${shortFile.slice(-31)}`;
}

function buildRoundedPolylinePath(rawPoints: Point[], radius = 10): string {
  const points: Point[] = [];
  for (const pt of rawPoints) {
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      points.push(pt);
    }
  }
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  if (points.length === 2) {
    return `M ${points[0]!.x} ${points[0]!.y} L ${points[1]!.x} ${points[1]!.y}`;
  }

  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const next = points[i + 1]!;
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, d1 / 2, d2 / 2);

    if (r < 0.5) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const ax = curr.x - ((curr.x - prev.x) / d1) * r;
    const ay = curr.y - ((curr.y - prev.y) / d1) * r;
    const bx = curr.x + ((next.x - curr.x) / d2) * r;
    const by = curr.y + ((next.y - curr.y) / d2) * r;
    d += ` L ${ax} ${ay} Q ${curr.x} ${curr.y} ${bx} ${by}`;
  }

  const last = points[points.length - 1]!;
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function WhiteboardNodeCard({ data }: NodeProps<Node<WhiteboardNodeData>>) {
  useLocale();
  const { node, selected, estimatedHeight, width } = data;
  const { onChallengeNode, highlightedFilePath } = useContext(CanvasCallbacksContext);
  const status: ChangeStatus = node.changeStatus ?? 'unchanged';
  const isFileHighlighted = Boolean(
    highlightedFilePath && node.anchor && normalizeRelPath(node.anchor.filePath) === highlightedFilePath,
  );
  const borderColor = selected
    ? 'var(--oc-primary, #3b82f6)'
    : isFileHighlighted
      ? 'var(--oc-info-text, #38bdf8)'
      : STATUS_COLORS[status];
  const kindInfo = KIND_META[node.kind] ?? {
    color: 'var(--oc-primary-text, #60a5fa)',
    bg: 'var(--oc-muted-surface, #242933)',
  };
  const kindKey = `nodeKind.${node.kind}`;
  const kindLabel = hasMessageKey(kindKey) ? t(kindKey) : node.kind;

  return (
    <div
      style={{
        width: `${width}px`,
        minHeight: `${estimatedHeight}px`,
        padding: '10px 12px',
        borderRadius: 'var(--oc-radius, 8px)',
        border: `2px solid ${borderColor}`,
        background: 'var(--oc-elevated, #1a1d24)',
        color: 'var(--oc-fg, #e6e8ec)',
        boxShadow: selected
          ? '0 0 0 3px rgba(59, 130, 246, 0.25)'
          : isFileHighlighted
            ? '0 0 0 3px rgba(56, 189, 248, 0.28)'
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
            fontSize: '10.5px',
            fontWeight: 600,
            padding: '2px 7px',
            borderRadius: '4px',
            background: kindInfo.bg,
            color: kindInfo.color,
          }}
        >
          {kindLabel}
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
            {t(`changeStatus.${status}` as MessageKey)}
          </span>
        )}
      </div>

      <div
        style={{
          fontWeight: 600,
          fontSize: '13px',
          lineHeight: 1.3,
          wordBreak: 'normal',
          overflowWrap: 'break-word',
        }}
      >
        {node.label}
      </div>

      <div
        style={{
          fontSize: '11.5px',
          lineHeight: 1.4,
          color: 'var(--oc-muted, #9aa3b2)',
          wordBreak: 'normal',
          overflowWrap: 'break-word',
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
          <span />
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
            title={t('canvas.askAgentTitle')}
          >
            {t('canvas.askAgent')}
          </button>
        )}
      </div>

      <Handle type="source" position={Position.Right} style={{ opacity: 0.5 }} />
    </div>
  );
}

function WhiteboardEdgeLine({
  id,
  source,
  target,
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
  useLocale();
  const { onSelectTarget, selectedId, activeStepEdgeId, draggedNodeIds, highlightedFilePath } =
    useContext(CanvasCallbacksContext);

  const endpointDragged = draggedNodeIds.has(source) || draggedNodeIds.has(target);
  const elkPoints = data?.elkPoints ?? [];
  const elkLabel = data?.elkLabel;
  const labelMaxWidth = data?.labelMaxWidth ?? 184;

  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (!endpointDragged && elkPoints.length >= 2) {
    edgePath = buildRoundedPolylinePath(elkPoints, 10);
    if (elkLabel) {
      labelX = elkLabel.x + elkLabel.width / 2;
      labelY = elkLabel.y + elkLabel.height / 2;
    } else {
      const mid = elkPoints[Math.floor(elkPoints.length / 2)]!;
      labelX = mid.x;
      labelY = mid.y;
    }
  } else if ((data?.parallelCount ?? 1) > 1) {
    const curved = buildCurvedParallelPath(
      sourceX,
      sourceY,
      targetX,
      targetY,
      source,
      target,
      data?.parallelIndex ?? 0,
      data?.parallelCount ?? 1,
      data?.parallelLabelWidth ?? 140,
      data?.parallelLabelHeight ?? 44,
    );
    edgePath = curved.path;
    labelX = curved.labelX;
    labelY = curved.labelY;
  } else {
    const [smoothPath, sx, sy] = getSmoothStepPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
      sourcePosition,
      targetPosition,
      borderRadius: 12,
    });
    edgePath = smoothPath;
    labelX = sx;
    labelY = sy;
  }

  const edgeItem = data?.edge;
  const labelText = data?.labelText;
  const isFileHighlighted = Boolean(
    highlightedFilePath &&
      edgeItem?.anchor &&
      normalizeRelPath(edgeItem.anchor.filePath) === highlightedFilePath,
  );
  const isHighlighted = Boolean(
    edgeItem &&
      (edgeItem.id === selectedId || edgeItem.id === activeStepEdgeId || isFileHighlighted),
  );

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke:
            edgeItem?.id === selectedId || edgeItem?.id === activeStepEdgeId
              ? 'var(--oc-primary, #3b82f6)'
              : isFileHighlighted
                ? 'var(--oc-info-text, #38bdf8)'
                : style?.stroke ?? 'var(--oc-border, #4b5563)',
          strokeWidth: isHighlighted ? 2.8 : style?.strokeWidth ?? 1.5,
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
              maxWidth: `${labelMaxWidth}px`,
              whiteSpace: 'normal',
              wordBreak: 'normal',
              overflowWrap: 'break-word',
              textAlign: 'center',
              padding: '3px 7px',
              borderRadius: '5px',
              border: isHighlighted
                ? '1px solid var(--oc-primary, #3b82f6)'
                : '1px solid var(--oc-border, #2b303a)',
              background: isHighlighted
                ? 'var(--oc-selection, rgba(59, 130, 246, 0.24))'
                : 'var(--oc-elevated, #1a1d24)',
              color: edgeItem?.anchor || isHighlighted
                ? 'var(--oc-primary-text, #60a5fa)'
                : 'var(--oc-fg, #e6e8ec)',
              fontSize: '11px',
              fontWeight: isHighlighted ? 600 : 500,
              lineHeight: 1.3,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
              zIndex: isHighlighted ? 15 : 10,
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

function ViewportController({
  diagramId,
  layoutVersion,
  focusNodeIds,
}: {
  diagramId: string;
  layoutVersion: number;
  focusNodeIds: string[] | null;
}) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    if (layoutVersion === 0) return;
    const raf = requestAnimationFrame(() => {
      void fitView({ padding: 0.14, maxZoom: 1.05, duration: 220 });
    });
    return () => cancelAnimationFrame(raf);
  }, [diagramId, layoutVersion, fitView]);

  useEffect(() => {
    if (!focusNodeIds || focusNodeIds.length === 0) return;
    const raf = requestAnimationFrame(() => {
      void fitView({
        nodes: focusNodeIds.map((id) => ({ id })),
        padding: 0.45,
        maxZoom: 1.1,
        duration: 280,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [focusNodeIds, fitView]);

  return null;
}

const NODE_TYPES = {
  whiteboardNode: WhiteboardNodeCard,
};

const EDGE_TYPES = {
  whiteboardEdge: WhiteboardEdgeLine,
};

export function DiagramCanvas({
  diagram,
  density = 'compact',
  selectedId,
  highlightedFilePath = null,
  onSelectTarget,
  onChallengeNode,
}: DiagramCanvasProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<WhiteboardNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<WhiteboardEdgeData>>([]);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [focusNodeIds, setFocusNodeIds] = useState<string[] | null>(null);
  const [draggedNodeIds, setDraggedNodeIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setStepIndex(null);
    setFocusNodeIds(null);
  }, [diagram?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!diagram) {
      setNodes([]);
      setEdges([]);
      setDraggedNodeIds(new Set());
      setLayoutError(null);
      return;
    }

    setLayoutError(null);
    void layoutDiagram(diagram, density)
      .then((result) => {
        if (!cancelled) {
          setDraggedNodeIds(new Set());
          setNodes(result.nodes);
          setEdges(result.edges);
          setLayoutVersion((v) => v + 1);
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
  }, [diagram, density, setNodes, setEdges]);

  const orderedSteps = useMemo<DiagramEdge[]>(() => {
    if (!diagram) return [];
    const numbered = diagram.edges
      .filter((e) => e.order !== undefined)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (numbered.length > 0) return numbered;
    return diagram.type === 'sequence' ? diagram.edges : [];
  }, [diagram]);

  const activeStepEdge = stepIndex !== null ? orderedSteps[stepIndex] ?? null : null;

  const activateStep = (nextIdx: number) => {
    if (!diagram) return;
    const edge = orderedSteps[nextIdx];
    if (!edge) return;
    setStepIndex(nextIdx);
    setFocusNodeIds([edge.source, edge.target]);

    const sourceNode = diagram.nodes.find((n) => n.id === edge.source);
    const targetNode = diagram.nodes.find((n) => n.id === edge.target);
    const anchor = edge.anchor ?? targetNode?.anchor ?? sourceNode?.anchor;
    onSelectTarget({
      id: edge.id,
      label: edge.label ?? `${sourceNode?.label ?? edge.source} → ${targetNode?.label ?? edge.target}`,
      kind: 'edge',
      anchor,
    });
  };

  const resetSteps = () => {
    setStepIndex(null);
    setFocusNodeIds(null);
    setLayoutVersion((v) => v + 1);
  };

  const renderedNodes = useMemo(
    () =>
      nodes.map((item) => ({
        ...item,
        data: {
          ...item.data,
          selected:
            item.id === selectedId ||
            (activeStepEdge !== null &&
              (item.id === activeStepEdge.source || item.id === activeStepEdge.target)),
        },
      })),
    [nodes, selectedId, activeStepEdge],
  );

  const normalizedHighlightedPath = useMemo(
    () => (highlightedFilePath ? normalizeRelPath(highlightedFilePath) : null),
    [highlightedFilePath],
  );

  const callbacksValue = useMemo<CanvasCallbacks>(
    () => ({
      onChallengeNode,
      onSelectTarget,
      selectedId,
      activeStepEdgeId: activeStepEdge?.id ?? null,
      draggedNodeIds,
      highlightedFilePath: normalizedHighlightedPath,
    }),
    [
      onChallengeNode,
      onSelectTarget,
      selectedId,
      activeStepEdge,
      draggedNodeIds,
      normalizedHighlightedPath,
    ],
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
        {t('canvas.noDiagrams')}
      </div>
    );
  }

  if (layoutError) {
    return (
      <div style={{ padding: '16px', color: 'var(--oc-error-text, #ff8a80)', fontSize: '13px' }}>
        {t('canvas.layoutFailed', { message: layoutError })}
      </div>
    );
  }

  return (
    <CanvasCallbacksContext.Provider value={callbacksValue}>
      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
        <ReactFlow
          nodes={renderedNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStart={(_ev, rfNode) => {
            setDraggedNodeIds((prev) => {
              if (prev.has(rfNode.id)) return prev;
              const next = new Set(prev);
              next.add(rfNode.id);
              return next;
            });
          }}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.14, maxZoom: 1.05 }}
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
          <ViewportController
            diagramId={diagram.id}
            layoutVersion={layoutVersion}
            focusNodeIds={focusNodeIds}
          />
          <Background gap={18} size={1} color="var(--oc-border, #2b303a)" />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            bgColor="var(--oc-bg, #111317)"
            maskColor="rgba(0, 0, 0, 0.55)"
            maskStrokeColor="var(--oc-primary, #3b82f6)"
            maskStrokeWidth={2}
            nodeStrokeColor="#cbd5e1"
            nodeStrokeWidth={2}
            nodeBorderRadius={4}
            nodeColor={(n) => {
              const status = (n.data as WhiteboardNodeData | undefined)?.node?.changeStatus;
              if (status === 'added') return '#22c55e';
              if (status === 'modified') return '#f59e0b';
              if (status === 'deleted') return '#ef4444';
              return '#94a3b8';
            }}
            style={{
              background: 'var(--oc-bg, #111317)',
              border: '1px solid var(--oc-border, #2b303a)',
            }}
          />
        </ReactFlow>

        {orderedSteps.length > 0 && (
          <div
            style={{
              position: 'absolute',
              bottom: '14px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 20,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 10px',
              borderRadius: '999px',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.45)',
              fontSize: '12px',
              maxWidth: '80%',
            }}
          >
            <button
              type="button"
              onClick={() =>
                activateStep(
                  stepIndex === null ? 0 : Math.max(0, stepIndex - 1),
                )
              }
              disabled={stepIndex === 0}
              style={{
                padding: '3px 8px',
                borderRadius: '999px',
                border: '1px solid var(--oc-border, #2b303a)',
                background: 'transparent',
                color: stepIndex === 0 ? 'var(--oc-muted, #6b7280)' : 'var(--oc-fg, #e6e8ec)',
                cursor: stepIndex === 0 ? 'not-allowed' : 'pointer',
                fontSize: '11px',
              }}
            >
              {t('canvas.prev')}
            </button>

            <span
              style={{
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '240px',
              }}
              title={activeStepEdge?.label ?? undefined}
            >
              {stepIndex === null
                ? t('canvas.walkthroughSteps', { count: orderedSteps.length })
                : activeStepEdge?.label
                  ? t('canvas.stepProgressLabel', {
                      index: stepIndex + 1,
                      total: orderedSteps.length,
                      label: activeStepEdge.label,
                    })
                  : t('canvas.stepProgress', {
                      index: stepIndex + 1,
                      total: orderedSteps.length,
                    })}
            </span>

            <button
              type="button"
              onClick={() =>
                activateStep(
                  stepIndex === null ? 0 : Math.min(orderedSteps.length - 1, stepIndex + 1),
                )
              }
              disabled={stepIndex === orderedSteps.length - 1}
              style={{
                padding: '3px 8px',
                borderRadius: '999px',
                border: '1px solid var(--oc-primary, #3b82f6)',
                background: 'var(--oc-primary, #3b82f6)',
                color: 'var(--oc-primary-fg, #ffffff)',
                cursor: stepIndex === orderedSteps.length - 1 ? 'not-allowed' : 'pointer',
                fontSize: '11px',
                fontWeight: 500,
                opacity: stepIndex === orderedSteps.length - 1 ? 0.5 : 1,
              }}
            >
              {stepIndex === null ? t('canvas.start') : t('canvas.next')}
            </button>

            {stepIndex !== null && (
              <button
                type="button"
                onClick={resetSteps}
                style={{
                  padding: '3px 7px',
                  borderRadius: '999px',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'transparent',
                  color: 'var(--oc-muted, #9aa3b2)',
                  cursor: 'pointer',
                  fontSize: '11px',
                }}
              >
                {t('canvas.reset')}
              </button>
            )}
          </div>
        )}
      </div>
    </CanvasCallbacksContext.Provider>
  );
}
