import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { mapDiffHunksToSymbols, parseDiffHunkRanges } from '../src/service/ast.ts';
import { readReview, writeReview } from '../src/shared/storage.ts';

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

describe('v0.2 & v0.3 plugin tools', () => {
  it('registers all 5 tools, upserts hunkOverrides, and persists validated decisions', async () => {
    const storeRoot = makeTempDir('oc-wb-v23-store-');
    const projDir = makeTempDir('oc-wb-v23-proj-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?v=${Date.now()}`);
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

      for (const expectedTool of [
        'whiteboard_add_decision',
        'whiteboard_add_diagram',
        'whiteboard_annotate_diff',
        'whiteboard_create_review',
        'whiteboard_list_reviews',
      ]) {
        assert.ok(registered.has(expectedTool), `Expected plugin tool ${expectedTool}`);
      }

      const createTool = registered.get('whiteboard_create_review');
      const { reviewId } = JSON.parse(
        (await createTool.execute({ baseRef: 'main', summary: 'v0.2/v0.3 test' }, { directory: projDir })).content,
      );

      const annotateTool = registered.get('whiteboard_annotate_diff');
      const firstAnnotate = JSON.parse(
        (
          await annotateTool.execute(
            {
              reviewId,
              overrides: [
                {
                  filePath: './src\\auth.ts',
                  symbol: 'AuthService.verify',
                  pseudocode: '1. Check expiry\n2. Verify signature',
                  importance: 'high',
                },
              ],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.equal(firstAnnotate.totalOverrides, 1);

      // Upsert same (filePath, symbol) should replace rather than duplicate
      const secondAnnotate = JSON.parse(
        (
          await annotateTool.execute(
            {
              reviewId,
              overrides: [
                {
                  filePath: 'src/auth.ts',
                  symbol: 'AuthService.verify',
                  pseudocode: '1. Check expiry\n2. Verify HMAC + issuer',
                  importance: 'high',
                  collapsedByDefault: false,
                },
              ],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.equal(secondAnnotate.totalOverrides, 1);

      const decisionTool = registered.get('whiteboard_add_decision');
      const badDecision = JSON.parse(
        (
          await decisionTool.execute(
            {
              reviewId,
              title: 'Bad',
              rationale: 'Missing line',
              autonomy: 'agent-autonomous',
              anchors: [{ filePath: 'src/auth.ts', startLine: 0 }],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.match(badDecision.error, /positive integer startLine/);

      const goodDecision = JSON.parse(
        (
          await decisionTool.execute(
            {
              reviewId,
              title: 'Use UTC month boundaries',
              rationale: 'Avoid local timezone drift across Coder containers',
              alternativesConsidered: ['Local Date constructor', 'Luxon dependency'],
              autonomy: 'agent-autonomous',
              anchors: [{ filePath: './src/auth.ts', startLine: 4, endLine: 9, symbol: 'AuthService.verify' }],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.ok(goodDecision.decisionId.startsWith('dec_'));
      assert.equal(goodDecision.totalDecisions, 1);

      const stored = readReview(projDir, reviewId);
      assert.equal(stored?.hunkOverrides.length, 1);
      assert.equal(stored?.hunkOverrides[0]?.filePath, 'src/auth.ts');
      assert.match(stored?.hunkOverrides[0]?.pseudocode ?? '', /HMAC \+ issuer/);
      assert.equal(stored?.decisions.length, 1);
      assert.deepEqual(stored?.decisions[0]?.alternativesConsidered, [
        'Local Date constructor',
        'Luxon dependency',
      ]);
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
      fs.rmSync(projDir, { recursive: true, force: true });
    }
  });
});

describe('v0.2 tree-sitter AST symbol mapper', () => {
  it('parses hunk ranges and maps TypeScript, Python, and heuristic fallback symbols', async () => {
    const hunks = parseDiffHunkRanges(
      '@@ -10,2 +12,4 @@ export class AuthService {\n+  return true;\n@@ -30 +35 @@ const helper = () => {\n+  return 1;',
    );
    assert.deepEqual(hunks, [
      { startLine: 12, endLine: 15, headerContext: 'export class AuthService {' },
      { startLine: 35, endLine: 35, headerContext: 'const helper = () => {' },
    ]);

    const repoDir = makeTempDir('oc-wb-ast-');
    try {
      fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
      fs.writeFileSync(
        path.join(repoDir, 'src', 'sample.ts'),
        [
          'export class AuthService {',
          '  verify(token: string): boolean {',
          '    return token.length > 0;',
          '  }',
          '}',
          '',
          'export const formatUser = (id: string) => {',
          '  return id.trim();',
          '};',
        ].join('\n'),
      );
      fs.writeFileSync(
        path.join(repoDir, 'src', 'worker.py'),
        ['def process_job(job_id):', '    return job_id.strip()', ''].join('\n'),
      );
      fs.writeFileSync(
        path.join(repoDir, 'src', 'lib.rs'),
        ['pub fn compute_hash(input: &str) -> usize {', '    input.len()', '}'].join('\n'),
      );

      const tsSymbols = await mapDiffHunksToSymbols(
        repoDir,
        'src/sample.ts',
        '@@ -2,1 +3,1 @@\n+    return token.length > 0;\n@@ -7,1 +8,1 @@\n+  return id.trim();',
      );
      assert.equal(tsSymbols.length, 2);
      assert.equal(tsSymbols[0]?.symbol, 'AuthService.verify');
      assert.equal(tsSymbols[0]?.kind, 'method');
      assert.equal(tsSymbols[0]?.source, 'tree-sitter');
      assert.equal(tsSymbols[1]?.symbol, 'formatUser');
      assert.equal(tsSymbols[1]?.kind, 'function');
      assert.equal(tsSymbols[1]?.source, 'tree-sitter');

      const pySymbols = await mapDiffHunksToSymbols(
        repoDir,
        'src/worker.py',
        '@@ -1,1 +2,1 @@\n+    return job_id.strip()',
      );
      assert.equal(pySymbols.length, 1);
      assert.equal(pySymbols[0]?.symbol, 'process_job');
      assert.equal(pySymbols[0]?.source, 'tree-sitter');

      const rsSymbols = await mapDiffHunksToSymbols(
        repoDir,
        'src/lib.rs',
        '@@ -1,1 +2,1 @@\n+    input.len()',
      );
      assert.equal(rsSymbols.length, 1);
      assert.equal(rsSymbols[0]?.symbol, 'compute_hash');
      assert.equal(rsSymbols[0]?.source, 'tree-sitter');
    } finally {
      fs.rmSync(repoDir, { recursive: true, force: true });
    }
  });
});

describe('v0.2 & v0.3 built service/main.js enrichment', () => {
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

  it('returns tree-sitter hunkSymbols, hunkOverrides, and decisions from built service', async () => {
    const storeRoot = makeTempDir('oc-wb-v23-svc-store-');
    const repoDir = makeTempDir('oc-wb-v23-svc-repo-');
    tempDirs.push(storeRoot, repoDir);

    const git = (args) =>
      execFileSync('git', args, {
        cwd: repoDir,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.com',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.com',
        },
      });

    git(['init', '-b', 'main']);
    fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(repoDir, 'src', 'engine.ts'),
      'export function runEngine() {\n  return 0;\n}\n',
    );
    fs.writeFileSync(
      path.join(repoDir, 'src', 'helper.py'),
      'def normalize_name(val):\n    return val\n',
    );
    git(['add', '-A']);
    git(['commit', '-m', 'init']);

    git(['checkout', '-b', 'feat/ast']);
    fs.writeFileSync(
      path.join(repoDir, 'src', 'engine.ts'),
      'export function runEngine(input: string) {\n  return input.length;\n}\n',
    );
    fs.writeFileSync(
      path.join(repoDir, 'src', 'helper.py'),
      'def normalize_name(val):\n    return val.strip().lower()\n',
    );
    git(['add', '-A']);
    git(['commit', '-m', 'feat: update engine and helper']);

    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    writeReview({
      id: 'rev_v23_1',
      projectDir: repoDir,
      baseRef: 'main',
      headRef: 'HEAD',
      createdAt: '2026-03-01T00:00:00.000Z',
      updatedAt: '2026-03-01T00:00:00.000Z',
      summary: 'Engine + helper update',
      diagrams: [],
      hunkOverrides: [
        {
          filePath: 'src/engine.ts',
          symbol: 'runEngine',
          pseudocode: 'Return trimmed length of input string',
          importance: 'high',
        },
      ],
      decisions: [
        {
          id: 'dec_1',
          title: 'Normalize helper casing',
          rationale: 'Prevent duplicate keys across case-insensitive lookups',
          autonomy: 'agent-autonomous',
          anchors: [{ filePath: 'src/helper.py', startLine: 1, endLine: 2, symbol: 'normalize_name' }],
        },
      ],
    });
    if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
    else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;

    const port = await getFreePort();
    const token = 'v23-token-456';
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
    const headers = { Authorization: `Bearer ${token}` };

    const reviewRes = await fetch(`${baseUrl}/reviews/rev_v23_1?dir=${encodeURIComponent(repoDir)}`, {
      headers,
    });
    assert.equal(reviewRes.status, 200);
    const reviewData = await reviewRes.json();
    assert.equal(reviewData.hunkOverrides.length, 1);
    assert.equal(reviewData.decisions.length, 1);

    const diffRes = await fetch(`${baseUrl}/reviews/rev_v23_1/diff?dir=${encodeURIComponent(repoDir)}`, {
      headers,
    });
    assert.equal(diffRes.status, 200);
    const diffData = await diffRes.json();
    const byPath = new Map(diffData.files.map((f) => [f.filePath, f]));

    const engineDiff = byPath.get('src/engine.ts');
    assert.equal(engineDiff.overrides.length, 1);
    assert.equal(engineDiff.hunkSymbols[0].symbol, 'runEngine');
    assert.equal(engineDiff.hunkSymbols[0].source, 'tree-sitter');

    const pyDiff = byPath.get('src/helper.py');
    assert.equal(pyDiff.hunkSymbols[0].symbol, 'normalize_name');
    assert.equal(pyDiff.hunkSymbols[0].source, 'tree-sitter');
  });
});
