import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  collectAnchoredFilePaths,
  computeVerificationProgress,
  findUnexplainedLogicFiles,
  matchesLensPath,
} from '../src/shared/coverage.ts';
import { getReviewFreshness } from '../src/service/git.ts';
import { readReview } from '../src/shared/storage.ts';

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

describe('v0.5 coverage, lenses, and verification helpers', () => {
  it('computes anchored paths, unexplained logic files, lens globs, and progress', () => {
    const review = {
      id: 'rev_cov_1',
      projectDir: '/tmp/proj',
      baseRef: 'main',
      headRef: 'HEAD',
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
      summary: 'Auth update',
      diagrams: [
        {
          id: 'diag_1',
          title: 'Arch',
          type: 'architecture',
          nodes: [
            {
              id: 'n1',
              label: 'AuthService',
              kind: 'service',
              summary: 'Validates JWT',
              anchor: { filePath: './src/auth/token.ts', startLine: 10 },
            },
          ],
          edges: [
            {
              id: 'e1',
              source: 'n1',
              target: 'n1',
              anchor: { filePath: 'src/auth/session.ts', startLine: 5 },
            },
          ],
        },
      ],
      hunkOverrides: [
        {
          filePath: 'src/auth/hash.ts',
          symbol: 'verifyHash',
          pseudocode: 'Checks salted SHA256 digest',
          importance: 'high',
        },
      ],
      decisions: [
        {
          id: 'dec_1',
          title: 'Use short expiry',
          rationale: 'Reduce replay window',
          autonomy: 'agent-autonomous',
          anchors: [{ filePath: 'src/auth/config.ts', startLine: 1 }],
        },
      ],
    };

    const anchored = collectAnchoredFilePaths(review);
    assert.deepEqual(
      [...anchored].sort(),
      ['src/auth/config.ts', 'src/auth/hash.ts', 'src/auth/session.ts', 'src/auth/token.ts'],
    );

    const files = [
      {
        filePath: 'src/auth/token.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 10,
        deletions: 2,
        rawDiff: '',
        overrides: [],
      },
      {
        filePath: 'src/billing/silentEdit.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 4,
        deletions: 1,
        rawDiff: '',
        overrides: [],
      },
      {
        filePath: 'tests/token.test.ts',
        status: 'added',
        category: 'test',
        collapsedByDefault: true,
        additions: 20,
        deletions: 0,
        rawDiff: '',
        overrides: [],
      },
    ];

    assert.deepEqual(findUnexplainedLogicFiles(review, files), ['src/billing/silentEdit.ts']);

    assert.equal(matchesLensPath('src/auth/token.ts', 'src/auth/'), true);
    assert.equal(matchesLensPath('src/auth/sub/token.ts', 'src/**/*.ts'), true);
    assert.equal(matchesLensPath('src/auth/token.ts', 'src/billing/**'), false);
    assert.equal(matchesLensPath('src/auth/token.ts', 'src/auth/*.ts'), true);

    const progress = computeVerificationProgress(files, new Set(['src/auth/token.ts']));
    assert.deepEqual(progress, {
      totalLogic: 2,
      verifiedLogic: 1,
      totalAll: 3,
      verifiedAll: 1,
      foldedNonLogic: 1,
    });
  });
});

describe('v0.5 headSha capture, whiteboard_set_lenses, and freshness tracking', () => {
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

  it('records headSha on review creation, stores lenses, and detects stale branches', async () => {
    const storeRoot = makeTempDir('oc-wb-v05-store-');
    const repoDir = makeTempDir('oc-wb-v05-repo-');
    tempDirs.push(storeRoot, repoDir);

    runGit(repoDir, ['init', '-b', 'main']);
    fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'src', 'app.ts'), 'export const v = 1;\n');
    runGit(repoDir, ['add', '.']);
    runGit(repoDir, ['commit', '-m', 'init']);

    runGit(repoDir, ['checkout', '-b', 'feat/v05']);
    fs.writeFileSync(path.join(repoDir, 'src', 'app.ts'), 'export const v = 2;\n');
    runGit(repoDir, ['add', '.']);
    runGit(repoDir, ['commit', '-m', 'feat 1']);

    const prevEnv = process.env.OPENCHAMBER_WHITEBOARD_DIR;
    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeRoot;
    let reviewId = '';
    let recordedHeadSha = '';

    try {
      const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?v5=${Date.now()}`);
      const registered = new Map();
      await mod.default.setup({
        directory: repoDir,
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
      const created = JSON.parse(
        (
          await createTool.execute(
            { baseRef: 'main', headRef: 'HEAD', summary: 'Feature v05 review' },
            { directory: repoDir },
          )
        ).content,
      );
      reviewId = created.reviewId;
      recordedHeadSha = created.headSha;
      assert.match(recordedHeadSha, /^[0-9a-f]{7,40}$/);

      const lensTool = registered.get('whiteboard_set_lenses');
      const lensRes = JSON.parse(
        (
          await lensTool.execute(
            {
              reviewId,
              lenses: [
                {
                  title: 'Core App',
                  description: 'Primary entry module changes',
                  filePaths: ['src/**'],
                },
              ],
            },
            { directory: repoDir },
          )
        ).content,
      );
      assert.equal(lensRes.lensCount, 1);

      const saved = readReview(repoDir, reviewId);
      assert.equal(saved?.headSha, recordedHeadSha);
      assert.equal(saved?.lenses?.[0]?.title, 'Core App');
      assert.equal(saved?.lenses?.[0]?.id, 'lens_1');

      const fresh = await getReviewFreshness(repoDir, 'HEAD', recordedHeadSha);
      assert.equal(fresh?.isStale, false);
      assert.equal(fresh?.commitsBehind, 0);

      // Advance branch by 2 commits to trigger staleness
      fs.writeFileSync(path.join(repoDir, 'src', 'app.ts'), 'export const v = 3;\n');
      runGit(repoDir, ['add', '.']);
      runGit(repoDir, ['commit', '-m', 'feat 2']);
      fs.writeFileSync(path.join(repoDir, 'src', 'app.ts'), 'export const v = 4;\n');
      runGit(repoDir, ['add', '.']);
      runGit(repoDir, ['commit', '-m', 'feat 3']);

      const stale = await getReviewFreshness(repoDir, 'HEAD', recordedHeadSha);
      assert.equal(stale?.isStale, true);
      assert.equal(stale?.commitsBehind, 2);
    } finally {
      if (prevEnv === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
      else process.env.OPENCHAMBER_WHITEBOARD_DIR = prevEnv;
    }

    // Verify service /diff returns freshness payload over HTTP
    const port = await getFreePort();
    const token = 'v05-token-456';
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

    const diffRes = await fetch(
      `${baseUrl}/reviews/${reviewId}/diff?dir=${encodeURIComponent(repoDir)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(diffRes.status, 200);
    const diffData = await diffRes.json();
    assert.equal(diffData.freshness?.isStale, true);
    assert.equal(diffData.freshness?.commitsBehind, 2);
    assert.equal(diffData.freshness?.recordedHeadSha, recordedHeadSha);
  });
});
