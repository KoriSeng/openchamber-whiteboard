import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  DEFAULT_AUTO_REVIEW_MODE,
  DEFAULT_MIN_LOGIC_FILES,
  evaluateReviewNudge,
  parseAutoReviewSettings,
} from '../src/shared/nudge.ts';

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

describe('Auto-review settings, nudge evaluation, and bundled skill', () => {
  it('parses and clamps auto-review settings with safe defaults', () => {
    assert.deepEqual(parseAutoReviewSettings(undefined), {
      mode: DEFAULT_AUTO_REVIEW_MODE,
      minLogicFiles: DEFAULT_MIN_LOGIC_FILES,
    });
    assert.deepEqual(parseAutoReviewSettings({ mode: 'invalid', minLogicFiles: 0 }), {
      mode: 'nudge',
      minLogicFiles: 1,
    });
    assert.deepEqual(parseAutoReviewSettings({ mode: 'auto-draft', minLogicFiles: 999 }), {
      mode: 'auto-draft',
      minLogicFiles: 50,
    });
  });

  it('evaluates nudge and auto-draft triggers across modes, thresholds, freshness, and dismissals', () => {
    const status = {
      baseRef: 'main',
      headRef: 'HEAD',
      headSha: 'abc1234',
      totalFiles: 5,
      logicFiles: 3,
      totalAdditions: 42,
      totalDeletions: 8,
      hasFreshReview: false,
    };

    assert.deepEqual(
      evaluateReviewNudge(status, { mode: 'nudge', minLogicFiles: 3 }, null),
      {
        shouldNudge: true,
        shouldAutoDraft: false,
        badgeCount: 3,
        statusKey: 'main:abc1234',
      },
    );

    assert.deepEqual(
      evaluateReviewNudge(status, { mode: 'auto-draft', minLogicFiles: 3 }, null),
      {
        shouldNudge: false,
        shouldAutoDraft: true,
        badgeCount: 3,
        statusKey: 'main:abc1234',
      },
    );

    assert.equal(
      evaluateReviewNudge(status, { mode: 'off', minLogicFiles: 3 }, null).badgeCount,
      null,
    );
    assert.equal(
      evaluateReviewNudge(status, { mode: 'nudge', minLogicFiles: 4 }, null).shouldNudge,
      false,
    );
    assert.equal(
      evaluateReviewNudge({ ...status, hasFreshReview: true }, { mode: 'nudge', minLogicFiles: 3 }, null)
        .shouldNudge,
      false,
    );
    assert.equal(
      evaluateReviewNudge(status, { mode: 'nudge', minLogicFiles: 3 }, 'main:abc1234').shouldNudge,
      false,
    );
  });

  it('ships a valid skills/whiteboard-review/SKILL.md with frontmatter', () => {
    const skillPath = path.join(ROOT, 'skills', 'whiteboard-review', 'SKILL.md');
    assert.ok(fs.existsSync(skillPath));
    const text = fs.readFileSync(skillPath, 'utf8');
    assert.match(text, /^---\n[\s\S]*name:\s*whiteboard-review/m);
    assert.match(text, /description:\s*.+/);
    assert.match(text, /whiteboard_create_review/);
  });
});

describe('GET /change-status service endpoint', () => {
  const tempRoot = makeTempDir('whiteboard-nudge-');
  const storeDir = path.join(tempRoot, 'store');
  const repoDir = path.join(tempRoot, 'repo');
  fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repoDir, 'docs'), { recursive: true });

  runGit(repoDir, ['init', '-b', 'main']);
  fs.writeFileSync(path.join(repoDir, 'src', 'a.ts'), 'export const a = 1;\n', 'utf8');
  runGit(repoDir, ['add', '.']);
  runGit(repoDir, ['commit', '-m', 'base commit']);

  runGit(repoDir, ['checkout', '-b', 'feat/multi-file']);
  fs.writeFileSync(path.join(repoDir, 'src', 'a.ts'), 'export const a = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, 'src', 'b.ts'), 'export const b = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, 'src', 'c.ts'), 'export const c = 3;\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, 'src', 'a.test.ts'), 'export const t = 1;\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, 'docs', 'guide.md'), '# Notes\n', 'utf8');
  runGit(repoDir, ['add', '.']);
  runGit(repoDir, ['commit', '-m', 'three logic files plus test and doc']);

  let child;
  const token = 'test-nudge-token';

  after(() => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('counts changed logic vs non-logic files and flips hasFreshReview once reviewed', async () => {
    const port = await getFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    child = spawn('node', [path.join(ROOT, 'service', 'main.js')], {
      env: {
        ...process.env,
        OPENCHAMBER_SERVICE_PORT: String(port),
        OPENCHAMBER_SERVICE_TOKEN: token,
        OPENCHAMBER_WHITEBOARD_DIR: storeDir,
      },
      stdio: 'pipe',
    });

    await waitForHealth(baseUrl, token);

    const statusBeforeRes = await fetch(
      `${baseUrl}/change-status?dir=${encodeURIComponent(repoDir)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(statusBeforeRes.status, 200);
    const statusBefore = await statusBeforeRes.json();
    assert.equal(statusBefore.baseRef, 'main');
    assert.equal(statusBefore.totalFiles, 5);
    assert.equal(statusBefore.logicFiles, 3);
    assert.equal(statusBefore.totalAdditions, 5);
    assert.equal(statusBefore.totalDeletions, 1);
    assert.equal(statusBefore.hasFreshReview, false);
    assert.ok(typeof statusBefore.headSha === 'string' && statusBefore.headSha.length >= 7);

    const createRes = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        baseRef: statusBefore.baseRef,
        headRef: statusBefore.headRef,
        headSha: statusBefore.headSha,
        summary: 'Covers multi-file work',
        diagrams: [],
      }),
    });
    assert.equal(createRes.status, 201);

    const statusAfterRes = await fetch(
      `${baseUrl}/change-status?dir=${encodeURIComponent(repoDir)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(statusAfterRes.status, 200);
    const statusAfter = await statusAfterRes.json();
    assert.equal(statusAfter.hasFreshReview, true);
  });
});
