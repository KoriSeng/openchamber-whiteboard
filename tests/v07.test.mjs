import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { exportReviewToMarkdown } from '../src/shared/exporter.ts';
import { orderStackedReviews, readReview } from '../src/shared/storage.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('v0.7 Markdown + Mermaid export & stacked reviews', () => {
  it('exports architecture, sequence, callouts, decisions, and lens-grouped diffs to Markdown', () => {
    const review = {
      id: 'rev_exp_1',
      projectDir: '/tmp/acme',
      mode: 'diff',
      baseRef: 'main',
      headRef: 'feat/pay',
      headSha: 'abc1234deadbeef',
      createdAt: '2026-12-15T01:00:00.000Z',
      updatedAt: '2026-12-15T01:05:00.000Z',
      summary: 'Idempotent checkout retries',
      diagrams: [
        {
          id: 'd1',
          title: 'Service Topology',
          type: 'architecture',
          nodes: [
            { id: 'gw-1', label: 'API "Gateway"', kind: 'service', summary: 'Ingress' },
            { id: 'db', label: 'Orders\nDB', kind: 'database', summary: 'Postgres' },
          ],
          edges: [{ id: 'e1', source: 'gw-1', target: 'db', label: 'upsert "order"' }],
        },
        {
          id: 'd2',
          title: 'Retry Flow',
          type: 'sequence',
          nodes: [
            { id: 'client', label: 'Checkout:UI', kind: 'component', summary: 'Client' },
            { id: 'worker', label: 'Worker', kind: 'service', summary: 'Queue worker' },
          ],
          edges: [
            { id: 's1', source: 'client', target: 'worker', label: 'POST /charge', order: 1 },
          ],
        },
      ],
      hunkOverrides: [],
      decisions: [
        {
          id: 'dec_1',
          title: 'Use natural idempotency key',
          rationale: 'Prevents duplicate charges under network retries.',
          alternativesConsidered: ['Distributed mutex'],
          autonomy: 'agent-autonomous',
          anchors: [{ filePath: 'src/charge.ts', startLine: 14, endLine: 32 }],
        },
      ],
      callouts: [
        {
          id: 'cal_1',
          severity: 'security',
          title: 'Signature check order',
          body: 'Verify HMAC before parsing body.',
          anchor: { filePath: 'src/webhook.ts', startLine: 9 },
        },
      ],
      lenses: [
        { id: 'lens_1', title: 'Checkout Core', filePaths: ['src/charge.ts'] },
      ],
    };

    const files = [
      {
        filePath: 'src/charge.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 24,
        deletions: 6,
        rawDiff: '',
        overrides: [],
      },
      {
        filePath: 'tests/charge.test.ts',
        status: 'added',
        category: 'test',
        collapsedByDefault: true,
        additions: 40,
        deletions: 0,
        rawDiff: '',
        overrides: [],
      },
    ];

    const md = exportReviewToMarkdown(review, files);
    assert.match(md, /# Whiteboard Review: Idempotent checkout retries/);
    assert.match(md, /`main\.\.\.feat\/pay` \(`abc1234`\)/);
    assert.match(md, /## Callouts & Risks/);
    assert.match(md, /\*\*\[SECURITY\] Signature check order\*\*/);
    assert.match(md, /flowchart LR/);
    assert.match(md, /n_gw_1\["API 'Gateway'"\]/);
    assert.match(md, /n_db\["Orders DB"\]/);
    assert.match(md, /sequenceDiagram/);
    assert.match(md, /n_client->>n_worker: 1\. POST \/charge/);
    assert.match(md, /## Decisions/);
    assert.match(md, /Alternatives considered: Distributed mutex/);
    assert.match(md, /### Checkout Core/);
    assert.match(md, /### Other Changed Files/);
    assert.match(md, /`src\/charge\.ts`/);
  });

  it('orders stacked reviews cleanly, handles cycles/orphans, and persists stack metadata via plugin', () => {
    const ordered = orderStackedReviews([
      {
        id: 'parent',
        projectDir: '/tmp/p',
        baseRef: 'main',
        headRef: 'HEAD',
        summary: 'Epic stack',
        diagramCount: 1,
        decisionCount: 0,
        createdAt: '2026-12-15T01:00:00.000Z',
        updatedAt: '2026-12-15T03:00:00.000Z',
      },
      {
        id: 'child_2',
        projectDir: '/tmp/p',
        baseRef: 'c1',
        headRef: 'c2',
        summary: 'PR 2: UI',
        diagramCount: 1,
        decisionCount: 0,
        createdAt: '2026-12-15T01:20:00.000Z',
        updatedAt: '2026-12-15T02:20:00.000Z',
        parentReviewId: 'parent',
        stackOrder: 2,
      },
      {
        id: 'child_1',
        projectDir: '/tmp/p',
        baseRef: 'main',
        headRef: 'c1',
        summary: 'PR 1: API',
        diagramCount: 1,
        decisionCount: 0,
        createdAt: '2026-12-15T01:10:00.000Z',
        updatedAt: '2026-12-15T02:10:00.000Z',
        parentReviewId: 'parent',
        stackOrder: 1,
      },
      {
        id: 'orphan',
        projectDir: '/tmp/p',
        baseRef: 'main',
        headRef: 'HEAD',
        summary: 'Missing parent',
        diagramCount: 0,
        decisionCount: 0,
        createdAt: '2026-12-15T00:50:00.000Z',
        updatedAt: '2026-12-15T00:50:00.000Z',
        parentReviewId: 'nonexistent',
      },
    ]);

    assert.deepEqual(
      ordered.map((x) => [x.summary.id, x.depth]),
      [
        ['parent', 0],
        ['child_1', 1],
        ['child_2', 1],
        ['orphan', 0],
      ],
    );
  });

  it('records parentReviewId and stackOrder in built plugin/index.js', async () => {
    const storeRoot = makeTempDir('oc-wb-v07-store-');
    const projDir = makeTempDir('oc-wb-v07-proj-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?v7=${Date.now()}`);
      const registered = new Map();
      await mod.default.setup({
        directory: projDir,
        tool: {
          async transform(fn) {
            fn({
              add(toolDef) {
                registered.set(toolDef.name, toolDef);
              },
            });
          },
        },
      });

      const createTool = registered.get('whiteboard_create_review');
      const rootRes = JSON.parse(
        (await createTool.execute({ mode: 'explain', summary: 'Stack root' }, { directory: projDir })).content,
      );
      const childRes = JSON.parse(
        (
          await createTool.execute(
            {
              mode: 'explain',
              summary: 'Stack step 1',
              parentReviewId: rootRes.reviewId,
              stackOrder: 1,
            },
            { directory: projDir },
          )
        ).content,
      );

      assert.equal(childRes.parentReviewId, rootRes.reviewId);
      assert.equal(childRes.stackOrder, 1);
      const saved = readReview(projDir, childRes.reviewId);
      assert.equal(saved?.parentReviewId, rootRes.reviewId);
      assert.equal(saved?.stackOrder, 1);
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
      fs.rmSync(projDir, { recursive: true, force: true });
    }
  });
});
