import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { computeFallbackDiagramLayout, exportReviewToHtml } from '../src/shared/exportHtml.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test User',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test User',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
    stdio: 'pipe',
  }).toString('utf8');
}

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close();
        reject(new Error('Failed to allocate port'));
        return;
      }
      const port = addr.port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(baseUrl, token) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error('Timed out waiting for service /health');
}

describe('v0.9 self-contained HTML artifact export', () => {
  it('emits sandbox-safe CSP HTML, escapes hostile XSS payloads, omits host paths, and computes fallback layouts', () => {
    const secretProjectDir = '/Users/secret-dev/work/private-repo-acme';
    const xssPayload = '</script><img src=x onerror=alert(1)><!-- &';
    const review = {
      id: 'rev_html_1',
      projectDir: secretProjectDir,
      mode: 'diff',
      baseRef: 'main',
      headRef: 'feat/export',
      headSha: 'abc123456789',
      createdAt: '2026-12-16T01:00:00.000Z',
      updatedAt: '2026-12-16T01:05:00.000Z',
      summary: `Add checkout retry ${xssPayload}`,
      diagrams: [
        {
          id: 'diag_arch',
          title: `Architecture ${xssPayload}`,
          type: 'architecture',
          nodes: [
            {
              id: 'n1',
              label: `Client ${xssPayload}`,
              kind: 'component',
              summary: 'Submits checkout',
              changeStatus: 'modified',
              anchor: { filePath: 'src/client.ts', startLine: 10 },
            },
            {
              id: 'n2',
              label: 'Server',
              kind: 'service',
              summary: 'Handles payment',
              changeStatus: 'added',
              anchor: { filePath: 'src/server.ts', startLine: 4 },
            },
          ],
          edges: [
            {
              id: 'e1',
              source: 'n1',
              target: 'n2',
              label: `POST /pay ${xssPayload}`,
              anchor: { filePath: 'src/server.ts', startLine: 5 },
            },
          ],
        },
        {
          id: 'diag_seq',
          title: 'Sequence',
          type: 'sequence',
          nodes: [
            { id: 'c', label: 'Client', kind: 'actor', summary: 'Caller' },
            { id: 's', label: 'API', kind: 'service', summary: 'Backend' },
          ],
          edges: [
            { id: 's1', source: 'c', target: 's', label: 'POST /pay', order: 1 },
          ],
        },
        {
          id: 'diag_er',
          title: 'Schema ER',
          type: 'er',
          nodes: [
            { id: 'ord', label: 'Orders', kind: 'entity', summary: 'Order rows' },
            { id: 'pay', label: 'Payments', kind: 'database', summary: 'Payment ledger' },
          ],
          edges: [{ id: 'er1', source: 'ord', target: 'pay', label: 'has many' }],
        },
      ],
      hunkOverrides: [
        {
          filePath: 'src/server.ts',
          symbol: 'charge',
          importance: 'high',
          pseudocode: `1. Validate\n2. ${xssPayload}`,
        },
      ],
      decisions: [
        {
          id: 'dec_1',
          title: `Retry policy ${xssPayload}`,
          rationale: `Backoff prevents thundering herd ${xssPayload}`,
          alternativesConsidered: ['Fail immediately'],
          autonomy: 'agent-autonomous',
          anchors: [{ filePath: 'src/server.ts', startLine: 12 }],
        },
      ],
      callouts: [
        {
          id: 'cal_1',
          severity: 'security',
          title: `Auth check ${xssPayload}`,
          body: 'Verify signature first',
          anchor: { filePath: 'src/server.ts', startLine: 1 },
        },
      ],
      lenses: [
        {
          id: 'lens_1',
          title: 'Backend',
          filePaths: ['src/server.ts'],
        },
      ],
    };

    const files = [
      {
        filePath: 'src/server.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 12,
        deletions: 2,
        rawDiff: `@@ -1,2 +1,4 @@\n+export function charge() { return "${xssPayload}"; }`,
        overrides: review.hunkOverrides,
        hunkSymbols: [
          {
            symbol: 'charge',
            kind: 'function',
            startLine: 1,
            endLine: 4,
            hunkStartLine: 1,
            hunkEndLine: 4,
            source: 'tree-sitter',
          },
        ],
      },
      {
        filePath: 'src/unanchored.ts',
        status: 'added',
        category: 'logic',
        collapsedByDefault: false,
        additions: 5,
        deletions: 0,
        rawDiff: '+export const untouched = true;',
        overrides: [],
      },
    ];

    const archLayout = computeFallbackDiagramLayout(review.diagrams[0]);
    const erLayout = computeFallbackDiagramLayout(review.diagrams[2]);
    assert.equal(archLayout.nodes.length, 2);
    assert.ok(archLayout.nodes[1].x > archLayout.nodes[0].x);
    assert.equal(erLayout.nodes.length, 2);
    assert.ok(erLayout.nodes[1].y > erLayout.nodes[0].y);

    const html = exportReviewToHtml(review, files);
    const bytes = Buffer.byteLength(html, 'utf8');
    assert.ok(bytes < 80 * 1024, `Expected compact HTML < 80KB, got ${bytes}`);

    assert.ok(html.startsWith('<!doctype html>'));
    assert.ok(html.includes('Content-Security-Policy'));
    assert.ok(html.includes("default-src 'none'"));
    assert.ok(!/<script[^>]+src=/i.test(html));
    assert.ok(!/<link[^>]+href=/i.test(html));
    assert.ok(!html.includes('localStorage'));
    assert.ok(!html.includes('sessionStorage'));
    assert.ok(!html.includes('fetch('));
    assert.ok(!html.includes('innerHTML'));

    // Never leak local machine directory path; keep project basename only
    assert.ok(!html.includes(secretProjectDir));
    assert.ok(html.includes('private-repo-acme'));

    // Hostile </script> payloads must be escaped in JSON block; only 2 closing script tags total
    const closeScripts = html.match(/<\/script>/gi) ?? [];
    assert.equal(closeScripts.length, 2);
    assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
    assert.ok(html.includes('\\u003c/script\\u003e'));
    assert.ok(html.includes('src/unanchored.ts'));
  });

  it('serves GET /reviews/:id/export in html and markdown formats with auth & validation', async () => {
    const tempBase = makeTempDir('wb-export-srv-');
    const repoDir = path.join(tempBase, 'acme-export');
    const storeDir = path.join(tempBase, 'store');
    fs.mkdirSync(repoDir, { recursive: true });
    fs.mkdirSync(storeDir, { recursive: true });

    let child;
    try {
      runGit(repoDir, ['init', '-b', 'main']);
      fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(repoDir, 'src', 'app.ts'), 'export function run() { return 1; }\n');
      runGit(repoDir, ['add', '.']);
      runGit(repoDir, ['commit', '-m', 'init']);

      runGit(repoDir, ['checkout', '-b', 'feat/export']);
      fs.writeFileSync(
        path.join(repoDir, 'src', 'app.ts'),
        'export function run(x: number) { return x + 1; }\n',
      );
      runGit(repoDir, ['add', '.']);
      runGit(repoDir, ['commit', '-m', 'feat']);

      const pluginMod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?t=${Date.now()}`);
      const prevStoreEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
      process.env.OPENCHAMBER_WHITEBOARD_DIR = storeDir;
      const tools = new Map();
      try {
        await pluginMod.default.setup({
          directory: repoDir,
          tool: {
            async transform(cb) {
              cb({ add: (t) => tools.set(t.name, t) });
            },
          },
        });

        const created = JSON.parse(
          (
            await tools.get('whiteboard_create_review').execute({
              baseRef: 'main',
              headRef: 'HEAD',
              summary: 'Update run signature',
            })
          ).content,
        );
        const reviewId = created.reviewId;

        const diagAdded = JSON.parse(
          (
            await tools.get('whiteboard_add_diagram').execute({
              reviewId,
              title: 'Flow',
              type: 'architecture',
              nodes: [
                {
                  id: 'run',
                  label: 'run()',
                  kind: 'function',
                  summary: 'Increments x',
                  changeStatus: 'modified',
                  anchor: { filePath: 'src/app.ts', startLine: 1 },
                },
              ],
              edges: [],
            })
          ).content,
        );
        const diagramId = diagAdded.diagramId;

        // Test built plugin whiteboard_export_artifact tool (default + relative + invalid paths)
        const exportTool = tools.get('whiteboard_export_artifact');
        assert.ok(exportTool, 'whiteboard_export_artifact must be registered');

        const defaultHtmlRes = JSON.parse((await exportTool.execute({ reviewId })).content);
        assert.equal(defaultHtmlRes.format, 'html');
        assert.equal(defaultHtmlRes.filename, `${reviewId}.html`);
        assert.ok(fs.existsSync(defaultHtmlRes.outputPath));
        assert.ok(fs.readFileSync(defaultHtmlRes.outputPath, 'utf8').includes('Update run signature'));

        const relMdRes = JSON.parse(
          (
            await exportTool.execute({
              reviewId,
              format: 'markdown',
              outputPath: 'docs/review-artifact.md',
            })
          ).content,
        );
        assert.equal(relMdRes.format, 'markdown');
        assert.equal(
          fs.realpathSync(relMdRes.outputPath),
          path.join(fs.realpathSync(repoDir), 'docs', 'review-artifact.md'),
        );
        assert.ok(fs.readFileSync(relMdRes.outputPath, 'utf8').includes('# Whiteboard Review: Update run signature'));

        for (const badOut of ['../escape.html', '/tmp/escape.html', '.git/hook.html']) {
          const errRes = JSON.parse(
            (await exportTool.execute({ reviewId, outputPath: badOut })).content,
          );
          assert.ok(errRes.error, `Expected error for unsafe outputPath ${badOut}`);
        }

        // Start built service and test GET /reviews/:id/export
        const port = await getFreePort();
        const token = 'test-export-token';
        const baseUrl = `http://127.0.0.1:${port}`;
        child = spawn(process.execPath, [path.join(ROOT, 'service', 'main.js')], {
          cwd: ROOT,
          env: {
            ...process.env,
            OPENCHAMBER_SERVICE_PORT: String(port),
            OPENCHAMBER_SERVICE_TOKEN: token,
            OPENCHAMBER_WHITEBOARD_DIR: storeDir,
          },
          stdio: 'pipe',
        });

        await waitForHealth(baseUrl, token);

        const unauth = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}`,
        );
        assert.equal(unauth.status, 401);

        const badFmt = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}&format=pdf`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        assert.equal(badFmt.status, 400);

        const missingRev = await fetch(
          `${baseUrl}/reviews/rev_missing/export?dir=${encodeURIComponent(repoDir)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        assert.equal(missingRev.status, 404);

        const htmlRes = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}&format=html`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        assert.equal(htmlRes.status, 200);
        const htmlPayload = await htmlRes.json();
        assert.equal(htmlPayload.format, 'html');
        assert.equal(htmlPayload.filename, `${reviewId}.html`);
        assert.equal(htmlPayload.contentType, 'text/html; charset=utf-8');
        assert.ok(htmlPayload.content.includes('src/app.ts'));
        assert.ok(htmlPayload.content.includes('tree-sitter'));

        const mdRes = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}&format=markdown`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        assert.equal(mdRes.status, 200);
        const mdPayload = await mdRes.json();
        assert.equal(mdPayload.format, 'markdown');
        assert.equal(mdPayload.filename, `${reviewId}.md`);
        assert.ok(mdPayload.content.includes('# Whiteboard Review: Update run signature'));

        // Test POST /reviews/:id/export (writes directly to storeDir/<hash>/exports/ for sandbox-safe download)
        const postUnauth = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
        );
        assert.equal(postUnauth.status, 401);

        const postBadFmt = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ format: 'pdf' }),
          },
        );
        assert.equal(postBadFmt.status, 400);

        const postHtmlRes = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              format: 'html',
              layouts: {
                [diagramId]: {
                  width: 777,
                  height: 333,
                  nodes: [
                    { id: 'run', x: 42.5, y: 84, width: 250, height: 110, extra: '</script>' },
                    { id: 'unknown_node', x: 10, y: 10, width: 100, height: 100 },
                  ],
                  edges: [],
                },
                evil_diag: {
                  width: 999,
                  height: 999,
                  nodes: [{ id: 'x', x: 1, y: 2, width: 3, height: 4 }],
                  edges: [],
                },
              },
            }),
          },
        );
        assert.equal(postHtmlRes.status, 200);
        const postHtmlPayload = await postHtmlRes.json();
        assert.equal(postHtmlPayload.format, 'html');
        assert.equal(postHtmlPayload.filename, `${reviewId}.html`);
        assert.ok(fs.realpathSync(postHtmlPayload.outputPath).startsWith(fs.realpathSync(storeDir)));
        assert.ok(!fs.realpathSync(postHtmlPayload.outputPath).startsWith(fs.realpathSync(repoDir)));
        assert.ok(postHtmlPayload.bytes > 1000);
        const savedHtml = fs.readFileSync(postHtmlPayload.outputPath, 'utf8');
        assert.ok(savedHtml.includes('<!doctype html>'));
        assert.ok(savedHtml.includes('"width":777'));
        assert.ok(savedHtml.includes('"x":42.5'));
        assert.ok(!savedHtml.includes('unknown_node'));
        assert.ok(!savedHtml.includes('evil_diag'));
        assert.equal((savedHtml.match(/<\/script>/gi) ?? []).length, 2);

        const postMdRes = await fetch(
          `${baseUrl}/reviews/${reviewId}/export?dir=${encodeURIComponent(repoDir)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ format: 'markdown' }),
          },
        );
        assert.equal(postMdRes.status, 200);
        const postMdPayload = await postMdRes.json();
        assert.equal(postMdPayload.format, 'markdown');
        assert.equal(postMdPayload.filename, `${reviewId}.md`);
        assert.ok(fs.readFileSync(postMdPayload.outputPath, 'utf8').includes('# Whiteboard Review: Update run signature'));
      } finally {
        if (prevStoreEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
        else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevStoreEnv;
      }
    } finally {
      if (child && !child.killed) child.kill('SIGTERM');
      fs.rmSync(tempBase, { recursive: true, force: true });
    }
  });
});
