import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { hasMessageKey, setLocale, translate } from '../src/shared/i18n.ts';
import {
  describeHostError,
  describeServiceRequestError,
  isServiceErrorCode,
  SERVICE_ERROR_CODES,
  SERVICE_WARNING_CODES,
  ServiceRequestError,
} from '../src/shared/serviceErrors.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

const EXPECTED_PARAMS = {
  BODY_TOO_LARGE: [],
  DIR_REQUIRED: [],
  PROJECT_DIR_NOT_FOUND: ['projectDir'],
  INVALID_INTEGER_PARAM: ['value'],
  BODY_INVALID_JSON: [],
  BODY_NOT_OBJECT: [],
  OVERRIDES_NOT_ARRAY: [],
  UNAUTHORIZED: [],
  INVALID_SESSION_EVENT: [],
  INVALID_DECISION_TRACKING: [],
  INVALID_BASE_REF: ['ref'],
  INVALID_HEAD_REF: ['ref'],
  SUMMARY_REQUIRED: [],
  INVALID_REVIEW_ID: ['reviewId'],
  REVIEW_NOT_FOUND: ['reviewId'],
  NO_VALID_OVERRIDES: [],
  INVALID_EXPORT_FORMAT: [],
  NOT_FOUND: [],
  INTERNAL_ERROR: [],
  INVALID_FILE_PATH: [],
  PATH_ESCAPES_PROJECT: [],
  SYMLINK_ESCAPES_PROJECT: [],
  FILE_NOT_FOUND: ['path'],
  NOT_REGULAR_FILE: ['path'],
  INVALID_TAGS: [],
};

function placeholders(text) {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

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

async function waitForExit(child) {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    child.once('exit', resolve);
    setTimeout(resolve, 1500);
  });
}

describe('service error codes and page-side mapping', () => {
  it('covers every service error code with en/zh messages and matching params', () => {
    assert.equal(SERVICE_ERROR_CODES.length, 25);
    assert.deepEqual(Object.keys(EXPECTED_PARAMS).sort(), [...SERVICE_ERROR_CODES].sort());
    assert.deepEqual([...SERVICE_WARNING_CODES], ['HOST_REJECTED_INSTRUCTIONS']);

    for (const code of SERVICE_ERROR_CODES) {
      assert.equal(isServiceErrorCode(code), true);
      const key = `serviceError.${code}`;
      assert.equal(hasMessageKey(key), true, `missing i18n key ${key}`);
      const en = translate('en', key);
      const zh = translate('zh-CN', key);
      const expected = [...(EXPECTED_PARAMS[code] ?? [])].sort();
      assert.deepEqual(placeholders(en), expected, `${code} en placeholders`);
      assert.deepEqual(placeholders(zh), expected, `${code} zh placeholders`);
    }

    assert.equal(isServiceErrorCode('NOT_A_CODE'), false);
    assert.equal(isServiceErrorCode(undefined), false);
  });

  it('localizes ServiceRequestError by code and falls back to the original message', () => {
    try {
      setLocale('zh-CN');
      const known = describeServiceRequestError(
        new ServiceRequestError('Invalid baseRef "bad".', 400, 'INVALID_BASE_REF', { ref: 'bad' }),
      );
      assert.equal(known.code, 'INVALID_BASE_REF');
      assert.equal(known.message, 'baseRef "bad" 无效。');
      assert.equal(known.needsApproval, false);

      // Interpolated values containing braces must not be misread as missing params.
      const bracey = describeServiceRequestError(
        new ServiceRequestError(
          'Project directory not found: /tmp/{id}',
          404,
          'PROJECT_DIR_NOT_FOUND',
          { projectDir: '/tmp/{id}' },
        ),
      );
      assert.equal(bracey.message, '未找到项目目录：/tmp/{id}');

      const missing = describeServiceRequestError(
        new ServiceRequestError('Invalid baseRef "bad".', 400, 'INVALID_BASE_REF'),
      );
      assert.equal(missing.message, 'Invalid baseRef "bad".');

      const wrongParam = describeServiceRequestError(
        new ServiceRequestError('Invalid baseRef "bad".', 400, 'INVALID_BASE_REF', { other: 'x' }),
      );
      assert.equal(wrongParam.message, 'Invalid baseRef "bad".');

      const unknown = describeServiceRequestError(
        new ServiceRequestError('Unknown failure', 400, 'SOMETHING_ELSE'),
      );
      assert.equal(unknown.message, 'Unknown failure');

      const legacy = describeServiceRequestError(new ServiceRequestError('legacy error', 500));
      assert.equal(legacy.message, 'legacy error');

      const hostNoService = describeHostError('NO_SERVICE', 'not approved');
      assert.equal(
        hostNoService.message,
        'Whiteboard 本地服务尚未获批准。请在 设置 → 扩展 中启用。',
      );
      assert.equal(hostNoService.needsApproval, true);

      const hostDisabled = describeHostError('DISABLED', 'disabled');
      assert.equal(hostDisabled.message, 'Whiteboard 扩展已在 设置 → 扩展 中禁用。');
      assert.equal(hostDisabled.needsApproval, false);
      assert.equal(describeHostError('TIMEOUT', 'timed out').message, 'TIMEOUT: timed out');

      setLocale('en');
      const knownEn = describeServiceRequestError(
        new ServiceRequestError('Invalid baseRef "bad".', 400, 'INVALID_BASE_REF', { ref: 'bad' }),
      );
      assert.equal(knownEn.message, 'Invalid baseRef "bad".');
      assert.equal(
        describeHostError('NO_SERVICE', 'x').message,
        'Whiteboard local service is not approved yet. Enable it in Settings → Extensions.',
      );
      assert.equal(
        describeHostError('DISABLED', 'x').message,
        'Whiteboard extension is disabled in Settings → Extensions.',
      );
    } finally {
      setLocale('en');
    }
  });

  it('emits stable error codes over HTTP with original error text preserved', async () => {
    const tempBase = makeTempDir('wb-service-errors-');
    const repoDir = path.join(tempBase, 'repo');
    const storeDir = path.join(tempBase, 'store');
    fs.mkdirSync(repoDir, { recursive: true });
    fs.mkdirSync(storeDir, { recursive: true });

    let child;
    try {
      const port = await getFreePort();
      const token = 'test-service-errors-token';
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

      const authHeaders = { Authorization: `Bearer ${token}` };
      const dirQuery = `dir=${encodeURIComponent(repoDir)}`;

      const unauthRes = await fetch(`${baseUrl}/health`);
      assert.equal(unauthRes.status, 401);
      const unauthBody = await unauthRes.json();
      assert.equal(unauthBody.code, 'UNAUTHORIZED');
      assert.equal(unauthBody.error, 'Unauthorized');

      const missingReviewRes = await fetch(
        `${baseUrl}/reviews/rev_missing/diff?${dirQuery}`,
        { headers: authHeaders },
      );
      assert.equal(missingReviewRes.status, 404);
      const missingReviewBody = await missingReviewRes.json();
      assert.equal(missingReviewBody.code, 'REVIEW_NOT_FOUND');
      assert.equal(missingReviewBody.error, 'Review "rev_missing" not found.');
      assert.equal(missingReviewBody.params?.reviewId, 'rev_missing');

      const badBaseRes = await fetch(`${baseUrl}/reviews?${dirQuery}`, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseRef: 'bad ref', summary: 'x' }),
      });
      assert.equal(badBaseRes.status, 400);
      const badBaseBody = await badBaseRes.json();
      assert.equal(badBaseBody.code, 'INVALID_BASE_REF');
      assert.equal(badBaseBody.error, 'Invalid baseRef "bad ref".');
      assert.equal(badBaseBody.params?.ref, 'bad ref');

      const badFormatRes = await fetch(
        `${baseUrl}/reviews/rev_e2e_export/export?${dirQuery}&format=pdf`,
        { headers: authHeaders },
      );
      assert.equal(badFormatRes.status, 400);
      const badFormatBody = await badFormatRes.json();
      assert.equal(badFormatBody.code, 'INVALID_EXPORT_FORMAT');
      assert.equal(badFormatBody.error, 'format must be "html" or "markdown".');

      const traversalRes = await fetch(`${baseUrl}/file?${dirQuery}&path=..%2Fx`, {
        headers: authHeaders,
      });
      assert.equal(traversalRes.status, 403);
      const traversalBody = await traversalRes.json();
      assert.equal(traversalBody.code, 'PATH_ESCAPES_PROJECT');
      assert.equal(traversalBody.error, 'Path escapes project directory.');

      const badHeadRes = await fetch(`${baseUrl}/diff-preview?${dirQuery}&head=-bad`, {
        headers: authHeaders,
      });
      assert.equal(badHeadRes.status, 400);
      const badHeadBody = await badHeadRes.json();
      assert.equal(badHeadBody.code, 'INVALID_HEAD_REF');
      assert.equal(badHeadBody.error, 'Invalid headRef "-bad".');
      assert.equal(badHeadBody.params?.ref, '-bad');
    } finally {
      if (child && child.exitCode === null) {
        child.kill('SIGTERM');
        await waitForExit(child);
      }
      fs.rmSync(tempBase, { recursive: true, force: true });
    }
  });
});
