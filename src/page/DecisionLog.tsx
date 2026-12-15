import React, { useMemo, useState } from 'react';
import type { CodeAnchor, DecisionEntry } from '../shared/schema.ts';

type AutonomyFilter = 'all' | 'agent-autonomous' | 'user-directed';

interface DecisionLogProps {
  decisions: DecisionEntry[];
  onInspectAnchor: (anchor: CodeAnchor, label: string) => void;
  onChallengeDecision: (decision: DecisionEntry) => void;
}

export function DecisionLog({
  decisions,
  onInspectAnchor,
  onChallengeDecision,
}: DecisionLogProps) {
  const [filter, setFilter] = useState<AutonomyFilter>('all');

  const counts = useMemo(() => {
    let autonomous = 0;
    let directed = 0;
    for (const d of decisions) {
      if (d.autonomy === 'agent-autonomous') autonomous += 1;
      else directed += 1;
    }
    return { all: decisions.length, autonomous, directed };
  }, [decisions]);

  const visible = useMemo(() => {
    if (filter === 'all') return decisions;
    return decisions.filter((d) => d.autonomy === filter);
  }, [decisions, filter]);

  const pills: Array<{ id: AutonomyFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'agent-autonomous', label: 'Agent-Autonomous', count: counts.autonomous },
    { id: 'user-directed', label: 'User-Directed', count: counts.directed },
  ];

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
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
        {pills.map((pill) => {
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
                  ? '1px solid var(--oc-primary, #3b82f6)'
                  : '1px solid var(--oc-border, #2b303a)',
                background: active ? 'var(--oc-selection, rgba(59,130,246,0.18))' : 'transparent',
                color: active ? 'var(--oc-primary-text, #60a5fa)' : 'var(--oc-muted, #9aa3b2)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: active ? 600 : 500,
              }}
            >
              {pill.label} ({pill.count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 && (
        <div
          style={{
            padding: '14px',
            borderRadius: 'var(--oc-radius, 6px)',
            border: '1px dashed var(--oc-border, #2b303a)',
            color: 'var(--oc-muted, #8e96a4)',
            fontSize: '12px',
            lineHeight: 1.5,
          }}
        >
          {decisions.length === 0
            ? 'No decisions logged for this review yet. Known limitation: Quick Draft (Small Model) only reads git diff and cannot capture decisions. Run "Review in Chat" in the coding session or enable Settings → Decisions: Live Loop so the agent records autonomous vs user-directed choices via whiteboard_add_decision.'
            : 'No decisions match this filter.'}
        </div>
      )}

      {visible.map((decision) => {
        const isAutonomous = decision.autonomy === 'agent-autonomous';
        return (
          <div
            key={decision.id}
            style={{
              padding: '12px',
              borderRadius: 'var(--oc-radius, 6px)',
              border: '1px solid var(--oc-border, #2b303a)',
              background: 'var(--oc-elevated, #1a1d24)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div style={{ fontWeight: 600, fontSize: '13px', lineHeight: 1.3 }}>
                {decision.title}
              </div>
              <span
                style={{
                  flexShrink: 0,
                  padding: '2px 7px',
                  borderRadius: '999px',
                  fontSize: '10px',
                  fontWeight: 600,
                  background: isAutonomous
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'var(--oc-muted-surface, #242933)',
                  color: isAutonomous
                    ? 'var(--oc-warning-text, #fbbf24)'
                    : 'var(--oc-info-text, #38bdf8)',
                }}
              >
                {decision.autonomy}
              </span>
            </div>

            <div style={{ fontSize: '12px', lineHeight: 1.45, color: 'var(--oc-fg, #e6e8ec)' }}>
              {decision.rationale}
            </div>

            {decision.alternativesConsidered && decision.alternativesConsidered.length > 0 && (
              <div style={{ fontSize: '11.5px', color: 'var(--oc-muted, #9aa3b2)' }}>
                <div style={{ fontWeight: 600, marginBottom: '4px' }}>Alternatives considered:</div>
                <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {decision.alternativesConsidered.map((alt, idx) => (
                    <li key={idx}>{alt}</li>
                  ))}
                </ul>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                paddingTop: '4px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {decision.anchors.map((anchor, idx) => (
                  <button
                    key={`${anchor.filePath}:${anchor.startLine}:${idx}`}
                    type="button"
                    onClick={() => onInspectAnchor(anchor, decision.title)}
                    style={{
                      padding: '3px 7px',
                      borderRadius: '4px',
                      border: '1px solid var(--oc-border, #2b303a)',
                      background: 'var(--oc-bg, #111317)',
                      color: 'var(--oc-primary-text, #60a5fa)',
                      fontFamily: 'var(--oc-mono, monospace)',
                      fontSize: '10.5px',
                      cursor: 'pointer',
                    }}
                    title={
                      anchor.symbol
                        ? `${anchor.filePath}:${anchor.startLine} (${anchor.symbol})`
                        : `${anchor.filePath}:${anchor.startLine}`
                    }
                  >
                    {anchor.filePath}:{anchor.startLine}
                    {anchor.symbol ? ` · ${anchor.symbol}` : ''}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onChallengeDecision(decision)}
                style={{
                  padding: '4px 9px',
                  borderRadius: 'var(--oc-radius, 6px)',
                  border: '1px solid var(--oc-border, #2b303a)',
                  background: 'var(--oc-muted-surface, #242933)',
                  color: 'var(--oc-fg, #e6e8ec)',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontWeight: 500,
                }}
              >
                Ask Agent About This
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
