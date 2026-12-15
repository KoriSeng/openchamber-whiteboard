import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { layoutDiagram, NODE_WIDTH } from '../src/page/layout.ts';
import { writeReview } from '../src/shared/storage.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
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

describe('v0.4 explain mode & layout sizing', () => {
  it('supports explain mode without baseRef while still requiring baseRef in diff mode', async () => {
    const storeRoot = makeTempDir('oc-wb-v04-plugin-');
    const projDir = makeTempDir('oc-wb-v04-proj-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?v4=${Date.now()}`);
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
      const explainRes = JSON.parse(
        (
          await createTool.execute(
            { mode: 'explain', summary: 'Data flow: handover dialog' },
            { directory: projDir },
          )
        ).content,
      );
      assert.equal(explainRes.mode, 'explain');
      assert.equal(explainRes.baseRef, '');
      assert.ok(explainRes.reviewId.startsWith('rev_'));

      const badDiffRes = JSON.parse(
        (
          await createTool.execute(
            { mode: 'diff', summary: 'Missing baseRef' },
            { directory: projDir },
          )
        ).content,
      );
      assert.match(badDiffRes.error, /baseRef is required/);
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
      fs.rmSync(projDir, { recursive: true, force: true });
    }
  });

  it('produces explicit numeric width and height on laid-out React Flow nodes for MiniMap', async () => {
    const result = await layoutDiagram({
      id: 'diag_1',
      title: 'Handover Flow',
      type: 'sequence',
      nodes: [
        {
          id: 'n1',
          label: 'HandoverDialogComponent',
          kind: 'component',
          summary: 'Collects UTC effective date and submits request to backend endpoint.',
          anchor: { filePath: 'src/app/handover.ts', startLine: 12 },
        },
        {
          id: 'n2',
          label: 'EntitlementService',
          kind: 'service',
          summary: 'Validates month-start boundaries and persists transfer record.',
        },
      ],
      edges: [
        { id: 'e1', source: 'n1', target: 'n2', label: 'preferredEffectiveDate (UTC)', order: 1 },
      ],
    });

    assert.equal(result.nodes.length, 2);
    for (const node of result.nodes) {
      assert.equal(node.width, NODE_WIDTH);
      assert.equal(typeof node.height, 'number');
      assert.ok((node.height ?? 0) >= 138);
      assert.equal(node.initialWidth, NODE_WIDTH);
      assert.equal(node.initialHeight, node.height);
    }
    assert.equal(result.edges[0]?.type, 'whiteboardEdge');
    assert.equal(result.edges[0]?.data?.labelText, '1. preferredEffectiveDate (UTC)');
  });
});

describe('v0.4 service explain-diff & live fs.watch refresh', () => {
  const tempDirs = [];
  let child = null;
  let callbackServer = null;

  after(() => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
    if (callbackServer) {
      callbackServer.close();
    }
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('skips git diff for explain reviews and emits whiteboard:refresh on store file writes', async () => {
    const storeRoot = makeTempDir('oc-wb-v04-svc-store-');
    const repoDir = makeTempDir('oc-wb-v04-svc-repo-');
    tempDirs.push(storeRoot, repoDir);

    const emittedEvents = [];
    let notifyEmit = null;
    const emittedPromise = new Promise((resolve) => {
      notifyEmit = resolve;
    });

    const callbackPort = await getFreePort();
    callbackServer = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          emittedEvents.push(parsed);
          if (parsed?.input?.topic === 'whiteboard:refresh' && notifyEmit) {
            notifyEmit(parsed);
            notifyEmit = null;
          }
        } catch {
          // ignore
        }
        const body = JSON.stringify({ ok: true, result: { delivered: true } });
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        });
        res.end(body);
      });
    });
    await new Promise((resolve) => callbackServer.listen(callbackPort, '127.0.0.1', resolve));

    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    writeReview({
      id: 'rev_explain_1',
      projectDir: repoDir,
      mode: 'explain',
      baseRef: '',
      headRef: 'HEAD',
      createdAt: '2026-04-01T00:00:00.000Z',
      updatedAt: '2026-04-01T00:00:00.000Z',
      summary: 'Data flow: handover',
      diagrams: [],
      hunkOverrides: [],
      decisions: [],
    });
    if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
    else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;

    const port = await getFreePort();
    const token = 'v04-token-789';
    child = spawn(process.execPath, [path.join(ROOT, 'service', 'main.js')], {
      env: {
        ...process.env,
        OPENCHAMBER_SERVICE_PORT: String(port),
        OPENCHAMBER_SERVICE_TOKEN: token,
        OPENCHAMBER_WHITEBOARD_DIR: storeRoot,
        OPENCHAMBER_HOST_CALLBACK_URL: `http://127.0.0.1:${callbackPort}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHealth(baseUrl, token);
    const headers = { Authorization: `Bearer ${token}` };

    // Calling /reviews registers the fs.watch watcher on repoDir's store
    const listRes = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      headers,
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.reviews[0]?.mode, 'explain');

    // Explain review /diff returns empty files without invoking git (repoDir isn't even a git repo)
    const diffRes = await fetch(
      `${baseUrl}/reviews/rev_explain_1/diff?dir=${encodeURIComponent(repoDir)}`,
      { headers },
    );
    assert.equal(diffRes.status, 200);
    assert.deepEqual(await diffRes.json(), { files: [], mode: 'explain' });

    // Trigger live store change and confirm callback receives whiteboard:refresh
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    writeReview({
      id: 'rev_explain_2',
      projectDir: repoDir,
      mode: 'explain',
      baseRef: '',
      headRef: 'HEAD',
      createdAt: '2026-04-01T00:01:00.000Z',
      updatedAt: '2026-04-01T00:01:00.000Z',
      summary: 'Data flow: live update',
      diagrams: [],
      hunkOverrides: [],
      decisions: [],
    });
    if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
    else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;

    const eventPayload = await Promise.race([
      emittedPromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timed out waiting for live whiteboard:refresh emit')), 4000),
      ),
    ]);
    assert.equal(eventPayload.method, 'panels.emit');
    assert.equal(eventPayload.input.topic, 'whiteboard:refresh');
  });
});
