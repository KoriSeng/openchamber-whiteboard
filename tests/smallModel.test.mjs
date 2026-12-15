import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { HostRequestError } from '@openchamber/sdk';

import {
  SMALL_MODEL_PROMPT_BUDGET,
  buildSmallModelHunkPrompt,
  buildSmallModelReviewPrompt,
  describeGenerateError,
  extractJsonObject,
  parseSmallModelHunkResponse,
  parseSmallModelReviewResponse,
} from '../src/shared/smallModel.ts';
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

describe('Small Model prompt building and response parsing', () => {
  it('prioritizes logic files, includes AST symbols, omits generated diffs, and enforces budget', () => {
    const hugeDiff = `+${'x'.repeat(SMALL_MODEL_PROMPT_BUDGET + 2000)}`;
    const files = [
      {
        filePath: 'dist/bundle.min.js',
        status: 'modified',
        category: 'generated',
        collapsedByDefault: true,
        additions: 1,
        deletions: 1,
        rawDiff: '+minified content',
        overrides: [],
      },
      {
        filePath: 'src/auth/login.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 12,
        deletions: 3,
        rawDiff: '@@ -1,3 +1,5 @@\n+export function verifyToken() { return true; }',
        overrides: [],
        hunkSymbols: [
          {
            symbol: 'verifyToken',
            kind: 'function',
            startLine: 2,
            endLine: 10,
            hunkStartLine: 1,
            hunkEndLine: 5,
            source: 'tree-sitter',
          },
        ],
      },
      {
        filePath: 'src/big.ts',
        status: 'modified',
        category: 'logic',
        collapsedByDefault: false,
        additions: 5000,
        deletions: 0,
        rawDiff: hugeDiff,
        overrides: [],
      },
    ];

    const built = buildSmallModelReviewPrompt('main', 'HEAD', files);
    assert.ok(built.prompt.length <= SMALL_MODEL_PROMPT_BUDGET + 120);
    assert.equal(built.truncated, true);
    assert.equal(built.totalFiles, 3);
    assert.ok(built.prompt.indexOf('src/big.ts') !== -1);
    assert.ok(built.prompt.includes('function verifyToken (L2-10)') || built.includedFiles < 3);
    assert.ok(!built.prompt.includes('+minified content'));
  });

  it('extracts JSON from plain text, markdown fences, and prose wrappers linearly', () => {
    assert.deepEqual(extractJsonObject('{"summary":"ok"}'), { summary: 'ok' });
    assert.deepEqual(extractJsonObject('```json\n{"summary":"fenced"}\n```'), {
      summary: 'fenced',
    });
    assert.deepEqual(
      extractJsonObject('Here is your draft:\n{"summary":"wrapped","nested":{"a":"}"}}\nThanks!'),
      { summary: 'wrapped', nested: { a: '}' } },
    );
    assert.throws(() => extractJsonObject('no json here'), /valid JSON object/i);
  });

  it('sanitizes hallucinated file paths and dangling edges in review responses', () => {
    const raw = JSON.stringify({
      summary: 'Refactored auth token verifier.',
      diagrams: [
        {
          id: 'arch-1',
          title: 'Auth Flow',
          type: 'architecture',
          nodes: [
            {
              id: 'n1',
              label: 'AuthService',
              kind: 'service',
              summary: 'Verifies JWT tokens',
              changeStatus: 'modified',
              anchor: { filePath: './src/auth/token.ts', startLine: 14, endLine: 28, symbol: 'verify' },
            },
            {
              id: 'n2',
              label: 'PhantomNode',
              kind: 'function',
              summary: 'Cites missing file',
              anchor: { filePath: 'src/does-not-exist.ts', startLine: 5 },
            },
          ],
          edges: [
            { id: 'e1', source: 'n1', target: 'n2', label: 'valid' },
            { id: 'e2', source: 'n1', target: 'missing-node', label: 'dangling' },
          ],
        },
      ],
      hunkOverrides: [
        {
          filePath: 'src/auth/token.ts',
          symbol: 'verify',
          importance: 'high',
          pseudocode: '1. Decode token\n2. Check expiry',
        },
        {
          filePath: 'src/hallucinated.ts',
          symbol: 'ghost',
          importance: 'low',
          pseudocode: 'should be filtered',
        },
      ],
      callouts: [
        {
          id: 'c1',
          severity: 'security',
          title: 'Clock skew check',
          body: 'Allows 30s tolerance.',
          anchor: { filePath: 'src/auth/token.ts', startLine: 20 },
        },
      ],
    });

    const parsed = parseSmallModelReviewResponse(raw, ['src/auth/token.ts']);
    assert.equal(parsed.summary, 'Refactored auth token verifier.');
    assert.equal(parsed.diagrams.length, 1);
    assert.equal(parsed.diagrams[0].nodes[0].anchor?.filePath, 'src/auth/token.ts');
    assert.equal(parsed.diagrams[0].nodes[1].anchor, undefined);
    assert.equal(parsed.diagrams[0].edges.length, 1);
    assert.equal(parsed.diagrams[0].edges[0].id, 'e1');
    assert.equal(parsed.hunkOverrides.length, 1);
    assert.equal(parsed.hunkOverrides[0].filePath, 'src/auth/token.ts');
    assert.equal(parsed.callouts.length, 1);
    assert.equal(parsed.callouts[0].severity, 'security');
  });

  it('builds and parses single-file hunk summarization prompts', () => {
    const prompt = buildSmallModelHunkPrompt({
      filePath: 'src/service/git.ts',
      status: 'modified',
      category: 'logic',
      collapsedByDefault: false,
      additions: 5,
      deletions: 2,
      rawDiff: '@@ -10,2 +10,5 @@\n+export function resolveDefaultDiffRefs() {}',
      overrides: [],
      hunkSymbols: [
        {
          symbol: 'resolveDefaultDiffRefs',
          kind: 'function',
          startLine: 10,
          endLine: 25,
          hunkStartLine: 10,
          hunkEndLine: 15,
          source: 'tree-sitter',
        },
      ],
    });
    assert.ok(prompt.includes('resolveDefaultDiffRefs'));

    const overrides = parseSmallModelHunkResponse(
      '```json\n{"overrides":[{"symbol":"resolveDefaultDiffRefs","importance":"medium","pseudocode":"Resolves base and head refs safely."}]}\n```',
      './src/service/git.ts',
    );
    assert.equal(overrides.length, 1);
    assert.equal(overrides[0].filePath, 'src/service/git.ts');
    assert.equal(overrides[0].symbol, 'resolveDefaultDiffRefs');
  });

  it('formats HostRequestError Small Model codes clearly', () => {
    assert.match(
      describeGenerateError(new HostRequestError('NO_MODEL', 'missing')),
      /No OpenChamber Small Model/i,
    );
    assert.match(
      describeGenerateError(new HostRequestError('NOT_GRANTED', 'denied')),
      /Model access permission was declined/i,
    );
    assert.match(
      describeGenerateError(new HostRequestError('MODEL_FAILED', 'timeout')),
      /timeout/i,
    );
    assert.match(
      describeGenerateError(new HostRequestError('UNSUPPORTED', 'old')),
      /does not support Small Model/i,
    );
  });
});

describe('Small Model service endpoints (/diff-preview, POST /reviews, POST /reviews/:id/overrides)', () => {
  const tempRoot = makeTempDir('whiteboard-sm-');
  const storeDir = path.join(tempRoot, 'store');
  const repoDir = path.join(tempRoot, 'repo');
  fs.mkdirSync(repoDir, { recursive: true });

  runGit(repoDir, ['init', '-b', 'main']);
  fs.mkdirSync(path.join(repoDir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(repoDir, 'src', 'app.ts'),
    'export function greet(name: string) {\n  return `hi ${name}`;\n}\n',
    'utf8',
  );
  runGit(repoDir, ['add', '.']);
  runGit(repoDir, ['commit', '-m', 'init']);
  runGit(repoDir, ['checkout', '-b', 'feat/quick-draft']);
  fs.writeFileSync(
    path.join(repoDir, 'src', 'app.ts'),
    'export function greet(name: string) {\n  const clean = name.trim();\n  return `hello ${clean}`;\n}\n',
    'utf8',
  );
  runGit(repoDir, ['add', '.']);
  runGit(repoDir, ['commit', '-m', 'update greet']);

  let child;
  let baseUrl = '';
  const token = 'test-sm-token-123';

  after(() => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('serves /diff-preview, creates a review via POST /reviews, and upserts hunk overrides', async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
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

    const unauth = await fetch(`${baseUrl}/diff-preview?dir=${encodeURIComponent(repoDir)}`);
    assert.equal(unauth.status, 401);

    const previewRes = await fetch(`${baseUrl}/diff-preview?dir=${encodeURIComponent(repoDir)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(previewRes.status, 200);
    const preview = await previewRes.json();
    assert.equal(preview.baseRef, 'main');
    assert.equal(preview.headRef, 'HEAD');
    assert.ok(typeof preview.headSha === 'string' && preview.headSha.length >= 7);
    assert.equal(preview.files.length, 1);
    assert.equal(preview.files[0].filePath, 'src/app.ts');

    const badCreate = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ baseRef: '--invalid', headRef: 'HEAD', summary: 'x' }),
    });
    assert.equal(badCreate.status, 400);

    const createRes = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        baseRef: preview.baseRef,
        headRef: preview.headRef,
        headSha: preview.headSha,
        summary: 'Draft review for greet refactor',
        diagrams: [],
        hunkOverrides: [
          {
            filePath: 'src/app.ts',
            symbol: 'greet',
            importance: 'low',
            pseudocode: 'Initial gist',
          },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const reviewId = created.review.id;
    assert.ok(reviewId.startsWith('rev_'));

    const overrideRes = await fetch(
      `${baseUrl}/reviews/${encodeURIComponent(reviewId)}/overrides?dir=${encodeURIComponent(repoDir)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          overrides: [
            {
              filePath: './src/app.ts',
              symbol: 'greet',
              importance: 'high',
              pseudocode: '1. Trim name\n2. Return greeting',
            },
          ],
        }),
      },
    );
    assert.equal(overrideRes.status, 200);
    const updated = await overrideRes.json();
    assert.equal(updated.review.hunkOverrides.length, 1);
    assert.equal(updated.review.hunkOverrides[0].importance, 'high');

    process.env.OPENCHAMBER_WHITEBOARD_DIR = storeDir;
    const saved = readReview(repoDir, reviewId);
    assert.ok(saved);
    assert.equal(saved.hunkOverrides[0].pseudocode, '1. Trim name\n2. Return greeting');

    const sanitizedCreateRes = await fetch(`${baseUrl}/reviews?dir=${encodeURIComponent(repoDir)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        baseRef: preview.baseRef,
        headRef: preview.headRef,
        summary: 'Sanitization check',
        extraMaliciousField: 'should-be-dropped',
        diagrams: [
          {
            id: 'd1',
            title: 'Flow',
            type: 'architecture',
            nodes: [
              {
                id: 'n1',
                label: 'App',
                kind: 'function',
                summary: 'Greets user',
                anchor: { filePath: '../etc/passwd', startLine: 1 },
              },
              {
                id: 'n2',
                label: 'Caller',
                kind: 'component',
                summary: 'Valid anchor',
                anchor: { filePath: './src/app.ts', startLine: 1, extra: 'ignored' },
              },
            ],
            edges: [
              { id: 'e1', source: 'n1', target: 'n2', label: 'ok' },
              { id: 'e2', source: 'n1', target: 'missing', label: 'dangling' },
            ],
          },
        ],
        decisions: [
          {
            id: 'dec1',
            title: 'Trim whitespace',
            rationale: 'Prevent empty padding',
            autonomy: 'agent-autonomous',
            anchors: [
              { filePath: '../secret', startLine: 1 },
              { filePath: 'src/app.ts', startLine: 2 },
            ],
          },
        ],
        callouts: [
          {
            id: 'c1',
            severity: 'info',
            title: 'Input trimmed',
            body: 'Whitespace is normalized.',
            anchor: { filePath: '/abs/path', startLine: 1 },
          },
        ],
      }),
    });
    assert.equal(sanitizedCreateRes.status, 201);
    const sanitized = await sanitizedCreateRes.json();
    assert.equal('extraMaliciousField' in sanitized.review, false);
    assert.equal(sanitized.review.diagrams[0].nodes[0].anchor, undefined);
    assert.equal(sanitized.review.diagrams[0].nodes[1].anchor.filePath, 'src/app.ts');
    assert.equal('extra' in sanitized.review.diagrams[0].nodes[1].anchor, false);
    assert.equal(sanitized.review.diagrams[0].edges.length, 1);
    assert.equal(sanitized.review.decisions[0].anchors.length, 1);
    assert.equal(sanitized.review.decisions[0].anchors[0].filePath, 'src/app.ts');
    assert.equal(sanitized.review.callouts[0].anchor, undefined);
  });
});
