import { matchesLensPath } from './coverage.ts';
import { translate, type Locale, type MessageKey } from './i18n.ts';
import type {
  ClassifiedFileDiff,
  CodeAnchor,
  DiagramSpec,
  WhiteboardReview,
} from './schema.ts';

function sanitizeMermaidId(raw: string, index: number, idMap: Map<string, string>): string {
  const existing = idMap.get(raw);
  if (existing) return existing;
  const cleaned = raw.replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+/, '');
  let candidate = cleaned ? `n_${cleaned}` : `n_${index}`;
  const used = new Set(idMap.values());
  if (used.has(candidate)) {
    candidate = `${candidate}_${index}`;
  }
  idMap.set(raw, candidate);
  return candidate;
}

function escapeMermaidText(text: string): string {
  return text.replace(/"/g, "'").replace(/\r?\n/g, ' ').replace(/[<>]/g, '').trim();
}

function escapeMermaidParticipant(text: string): string {
  return escapeMermaidText(text).replace(/[;:]/g, ' ');
}

function formatAnchor(anchor?: CodeAnchor): string {
  if (!anchor) return '';
  const range =
    anchor.endLine && anchor.endLine > anchor.startLine
      ? `${anchor.startLine}-${anchor.endLine}`
      : `${anchor.startLine}`;
  return `\`${anchor.filePath}:${range}\``;
}

function renderDiagramToMermaid(diagram: DiagramSpec, locale: Locale): string {
  const idMap = new Map<string, string>();
  diagram.nodes.forEach((node, idx) => {
    sanitizeMermaidId(node.id, idx, idMap);
  });

  if (diagram.type === 'sequence') {
    const lines: string[] = ['```mermaid', 'sequenceDiagram'];
    for (const node of diagram.nodes) {
      const mId = idMap.get(node.id) ?? 'n_unknown';
      lines.push(`  participant ${mId} as ${escapeMermaidParticipant(node.label)}`);
    }
    const ordered = diagram.edges
      .map((edge, idx) => ({ edge, idx }))
      .sort((a, b) => (a.edge.order ?? Number.POSITIVE_INFINITY) - (b.edge.order ?? Number.POSITIVE_INFINITY) || a.idx - b.idx);

    for (const { edge } of ordered) {
      const src = idMap.get(edge.source);
      const dst = idMap.get(edge.target);
      if (!src || !dst) continue;
      const prefix = edge.order !== undefined ? `${edge.order}. ` : '';
      const msg = escapeMermaidText(`${prefix}${edge.label ?? translate(locale, 'md.step')}`).replace(/:/g, ' -');
      lines.push(`  ${src}->>${dst}: ${msg}`);
    }
    lines.push('```');
    return lines.join('\n');
  }

  const direction = diagram.type === 'er' ? 'TD' : 'LR';
  const lines: string[] = ['```mermaid', `flowchart ${direction}`];
  for (const node of diagram.nodes) {
    const mId = idMap.get(node.id) ?? 'n_unknown';
    const label = escapeMermaidText(node.label);
    lines.push(`  ${mId}["${label}"]`);
  }
  for (const edge of diagram.edges) {
    const src = idMap.get(edge.source);
    const dst = idMap.get(edge.target);
    if (!src || !dst) continue;
    const prefix = edge.order !== undefined ? `${edge.order}. ` : '';
    const label = escapeMermaidText(`${prefix}${edge.label ?? ''}`);
    if (label) {
      lines.push(`  ${src} -->|"${label}"| ${dst}`);
    } else {
      lines.push(`  ${src} --> ${dst}`);
    }
  }
  lines.push('```');
  return lines.join('\n');
}

/** Exports a WhiteboardReview (and optional classified diffs) as forge-agnostic Markdown + Mermaid. */
export function exportReviewToMarkdown(
  review: WhiteboardReview,
  files?: ClassifiedFileDiff[],
  locale: Locale = 'en',
): string {
  const isExplain = review.mode === 'explain' || !review.baseRef?.trim();
  const scope = isExplain
    ? translate(locale, 'md.explainFlow')
    : `\`${review.baseRef}...${review.headRef}\``;
  const shaNote = review.headSha ? ` (\`${review.headSha.slice(0, 7)}\`)` : '';

  const out: string[] = [
    translate(locale, 'md.title', { summary: review.summary }),
    '',
    translate(locale, 'md.scope', { scope, shaNote }),
    translate(locale, 'md.reviewId', { id: review.id }),
    translate(locale, 'md.updated', { updatedAt: review.updatedAt }),
  ];

  if (review.parentReviewId) {
    out.push(translate(locale, 'md.parentReview', { parentId: review.parentReviewId }));
  }

  const callouts = review.callouts ?? [];
  if (callouts.length > 0) {
    out.push('', translate(locale, 'md.calloutsHeading'), '');
    for (const c of callouts) {
      const anchorStr = c.anchor ? ` (${formatAnchor(c.anchor)})` : '';
      const sev = translate(locale, `wb.severity.${c.severity}` as MessageKey);
      out.push(`- **[${sev.toUpperCase()}] ${c.title}**${anchorStr}: ${c.body}`);
    }
  }

  if (review.diagrams.length > 0) {
    out.push('', translate(locale, 'md.diagramsHeading'));
    for (const diag of review.diagrams) {
      out.push('', `### ${diag.title} (\`${diag.type}\`)`, '', renderDiagramToMermaid(diag, locale));
    }
  }

  if (review.decisions.length > 0) {
    out.push('', translate(locale, 'md.decisionsHeading'), '');
    for (const dec of review.decisions) {
      const badge = translate(locale, `wb.autonomy.${dec.autonomy}` as MessageKey);
      const anchorList =
        dec.anchors.length > 0 ? ` — ${dec.anchors.map((a) => formatAnchor(a)).join(', ')}` : '';
      out.push(`- **${dec.title}** (\`${badge}\`)${anchorList}`);
      out.push(`  - ${translate(locale, 'md.rationale', { text: dec.rationale })}`);
      if (dec.alternativesConsidered && dec.alternativesConsidered.length > 0) {
        out.push(
          `  - ${translate(locale, 'md.alternatives', {
            text: dec.alternativesConsidered.join('; '),
          })}`,
        );
      }
    }
  }

  if (files && files.length > 0) {
    out.push('', translate(locale, 'md.changedFilesHeading'), '');
    const lenses = review.lenses ?? [];
    if (lenses.length > 0) {
      const assigned = new Set<string>();
      for (const lens of lenses) {
        const matched = files.filter((f) =>
          lens.filePaths.some((pat) => matchesLensPath(f.filePath, pat)),
        );
        if (matched.length === 0) continue;
        out.push(`### ${lens.title}`, '');
        if (lens.description) out.push(lens.description, '');
        out.push(translate(locale, 'md.tableHeader'), '| :--- | :--- | :--- |');
        for (const f of matched) {
          assigned.add(f.filePath);
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
        out.push('');
      }
      const ungrouped = files.filter((f) => !assigned.has(f.filePath));
      if (ungrouped.length > 0) {
        out.push(
          translate(locale, 'md.otherChangedFilesHeading'),
          '',
          translate(locale, 'md.tableHeader'),
          '| :--- | :--- | :--- |',
        );
        for (const f of ungrouped) {
          out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
        }
      }
    } else {
      out.push(translate(locale, 'md.tableHeader'), '| :--- | :--- | :--- |');
      for (const f of files) {
        out.push(`| \`${f.filePath}\` | ${f.category} | +${f.additions} / -${f.deletions} |`);
      }
    }
  }

  return `${out.join('\n').trim()}\n`;
}
