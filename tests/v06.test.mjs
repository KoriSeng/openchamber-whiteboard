import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { buildSequenceRows } from '../src/page/layout.ts';
import { mapDiffHunksToSymbols } from '../src/service/ast.ts';
import {
  buildClassifiedDiffs,
  classifyFilePath,
  parseGitAttributesContent,
} from '../src/service/classifier.ts';
import { listProjects, readReview, writeReview } from '../src/shared/storage.ts';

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

describe('v0.6 multi-project store & GET /projects', () => {
  const tempDirs = [];
  let child = null;

  after(() => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('lists all projects with reviews, disambiguates duplicate folder names, and serves GET /projects', async () => {
    const storeRoot = makeTempDir('oc-wb-v06-store-');
    const baseProjRoot = makeTempDir('oc-wb-v06-projs-');
    const projA = path.join(baseProjRoot, 'team-a', 'app');
    const projB = path.join(baseProjRoot, 'team-b', 'app');
    fs.mkdirSync(projA, { recursive: true });
    fs.mkdirSync(projB, { recursive: true });
    tempDirs.push(storeRoot, baseProjRoot);

    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    try {
      writeReview({
        id: 'rev_a1',
        projectDir: projA,
        baseRef: 'main',
        headRef: 'HEAD',
        createdAt: '2026-12-15T01:00:00.000Z',
        updatedAt: '2026-12-15T01:00:00.000Z',
        summary: 'Project A review 1',
        diagrams: [],
        hunkOverrides: [],
        decisions: [],
      });
      writeReview({
        id: 'rev_b1',
        projectDir: projB,
        baseRef: 'main',
        headRef: 'HEAD',
        createdAt: '2026-12-15T02:00:00.000Z',
        updatedAt: '2026-12-15T02:00:00.000Z',
        summary: 'Project B review 1',
        diagrams: [],
        hunkOverrides: [],
        decisions: [],
      });
      writeReview({
        id: 'rev_b2',
        projectDir: projB,
        baseRef: 'main',
        headRef: 'HEAD',
        createdAt: '2026-12-15T03:00:00.000Z',
        updatedAt: '2026-12-15T03:00:00.000Z',
        summary: 'Project B review 2',
        diagrams: [],
        hunkOverrides: [],
        decisions: [],
      });

      const listed = listProjects();
      assert.equal(listed.length, 2);
      assert.equal(listed[0]?.projectDir, projB);
      assert.equal(listed[0]?.reviewCount, 2);
      assert.equal(listed[0]?.name, 'team-b/app');
      assert.equal(listed[1]?.projectDir, projA);
      assert.equal(listed[1]?.reviewCount, 1);
      assert.equal(listed[1]?.name, 'team-a/app');
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
    }

    const port = await getFreePort();
    const token = 'v06-proj-token';
    child = spawn(process.execPath, [path.join(ROOT, 'service', 'main.js')], {
      env: {
        ...process.env,
        OPENCHAMBER_SERVICE_PORT: String(port),
        OPENCHAMBER_SERVICE_TOKEN: token,
        OPENCHAMBER_WHITEBOARD_DIR: storeRoot,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHealth(baseUrl, token);

    const res = await fetch(`${baseUrl}/projects`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.projects.length, 2);
    assert.equal(data.projects[0]?.reviewCount, 2);
  });
});

describe('v0.6 callouts, swimlane sequence layout, multi-language AST & .gitattributes', () => {
  it('registers whiteboard_add_callout and persists severity callouts', async () => {
    const storeRoot = makeTempDir('oc-wb-v06-call-store-');
    const projDir = makeTempDir('oc-wb-v06-call-proj-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?v6=${Date.now()}`);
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
      const { reviewId } = JSON.parse(
        (await createTool.execute({ mode: 'explain', summary: 'Callout test' }, { directory: projDir })).content,
      );

      const calloutTool = registered.get('whiteboard_add_callout');
      const res = JSON.parse(
        (
          await calloutTool.execute(
            {
              reviewId,
              severity: 'security',
              title: 'Validate token audience',
              body: 'Checks aud claim before accepting federated JWT.',
              anchor: { filePath: 'src/auth.cs', startLine: 18 },
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.equal(res.totalCallouts, 1);

      const saved = readReview(projDir, reviewId);
      assert.equal(saved?.callouts?.[0]?.severity, 'security');
      assert.equal(saved?.callouts?.[0]?.anchor?.filePath, 'src/auth.cs');
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
      fs.rmSync(projDir, { recursive: true, force: true });
    }
  });

  it('builds deterministic left/right/self swimlane sequence rows ordered by edge.order', () => {
    const model = buildSequenceRows({
      id: 'diag_seq',
      title: 'Auth Flow',
      type: 'sequence',
      nodes: [
        { id: 'ui', label: 'Web UI', kind: 'component', summary: 'Browser client' },
        { id: 'api', label: 'API', kind: 'service', summary: 'Backend gateway' },
      ],
      edges: [
        { id: 'e3', source: 'api', target: 'ui', label: '200 OK', order: 3 },
        { id: 'e2', source: 'api', target: 'api', label: 'Verify JWT', order: 2 },
        { id: 'e1', source: 'ui', target: 'api', label: 'POST /login', order: 1 },
      ],
    });

    assert.equal(model.participants.length, 2);
    assert.deepEqual(
      model.rows.map((r) => [r.edge.id, r.direction]),
      [
        ['e1', 'right'],
        ['e2', 'self'],
        ['e3', 'left'],
      ],
    );
  });

  it('maps Java and Rust AST symbols via WASM plus C#, Kotlin, Swift, Ruby via heuristics', async () => {
    const dir = makeTempDir('oc-wb-v06-ast-');
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });

      fs.writeFileSync(
        path.join(dir, 'src', 'Service.java'),
        [
          'public class OrderService {',
          '  public String createOrder(String id) {',
          '    return id.trim();',
          '  }',
          '}',
        ].join('\n'),
      );
      const javaSyms = await mapDiffHunksToSymbols(dir, 'src/Service.java', '@@ -2,2 +2,2 @@');
      assert.equal(javaSyms[0]?.source, 'tree-sitter');
      assert.equal(javaSyms[0]?.symbol, 'OrderService.createOrder');

      fs.writeFileSync(
        path.join(dir, 'src', 'lib.rs'),
        [
          'pub struct BillingEngine {}',
          'impl BillingEngine {',
          '  pub fn settle_invoice(&self, amount: u64) -> u64 {',
          '    amount',
          '  }',
          '}',
        ].join('\n'),
      );
      const rsSyms = await mapDiffHunksToSymbols(dir, 'src/lib.rs', '@@ -3,3 +3,3 @@');
      assert.equal(rsSyms[0]?.source, 'tree-sitter');
      assert.ok(rsSyms.some((s) => s.symbol.includes('settle_invoice')));

      // Heuristic multi-language coverage (C#, Kotlin, Swift, Ruby)
      fs.writeFileSync(
        path.join(dir, 'src', 'Handler.cs'),
        ['public class Handler {', '  public Task<int> ComputeAsync(string id) {', '    return Task.FromResult(1);', '  }', '}'].join('\n'),
      );
      const csSyms = await mapDiffHunksToSymbols(dir, 'src/Handler.cs', '@@ -2,2 +2,2 @@');
      assert.equal(csSyms[0]?.symbol, 'ComputeAsync');

      fs.writeFileSync(path.join(dir, 'src', 'Main.kt'), 'suspend fun processEvent(id: String) {\n  println(id)\n}\n');
      const ktSyms = await mapDiffHunksToSymbols(dir, 'src/Main.kt', '@@ -1,3 +1,3 @@');
      assert.equal(ktSyms[0]?.symbol, 'processEvent');

      fs.writeFileSync(path.join(dir, 'src', 'Flow.swift'), 'func syncState() {\n  print("ok")\n}\n');
      const swiftSyms = await mapDiffHunksToSymbols(dir, 'src/Flow.swift', '@@ -1,2 +1,2 @@');
      assert.equal(swiftSyms[0]?.symbol, 'syncState');

      fs.writeFileSync(path.join(dir, 'src', 'worker.rb'), 'def run_job(id)\n  puts id\nend\n');
      const rbSyms = await mapDiffHunksToSymbols(dir, 'src/worker.rb', '@@ -1,2 +1,2 @@');
      assert.equal(rbSyms[0]?.symbol, 'run_job');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('applies .gitattributes linguist-generated and linguist-vendored overrides', () => {
    const rules = parseGitAttributesContent(
      [
        '# Mark snapshots as generated and unmark checked-in sdk',
        'src/snapshots/** linguist-generated=true',
        'dist/sdk.js linguist-generated=false',
        'vendor/** linguist-vendored',
      ].join('\n'),
    );

    assert.equal(classifyFilePath('src/snapshots/schema.ts', rules).category, 'generated');
    assert.equal(classifyFilePath('dist/sdk.js', rules).category, 'logic');
    assert.equal(classifyFilePath('vendor/legacy.go', rules).category, 'generated');

    const diffs = buildClassifiedDiffs(
      [{ filePath: 'src/snapshots/schema.ts', status: 'modified', additions: 5, deletions: 1, rawDiff: '' }],
      [],
      rules,
    );
    assert.equal(diffs[0]?.category, 'generated');
    assert.equal(diffs[0]?.collapsedByDefault, true);
  });
});
