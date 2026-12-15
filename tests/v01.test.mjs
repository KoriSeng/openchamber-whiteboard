import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  isValidReviewId,
  listReviews,
  projectHash,
  readReview,
  writeReview,
} from '../src/shared/storage.ts';
import { buildClassifiedDiffs, classifyFilePath } from '../src/service/classifier.ts';
import {
  PathTraversalError,
  isValidGitRef,
  resolveSafeProjectPath,
} from '../src/service/git.ts';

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

describe('storage', () => {
  it('computes deterministic project hashes, validates IDs, and sorts newest first', () => {
    const storeRoot = makeTempDir('oc-wb-store-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const proj = '/tmp/example-project';
      assert.equal(projectHash(proj), projectHash('/tmp/example-project/'));
      assert.equal(projectHash(proj).length, 16);

      assert.equal(isValidReviewId('rev_123-abc'), true);
      assert.equal(isValidReviewId('../escape'), false);
      assert.equal(isValidReviewId('a/b'), false);
      assert.equal(isValidReviewId(''), false);

      const older = {
        id: 'rev_older',
        projectDir: proj,
        baseRef: 'main',
        headRef: 'HEAD',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        summary: 'Older review',
        diagrams: [],
        hunkOverrides: [],
        decisions: [],
      };
      const newer = {
        ...older,
        id: 'rev_newer',
        createdAt: '2026-01-02T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        summary: 'Newer review',
      };

      writeReview(older);
      writeReview(newer);

      const loaded = readReview(proj, 'rev_newer');
      assert.equal(loaded?.summary, 'Newer review');
      assert.equal(readReview(proj, 'does_not_exist'), null);

      const list = listReviews(proj);
      assert.deepEqual(
        list.map((r) => r.id),
        ['rev_newer', 'rev_older'],
      );
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
    }
  });
});

describe('classifier', () => {
  it('classifies logic, test, docs, config, and generated files accurately', () => {
    assert.deepEqual(classifyFilePath('src/auth/token.ts'), {
      category: 'logic',
      collapsedByDefault: false,
    });
    assert.deepEqual(classifyFilePath('src/auth/token.test.ts'), {
      category: 'test',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('__tests__/login.spec.tsx'), {
      category: 'test',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('README.md'), {
      category: 'docs',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('docs/architecture.mdx'), {
      category: 'docs',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('package.json'), {
      category: 'config',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('package-lock.json'), {
      category: 'generated',
      collapsedByDefault: true,
    });
    assert.deepEqual(classifyFilePath('dist/bundle.min.js'), {
      category: 'generated',
      collapsedByDefault: true,
    });

    const ordered = buildClassifiedDiffs([
      { filePath: 'README.md', status: 'modified', additions: 2, deletions: 1, rawDiff: '' },
      { filePath: 'src/b.ts', status: 'modified', additions: 5, deletions: 2, rawDiff: '' },
      { filePath: 'src/a.test.ts', status: 'added', additions: 10, deletions: 0, rawDiff: '' },
      { filePath: 'src/a.ts', status: 'added', additions: 20, deletions: 0, rawDiff: '' },
    ]);
    assert.deepEqual(
      ordered.map((f) => f.filePath),
      ['src/a.ts', 'src/b.ts', 'README.md', 'src/a.test.ts'],
    );
  });
});

describe('git safety', () => {
  it('blocks dangerous git refs and path traversal / symlink escapes', () => {
    assert.equal(isValidGitRef('main'), true);
    assert.equal(isValidGitRef('feature/auth-v2'), true);
    assert.equal(isValidGitRef('HEAD~1'), true);

    assert.equal(isValidGitRef('-p'), false);
    assert.equal(isValidGitRef('--exec=id'), false);
    assert.equal(isValidGitRef('main..HEAD'), false);
    assert.equal(isValidGitRef(''), false);

    const workspace = makeTempDir('oc-wb-safe-');
    const outside = makeTempDir('oc-wb-out-');
    try {
      fs.mkdirSync(path.join(workspace, 'src'), { recursive: true });
      fs.writeFileSync(path.join(workspace, 'src', 'index.ts'), 'export const x = 1;\n');
      fs.writeFileSync(path.join(outside, 'secret.txt'), 'secret\n');
      fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(workspace, 'src', 'leak.txt'));

      const okPath = resolveSafeProjectPath(workspace, 'src/index.ts');
      assert.equal(okPath, path.join(workspace, 'src', 'index.ts'));

      assert.throws(() => resolveSafeProjectPath(workspace, '../outside'), PathTraversalError);
      assert.throws(() => resolveSafeProjectPath(workspace, '/etc/passwd'), PathTraversalError);
      assert.throws(() => resolveSafeProjectPath(workspace, 'src/leak.txt'), PathTraversalError);
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });
});

describe('built plugin/index.js', () => {
  it('registers tools and persists validated reviews and diagrams', async () => {
    const storeRoot = makeTempDir('oc-wb-plugin-store-');
    const projDir = makeTempDir('oc-wb-plugin-proj-');
    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?t=${Date.now()}`);
      const plugin = mod.default;
      assert.equal(plugin.id, 'openchamber-whiteboard');

      const registered = new Map();
      await plugin.setup({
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

      assert.ok(registered.has('whiteboard_create_review'));
      assert.ok(registered.has('whiteboard_add_diagram'));
      assert.ok(registered.has('whiteboard_list_reviews'));

      const createTool = registered.get('whiteboard_create_review');
      const createRes = JSON.parse(
        (await createTool.execute({ baseRef: 'main', summary: 'Auth refactor' }, { directory: projDir })).content,
      );
      assert.ok(createRes.reviewId.startsWith('rev_'));

      const addTool = registered.get('whiteboard_add_diagram');
      const badEdgeRes = JSON.parse(
        (
          await addTool.execute(
            {
              reviewId: createRes.reviewId,
              title: 'Invalid',
              type: 'architecture',
              nodes: [{ id: 'n1', label: 'API', kind: 'service', summary: 'Entry' }],
              edges: [{ id: 'e1', source: 'n1', target: 'missing' }],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.match(badEdgeRes.error, /missing target node/);

      const goodDiagRes = JSON.parse(
        (
          await addTool.execute(
            {
              reviewId: createRes.reviewId,
              title: 'Auth Flow',
              type: 'sequence',
              nodes: [
                {
                  id: 'client',
                  label: 'Client',
                  kind: 'actor',
                  summary: 'Sends bearer token',
                },
                {
                  id: 'verifier',
                  label: 'Token Verifier',
                  kind: 'function',
                  summary: 'Validates JWT signature',
                  changeStatus: 'modified',
                  anchor: { filePath: 'src/auth.ts', startLine: 2, endLine: 4, symbol: 'verify' },
                },
              ],
              edges: [{ id: 'e1', source: 'client', target: 'verifier', label: 'Bearer', order: 1 }],
            },
            { directory: projDir },
          )
        ).content,
      );
      assert.equal(goodDiagRes.nodeCount, 2);
      assert.equal(goodDiagRes.edgeCount, 1);

      const listTool = registered.get('whiteboard_list_reviews');
      const listRes = JSON.parse((await listTool.execute({}, { directory: projDir })).content);
      assert.equal(listRes.reviews.length, 1);
      assert.equal(listRes.reviews[0].diagramCount, 1);
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
      fs.rmSync(storeRoot, { recursive: true, force: true });
      fs.rmSync(projDir, { recursive: true, force: true });
    }
  });
});

describe('built service/main.js', () => {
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

  it('serves authenticated endpoints, classified git diffs, snippets, and session-events', async () => {
    const storeRoot = makeTempDir('oc-wb-svc-store-');
    const repoDir = makeTempDir('oc-wb-svc-repo-');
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
    fs.writeFileSync(path.join(repoDir, 'src', 'auth.ts'), 'export function verify() {\n  return false;\n}\n');
    fs.writeFileSync(path.join(repoDir, 'README.md'), '# Demo\n');
    git(['add', '-A']);
    git(['commit', '-m', 'init']);

    git(['checkout', '-b', 'feat/auth']);
    fs.writeFileSync(
      path.join(repoDir, 'src', 'auth.ts'),
      'export function verify(token: string) {\n  return token.length > 0;\n}\n',
    );
    fs.writeFileSync(
      path.join(repoDir, 'src', 'auth.test.ts'),
      'import assert from "node:assert";\nassert.ok(true);\n',
    );
    fs.writeFileSync(path.join(repoDir, 'README.md'), '# Demo\nUpdated docs.\n');
    git(['add', '-A']);
    git(['commit', '-m', 'feat: update auth']);

    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    writeReview({
      id: 'rev_svc_1',
      projectDir: repoDir,
      baseRef: 'main',
      headRef: 'HEAD',
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-02-01T00:00:00.000Z',
      summary: 'Feature branch review',
      diagrams: [],
      hunkOverrides: [],
      decisions: [],
    });
    if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
    else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;

    const port = await getFreePort();
    const token = 'test-secret-token-123';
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

    const authHeaders = { Authorization: `Bearer ${token}` };

    const unauth = await fetch(`${baseUrl}/health`);
    assert.equal(unauth.status, 401);

    const badAuth = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      headers: { Authorization: 'Bearer wrong' },
    });
    assert.equal(badAuth.status, 401);

    const listResp = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      headers: authHeaders,
    });
    assert.equal(listResp.status, 200);
    const listData = await listResp.json();
    assert.equal(listData.reviews.length, 1);
    assert.equal(listData.reviews[0].id, 'rev_svc_1');

    const detailResp = await fetch(`${baseUrl}/reviews/rev_svc_1?dir=${encodeURIComponent(repoDir)}`, {
      headers: authHeaders,
    });
    assert.equal(detailResp.status, 200);
    const detailData = await detailResp.json();
    assert.equal(detailData.baseRef, 'main');

    const diffResp = await fetch(`${baseUrl}/reviews/rev_svc_1/diff?dir=${encodeURIComponent(repoDir)}`, {
      headers: authHeaders,
    });
    assert.equal(diffResp.status, 200);
    const diffData = await diffResp.json();
    assert.equal(diffData.files.length, 3);

    const byPath = new Map(diffData.files.map((f) => [f.filePath, f]));
    assert.equal(byPath.get('src/auth.ts').category, 'logic');
    assert.equal(byPath.get('src/auth.ts').collapsedByDefault, false);
    assert.match(byPath.get('src/auth.ts').rawDiff, /token\.length > 0/);
    assert.equal(byPath.get('src/auth.test.ts').category, 'test');
    assert.equal(byPath.get('src/auth.test.ts').collapsedByDefault, true);
    assert.equal(byPath.get('README.md').category, 'docs');
    assert.equal(byPath.get('README.md').collapsedByDefault, true);

    const snippetResp = await fetch(
      `${baseUrl}/file?dir=${encodeURIComponent(repoDir)}&path=${encodeURIComponent('src/auth.ts')}&start=1&end=2`,
      { headers: authHeaders },
    );
    assert.equal(snippetResp.status, 200);
    const snippetData = await snippetResp.json();
    assert.equal(snippetData.lines.length, 2);
    assert.equal(snippetData.lines[0].lineNumber, 1);
    assert.match(snippetData.lines[0].text, /verify/);

    const traversalResp = await fetch(
      `${baseUrl}/file?dir=${encodeURIComponent(repoDir)}&path=${encodeURIComponent('../escape.txt')}`,
      { headers: authHeaders },
    );
    assert.equal(traversalResp.status, 403);

    const eventResp = await fetch(`${baseUrl}/session-events`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        v: 1,
        requestId: 'req_1',
        event: {
          id: 'ev_1',
          type: 'turn-finished',
          at: Date.now(),
          session: { id: 'sess_1', parentId: null },
          project: { directory: repoDir },
          linked: [],
        },
      }),
    });
    assert.equal(eventResp.status, 200);
    assert.deepEqual(await eventResp.json(), { ok: true });
  });
});
