import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { exportReviewToHtml } from '../src/shared/exportHtml.ts';
import { EN, hasMessageKey } from '../src/shared/i18n.ts';
import { ZH_CN } from '../src/shared/locales/zh-CN.ts';
import {
  KIND_DISPLAY_ORDER,
  filterSummariesByTag,
  findCurrentTag,
  groupByKind,
  listKindOptions,
  matchesTagFilters,
  matchesTitle,
  normalizeDirPath,
  resolveAutoKind,
  selectTagViewSummaries,
} from '../src/page/reviewGroups.ts';
import {
  DEFAULT_TAGS_FILE,
  MAX_CONFIG_DEFAULT_TAGS,
  MAX_TAGS_PER_REVIEW,
  TAG_KINDS,
  applyTagEdits,
  buildAutoTags,
  firstTagOfKind,
  mergeReviewTags,
  normalizeTag,
  normalizeTags,
  parseExplicitTags,
  parseTag,
  sanitizeTagValue,
  tagKind,
  tagValue,
} from '../src/shared/tags.ts';
import {
  getProjectStoreDir,
  listAllReviews,
  listReviews,
  readDefaultTags,
  readReview,
  toReviewSummary,
  updateReviewTags,
  writeReview,
} from '../src/shared/storage.ts';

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

async function waitForExit(child) {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    child.once('exit', resolve);
    setTimeout(resolve, 1500);
  });
}

function localDateTag(date = new Date()) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `date:${y}-${m}-${d}`;
}

function withStore(storeDir, fn) {
  const prev = process.env.OPENCHAMBER_WHITEBOARD_DIR;
  process.env.OPENCHAMBER_WHITEBOARD_DIR = storeDir;
  const restore = () => {
    if (prev === undefined) delete process.env.OPENCHAMBER_WHITEBOARD_DIR;
    else process.env.OPENCHAMBER_WHITEBOARD_DIR = prev;
  };
  try {
    const result = fn();
    if (result && typeof result.then === 'function') {
      return result.finally(restore);
    }
    restore();
    return result;
  } catch (err) {
    restore();
    throw err;
  }
}

function makeSummary(id, projectDir, tags, extra = {}) {
  return {
    id,
    projectDir,
    mode: 'explain',
    baseRef: '',
    headRef: 'HEAD',
    summary: extra.summary ?? `Review ${id}`,
    diagramCount: 0,
    decisionCount: 0,
    createdAt: extra.createdAt ?? '2026-12-24T00:00:00.000Z',
    updatedAt: extra.updatedAt ?? '2026-12-24T00:00:00.000Z',
    ...(tags !== undefined ? { tags } : {}),
  };
}

function baseReview(id, projectDir, extra = {}) {
  return {
    id,
    projectDir,
    mode: 'explain',
    baseRef: '',
    headRef: 'HEAD',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    summary: `Review ${id}`,
    diagrams: [],
    hunkOverrides: [],
    decisions: [],
    ...extra,
  };
}

async function loadPluginTools(directory) {
  const mod = await import(`${pathToFileURL(path.join(ROOT, 'plugin', 'index.js')).href}?tags=${Date.now()}`);
  const registered = new Map();
  await mod.default.setup({
    directory,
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
  return registered;
}

describe('tags shared helpers (T1-T4)', () => {
  it('T1 validates, parses, and splits tags', () => {
    assert.deepEqual([...TAG_KINDS], ['task', 'pr', 'repo', 'session', 'project', 'date', 'user']);

    assert.equal(normalizeTag('task:task-yszmld'), 'task:task-yszmld');
    assert.equal(normalizeTag('pr:123'), 'pr:123');
    assert.equal(normalizeTag('repo:a/b'), 'repo:a/b');
    assert.equal(normalizeTag('session:ses_abc'), 'session:ses_abc');
    assert.equal(normalizeTag('date:2026-12-24'), 'date:2026-12-24');
    assert.equal(normalizeTag('custom-kind:v'), 'custom-kind:v');
    assert.equal(normalizeTag('TASK:Upper'), 'task:Upper');
    assert.equal(normalizeTag('  user:Li Aojie  '), 'user:Li Aojie');

    assert.equal(normalizeTag('no-colon'), null);
    assert.equal(normalizeTag(':value'), null);
    assert.equal(normalizeTag('task:'), null);
    assert.equal(normalizeTag('task:   '), null);
    assert.equal(normalizeTag('date:2026/12/24'), null);
    assert.equal(normalizeTag('task:a\nb'), null);
    assert.equal(normalizeTag(`task:${'x'.repeat(121)}`), null);
    assert.equal(normalizeTag('task:a\\b'), null);
    assert.equal(normalizeTag('task:a:b'), null);
    assert.equal(normalizeTag('1bad:x'), null);
    assert.equal(normalizeTag('abcdefghijklmnopq:x'), null);
    assert.equal(normalizeTag(42), null);
    assert.equal(normalizeTag(null), null);

    assert.deepEqual(parseTag('task:task-yszmld'), { kind: 'task', value: 'task-yszmld' });
    assert.equal(parseTag('invalid'), null);
    assert.equal(tagKind('pr:12'), 'pr');
    assert.equal(tagKind('invalid'), '');
    assert.equal(tagValue('pr:12'), '12');
    assert.equal(tagValue('invalid'), '');
    assert.equal(firstTagOfKind(['project:p', 'task:a', 'task:b'], 'task'), 'task:a');
    assert.equal(firstTagOfKind(['project:p'], 'task'), null);
    assert.equal(firstTagOfKind(undefined, 'task'), null);

    assert.equal(sanitizeTagValue('my app:1'), 'my-app-1');
    assert.equal(sanitizeTagValue('a\\b'), 'a-b');
    assert.equal(sanitizeTagValue('plain-name'), 'plain-name');
  });

  it('T2 dedupes tags and strictly parses explicit tag arrays', () => {
    assert.deepEqual(normalizeTags(['pr:1', 'pr:1', 'bad', 'task:a', 'PR:1']), ['pr:1', 'task:a']);
    assert.deepEqual(normalizeTags(undefined), []);

    assert.deepEqual(parseExplicitTags(undefined), { ok: true, tags: [] });
    assert.deepEqual(parseExplicitTags(null), { ok: true, tags: [] });
    assert.deepEqual(parseExplicitTags(['task:a', 'task:a', 'pr:1']), { ok: true, tags: ['task:a', 'pr:1'] });
    assert.equal(parseExplicitTags('task:a').ok, false);
    assert.equal(parseExplicitTags([1]).ok, false);
    assert.equal(parseExplicitTags(['bad']).ok, false);
    assert.equal(parseExplicitTags(['task:a', 7]).ok, false);

    const thirtyTwo = Array.from({ length: MAX_TAGS_PER_REVIEW }, (_, i) => `pr:${i}`);
    assert.equal(parseExplicitTags(thirtyTwo).ok, true);
    assert.equal(parseExplicitTags(thirtyTwo).tags.length, MAX_TAGS_PER_REVIEW);
    const thirtyThree = [...thirtyTwo, `pr:${MAX_TAGS_PER_REVIEW}`];
    assert.deepEqual(parseExplicitTags(thirtyThree), { ok: false, reason: 'limit' });
  });

  it('T3 builds auto tags with sanitized project basename, local date, and optional session', () => {
    const now = new Date(2026, 11, 24, 12, 0, 0);
    assert.deepEqual(buildAutoTags('C:\\work\\my app:1', { now }), [
      'project:my-app-1',
      'date:2026-12-24',
    ]);
    assert.deepEqual(buildAutoTags('/srv/repos/whiteboard-app', { now, sessionId: 'ses_1' }), [
      'project:whiteboard-app',
      'date:2026-12-24',
      'session:ses_1',
    ]);
    assert.deepEqual(buildAutoTags('/srv/repos/app', { now, sessionId: '' }), [
      'project:app',
      'date:2026-12-24',
    ]);
    assert.deepEqual(buildAutoTags('/srv/repos/app', { now, sessionId: 'bad:id' }), [
      'project:app',
      'date:2026-12-24',
    ]);
  });

  it('T4 merges explicit/default/auto with auto-tag reservation and plans edits atomically', () => {
    assert.deepEqual(
      mergeReviewTags(
        ['task:a', 'pr:1', 'task:a'],
        ['repo:r', 'task:a'],
        ['project:p', 'date:2026-12-24'],
      ),
      ['task:a', 'pr:1', 'repo:r', 'project:p', 'date:2026-12-24'],
    );
    assert.deepEqual(
      mergeReviewTags(['project:p', 'task:a'], [], ['project:p', 'date:2026-12-24']),
      ['task:a', 'project:p', 'date:2026-12-24'],
    );

    const explicit32 = Array.from({ length: 32 }, (_, i) => `pr:${i}`);
    const mergeAuto = ['project:p', 'date:2026-12-24', 'session:ses_1'];
    const merged = mergeReviewTags(explicit32, ['repo:r'], mergeAuto);
    assert.equal(merged.length, MAX_TAGS_PER_REVIEW);
    assert.deepEqual(merged.slice(0, 29), explicit32.slice(0, 29));
    assert.deepEqual(merged.slice(29), mergeAuto);

    assert.deepEqual(applyTagEdits(['task:a', 'pr:1'], { add: ['user:u'], remove: ['pr:1'] }), {
      ok: true,
      tags: ['task:a', 'user:u'],
    });
    assert.deepEqual(applyTagEdits(['task:a'], { remove: ['task:a'] }), { ok: true, tags: [] });
    assert.deepEqual(applyTagEdits(['task:a'], { add: ['task:a'] }), {
      ok: true,
      tags: ['task:a'],
    });
    assert.deepEqual(applyTagEdits(explicit32, { add: ['user:over'] }), {
      ok: false,
      reason: 'limit',
    });
    const swapped = applyTagEdits(explicit32, { remove: ['pr:0'], add: ['user:new'] });
    assert.equal(swapped.ok, true);
    assert.equal(swapped.tags.length, MAX_TAGS_PER_REVIEW);
    assert.ok(swapped.tags.includes('user:new'));
    assert.ok(!swapped.tags.includes('pr:0'));
  });
});

describe('tags storage helpers (T5-T6)', () => {
  it('T5 reads defaultTags defensively and caps/truncates config values', () => {
    const dir = makeTempDir('oc-wb-tags-defaults-');
    try {
      assert.deepEqual(readDefaultTags(dir), []);

      const configDir = path.join(dir, '.openchamber');
      fs.mkdirSync(configDir, { recursive: true });
      const configPath = path.join(dir, DEFAULT_TAGS_FILE);

      fs.writeFileSync(configPath, '{not json', 'utf8');
      assert.deepEqual(readDefaultTags(dir), []);

      fs.writeFileSync(configPath, JSON.stringify({ defaultTags: 'task:x' }), 'utf8');
      assert.deepEqual(readDefaultTags(dir), []);

      fs.writeFileSync(
        configPath,
        JSON.stringify({ defaultTags: ['task:t1'], pad: 'x'.repeat(70 * 1024) }),
        'utf8',
      );
      assert.deepEqual(readDefaultTags(dir), []);

      const many = ['pr:0', 'pr:0', 'bad', ...Array.from({ length: 19 }, (_, i) => `pr:${i + 1}`)];
      fs.writeFileSync(configPath, JSON.stringify({ defaultTags: many }), 'utf8');
      const tags = readDefaultTags(dir);
      assert.equal(tags.length, MAX_CONFIG_DEFAULT_TAGS);
      assert.equal(tags[0], 'pr:0');
      assert.equal(tags[15], 'pr:15');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('T6 summarizes, filters, scans, and edits tags across store directories', () => {
    const storeDir = makeTempDir('oc-wb-tags-store-');
    const base = makeTempDir('oc-wb-tags-proj-');
    const projA = path.join(base, 'alpha');
    const projB = path.join(base, 'beta');
    fs.mkdirSync(projA, { recursive: true });
    fs.mkdirSync(projB, { recursive: true });

    try {
      withStore(storeDir, () => {
        writeReview(
          baseReview('revA1', projA, {
            updatedAt: '2026-01-02T00:00:00.000Z',
            tags: ['task:t1', 'pr:1'],
          }),
        );
        writeReview(
          baseReview('revA2', projA, {
            updatedAt: '2026-01-03T00:00:00.000Z',
            tags: ['pr:2'],
          }),
        );
        writeReview(
          baseReview('revB1', projB, {
            updatedAt: '2026-01-04T00:00:00.000Z',
            tags: ['task:t1'],
          }),
        );
        writeReview(baseReview('revOld', projA, { updatedAt: '2026-01-01T00:00:00.000Z' }));

        const taggedSummary = toReviewSummary(readReview(projA, 'revA1'));
        assert.deepEqual(taggedSummary.tags, ['task:t1', 'pr:1']);
        const legacySummary = toReviewSummary(readReview(projA, 'revOld'));
        assert.equal('tags' in legacySummary, false);

        const projectList = listReviews(projA);
        assert.deepEqual(projectList.map((r) => r.id), ['revA2', 'revA1', 'revOld']);
        assert.deepEqual(listReviews(projA, { tag: 'pr:1' }).map((r) => r.id), ['revA1']);
        assert.deepEqual(listReviews(projA, { tag: 'task:t1' }).map((r) => r.id), ['revA1']);

        const all = listAllReviews();
        assert.deepEqual(all.map((r) => r.id), ['revB1', 'revA2', 'revA1', 'revOld']);
        assert.deepEqual(listAllReviews({ tag: 'task:t1' }).map((r) => r.id), ['revB1', 'revA1']);

        const added = updateReviewTags(projA, 'revA1', { add: ['user:alice'] });
        assert.equal(added.ok, true);
        assert.deepEqual(added.review.tags, ['task:t1', 'pr:1', 'user:alice']);
        assert.notEqual(added.review.updatedAt, '2026-01-02T00:00:00.000Z');
        const reread = readReview(projA, 'revA1');
        assert.deepEqual(reread.tags, ['task:t1', 'pr:1', 'user:alice']);
        const storedPath = path.join(getProjectStoreDir(projA), 'revA1.json');
        assert.deepEqual(JSON.parse(fs.readFileSync(storedPath, 'utf8')).tags, [
          'task:t1',
          'pr:1',
          'user:alice',
        ]);

        const cleared = updateReviewTags(projA, 'revA1', {
          remove: ['task:t1', 'pr:1', 'user:alice'],
        });
        assert.equal(cleared.ok, true);
        assert.equal('tags' in readReview(projA, 'revA1'), false);

        assert.equal(updateReviewTags(projA, 'rev_missing', { add: ['task:t1'] }), null);

        const fullTags = Array.from({ length: MAX_TAGS_PER_REVIEW }, (_, i) => `pr:${i}`);
        writeReview(baseReview('revFull', projA, { tags: fullTags }));
        const fullPath = path.join(getProjectStoreDir(projA), 'revFull.json');
        const before = fs.readFileSync(fullPath, 'utf8');
        const limited = updateReviewTags(projA, 'revFull', { add: ['user:over'] });
        assert.deepEqual(limited, { ok: false, reason: 'limit' });
        assert.equal(fs.readFileSync(fullPath, 'utf8'), before);
      });
    } finally {
      fs.rmSync(storeDir, { recursive: true, force: true });
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});

describe('page reviewGroups rules (T7-T9)', () => {
  it('T7 lists kind options, resolves the auto kind with task priority and date tie-break', () => {
    assert.deepEqual(KIND_DISPLAY_ORDER, ['task', 'pr', 'repo', 'session', 'project', 'date', 'user']);

    const items = [
      makeSummary('s1', '/p/a', ['user:u', 'custom:1', 'task:t']),
      makeSummary('s2', '/p/a', ['pr:1', 'zeta:z', 'alpha:a', 'auto:x']),
    ];
    assert.deepEqual(listKindOptions(items), ['task', 'pr', 'user', 'alpha', 'custom', 'zeta']);

    assert.equal(resolveAutoKind(items), 'task');

    const projectOnly = [
      makeSummary('p1', '/p/a', ['project:p', 'date:2026-12-24']),
      makeSummary('p2', '/p/b', ['project:p']),
    ];
    assert.equal(resolveAutoKind(projectOnly), 'project');

    const tied = [makeSummary('t1', '/p/a', ['project:p', 'date:2026-12-24'])];
    assert.equal(resolveAutoKind(tied), 'date');

    assert.equal(resolveAutoKind([makeSummary('n1', '/p/a', []), makeSummary('n2', '/p/b')]), null);
    assert.equal(resolveAutoKind([]), null);

    assert.equal(findCurrentTag(['task:current', 'task:other', 'pr:1'], 'task'), 'task:current');
    assert.equal(findCurrentTag(['pr:1'], 'task'), null);
    assert.equal(findCurrentTag([], 'task'), null);
    assert.equal(findCurrentTag(['task:a'], null), null);
    assert.equal(findCurrentTag(undefined, 'task'), null);
  });

  it('T8 groups by the first tag of a kind, pins the current group, and dedupes project counts', () => {
    const items = [
      makeSummary('s1', '/proj/a', ['task:t1', 'pr:9']),
      makeSummary('s2', '\\proj\\a\\', ['task:t1']),
      makeSummary('s3', '/proj/b', ['task:t2', 'project:p']),
      makeSummary('s4', '/proj/b', []),
      makeSummary('s5', '/proj/b', ['pr:1']),
      makeSummary('s6', '/proj/c', ['task:t2', 'task:t1']),
    ];
    assert.equal(normalizeDirPath('\\proj\\a\\'), '/proj/a');
    assert.equal(normalizeDirPath('/proj/a/'), '/proj/a');
    assert.equal(normalizeDirPath(null), null);

    const groups = groupByKind(items, 'task');
    assert.deepEqual(
      groups.map((g) => [g.tag, g.reviews.map((r) => r.id), g.projectCount]),
      [
        ['task:t1', ['s1', 's2'], 1],
        ['task:t2', ['s3', 's6'], 2],
        [null, ['s4', 's5'], 1],
      ],
    );
    assert.equal(groups[0].kind, 'task');

    const currentFirst = groupByKind(items, 'task', { currentTag: 'task:t2' });
    assert.deepEqual(currentFirst.map((g) => g.tag), ['task:t2', 'task:t1', null]);

    const tieItems = [
      makeSummary('x1', '/p/a', ['task:b']),
      makeSummary('x2', '/p/a', ['task:a']),
    ];
    assert.deepEqual(groupByKind(tieItems, 'task').map((g) => g.tag), ['task:a', 'task:b']);
  });

  it('T9 applies tag filters, title search, and only-current without stale residue', () => {
    const item = makeSummary('s1', '/p/a', ['task:a', 'pr:1'], {
      summary: 'Checkout retry flow',
    });
    const noTags = makeSummary('s2', '/p/b', [], { summary: 'Other' });

    assert.equal(matchesTitle(item, 'retry'), true);
    assert.equal(matchesTitle(item, 'CHECKOUT'), true);
    assert.equal(matchesTitle(item, ''), true);
    assert.equal(matchesTitle(item, 'missing'), false);

    assert.equal(matchesTagFilters(item, { tagFilter: 'pr:1' }), true);
    assert.equal(matchesTagFilters(item, { tagFilter: 'pr:2' }), false);
    assert.equal(
      matchesTagFilters(item, { onlyCurrentTag: 'task:a', currentTag: 'task:a' }),
      true,
    );
    assert.equal(
      matchesTagFilters(noTags, { onlyCurrentTag: 'task:a', currentTag: 'task:a' }),
      false,
    );
    // Stale only-current selection (old value != current tag) must not filter anything.
    assert.equal(
      matchesTagFilters(noTags, { onlyCurrentTag: 'task:old', currentTag: 'task:a' }),
      true,
    );
    assert.equal(matchesTagFilters(noTags, { tagFilter: null, onlyCurrentTag: null }), true);

    assert.deepEqual(filterSummariesByTag([item, noTags], 'pr:1').map((r) => r.id), ['s1']);
    assert.deepEqual(filterSummariesByTag([item, noTags], 'task:z'), []);

    const combined = [item, noTags].filter((entry) =>
      matchesTagFilters(entry, {
        tagFilter: 'pr:1',
        onlyCurrentTag: 'task:a',
        currentTag: 'task:a',
        query: 'nomatch',
      }),
    );
    assert.deepEqual(combined, []);
    assert.equal(resolveAutoKind([noTags]), null);
  });
});

describe('page reviewGroups tag-view scope (T13)', () => {
  it('T13 scopes the tag view data source: panel uses current-project summaries, full page uses all reviews', () => {
    const a1 = makeSummary('a1', '/proj/a', ['task:t1']);
    const b1 = makeSummary('b1', '/proj/b', ['task:t1']);
    const a = [a1];
    const b = [a1, b1];

    assert.equal(selectTagViewSummaries('panel', a, b), a);
    assert.equal(selectTagViewSummaries('page', a, b), b);

    const panelGroups = groupByKind(selectTagViewSummaries('panel', a, b), 'task');
    assert.deepEqual(
      panelGroups.flatMap((group) => group.reviews.map((review) => review.id)),
      ['a1'],
    );
    assert.ok(panelGroups.every((group) => group.projectCount === 1));

    const pageGroups = groupByKind(selectTagViewSummaries('page', a, b), 'task');
    assert.deepEqual(
      pageGroups.flatMap((group) => group.reviews.map((review) => review.id)).sort(),
      ['a1', 'b1'],
    );
    assert.deepEqual(pageGroups.map((group) => group.projectCount), [2]);
  });
});

describe('plugin tools with tags (T10)', () => {
  it('T10 persists merged tags and exposes tag-scoped listing', async () => {
    const storeDir = makeTempDir('oc-wb-tags-plugin-store-');
    const base = makeTempDir('oc-wb-tags-plugin-proj-');
    const projA = path.join(base, 'repo-a');
    const projB = path.join(base, 'repo-b');
    fs.mkdirSync(path.join(projA, '.openchamber'), { recursive: true });
    fs.mkdirSync(projB, { recursive: true });
    fs.writeFileSync(
      path.join(projA, DEFAULT_TAGS_FILE),
      JSON.stringify({ defaultTags: ['repo:demo', 'task:t1'] }),
      'utf8',
    );

    try {
      await withStore(storeDir, async () => {
        const tools = await loadPluginTools(projA);
        const createTool = tools.get('whiteboard_create_review');
        const listTool = tools.get('whiteboard_list_reviews');

        const plain = JSON.parse(
          (await createTool.execute({ mode: 'explain', summary: 'Plain review' }, { directory: projA })).content,
        );
        assert.ok(!('error' in plain));
        const plainSaved = readReview(projA, plain.reviewId);
        assert.ok(plainSaved.tags.includes('project:repo-a'));
        assert.ok(plainSaved.tags.includes(localDateTag()));
        assert.equal(plainSaved.tags.some((tag) => tag.startsWith('session:')), false);

        const invalid = JSON.parse(
          (
            await createTool.execute(
              { mode: 'explain', summary: 'Bad tags', tags: ['not-a-tag'] },
              { directory: projA },
            )
          ).content,
        );
        assert.ok(typeof invalid.error === 'string');

        const merged = JSON.parse(
          (
            await createTool.execute(
              { mode: 'explain', summary: 'Merged tags', tags: ['task:t1', 'pr:7', 'task:t1'] },
              { directory: projA },
            )
          ).content,
        );
        assert.deepEqual(merged.tags, [
          'task:t1',
          'pr:7',
          'repo:demo',
          'project:repo-a',
          localDateTag(),
        ]);

        const withSession = JSON.parse(
          (
            await createTool.execute(
              { mode: 'explain', summary: 'Session review' },
              { directory: projA, sessionID: 'ses_1' },
            )
          ).content,
        );
        assert.ok(withSession.tags.includes('session:ses_1'));

        const withCamelSession = JSON.parse(
          (
            await createTool.execute(
              { mode: 'explain', summary: 'Camel session review' },
              { directory: projA, sessionId: 'ses_2' },
            )
          ).content,
        );
        assert.ok(withCamelSession.tags.includes('session:ses_2'));

        const otherProject = JSON.parse(
          (
            await createTool.execute(
              { mode: 'explain', summary: 'Other project', tags: ['task:t1'] },
              { directory: projB },
            )
          ).content,
        );
        assert.ok(!('error' in otherProject));

        const localFiltered = JSON.parse(
          (await listTool.execute({ tag: 'pr:7' }, { directory: projA })).content,
        );
        assert.equal(localFiltered.projectDir, projA);
        assert.deepEqual(localFiltered.reviews.map((r) => r.id), [merged.reviewId]);

        assert.equal('allProjects' in listTool.input.properties, false);
        assert.deepEqual(Object.keys(listTool.input.properties).sort(), ['projectDir', 'tag']);

        const localAll = JSON.parse(
          (await listTool.execute({ tag: 'task:t1' }, { directory: projA })).content,
        );
        assert.equal(localAll.projectDir, projA);
        assert.deepEqual(
          localAll.reviews.map((r) => r.id).sort(),
          [plain.reviewId, merged.reviewId, withSession.reviewId, withCamelSession.reviewId].sort(),
        );
        assert.ok(!localAll.reviews.some((r) => r.id === otherProject.reviewId));

        const badTag = JSON.parse(
          (await listTool.execute({ tag: 'bogus' }, { directory: projA })).content,
        );
        assert.ok(typeof badTag.error === 'string');
      });
    } finally {
      fs.rmSync(storeDir, { recursive: true, force: true });
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});

describe('service routes, errors, and export for tags (T11-T12)', () => {
  it('T11 serves tag-aware review creation, filtering, listing, and tag edits', async () => {
    const storeDir = makeTempDir('oc-wb-tags-svc-store-');
    const base = makeTempDir('oc-wb-tags-svc-proj-');
    const projA = path.join(base, 'svc-alpha');
    const projB = path.join(base, 'beta');
    fs.mkdirSync(path.join(projA, '.openchamber'), { recursive: true });
    fs.mkdirSync(projB, { recursive: true });
    fs.writeFileSync(
      path.join(projA, DEFAULT_TAGS_FILE),
      JSON.stringify({ defaultTags: ['task:svc', 'custom-kind:val'] }),
      'utf8',
    );

    let storeProjA = '';
    let storeProjB = '';
    const preB = baseReview('rev_pre_b', projB, {
      updatedAt: '2026-01-01T00:00:00.000Z',
      tags: ['task:svc'],
    });
    withStore(storeDir, () => {
      writeReview(preB);
      storeProjA = getProjectStoreDir(projA);
      storeProjB = getProjectStoreDir(projB);
      fs.mkdirSync(storeProjA, { recursive: true });
      fs.writeFileSync(
        path.join(storeProjA, 'rev_mismatch.json'),
        `${JSON.stringify(baseReview('rev_mismatch', projB, { tags: ['task:x'] }), null, 2)}\n`,
        'utf8',
      );
    });

    let child;
    try {
      const port = await getFreePort();
      const token = 'tags-service-token';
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
      const jsonHeaders = { ...authHeaders, 'Content-Type': 'application/json' };
      const dirA = `dir=${encodeURIComponent(projA)}`;
      const dirB = `dir=${encodeURIComponent(projB)}`;

      const defaultsRes = await fetch(`${baseUrl}/default-tags?${dirA}`, { headers: authHeaders });
      assert.equal(defaultsRes.status, 200);
      assert.deepEqual(await defaultsRes.json(), { defaultTags: ['task:svc', 'custom-kind:val'] });
      const defaultsB = await fetch(`${baseUrl}/default-tags?${dirB}`, { headers: authHeaders });
      assert.equal(defaultsB.status, 200);
      assert.deepEqual(await defaultsB.json(), { defaultTags: [] });

      const badCreate = await fetch(`${baseUrl}/reviews?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ baseRef: 'main', headRef: 'HEAD', summary: 'Bad', tags: ['bad'] }),
      });
      assert.equal(badCreate.status, 400);
      assert.equal((await badCreate.json()).code, 'INVALID_TAGS');

      const createRes = await fetch(`${baseUrl}/reviews?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({
          baseRef: 'main',
          headRef: 'HEAD',
          summary: 'Tagged review',
          tags: ['pr:9', 'task:svc'],
          sessionId: 'ses_svc',
        }),
      });
      assert.equal(createRes.status, 201);
      const created = await createRes.json();
      const reviewId = created.review.id;
      assert.deepEqual(created.review.tags, [
        'pr:9',
        'task:svc',
        'custom-kind:val',
        'project:svc-alpha',
        localDateTag(),
        'session:ses_svc',
      ]);

      const filteredRes = await fetch(`${baseUrl}/reviews?${dirA}&tag=pr:9`, { headers: authHeaders });
      assert.equal(filteredRes.status, 200);
      const filtered = await filteredRes.json();
      assert.deepEqual(filtered.reviews.map((r) => r.id), [reviewId]);
      const reversedRes = await fetch(`${baseUrl}/reviews?${dirA}&tag=pr:999`, { headers: authHeaders });
      assert.equal(reversedRes.status, 200);
      assert.equal((await reversedRes.json()).reviews.length, 0);
      const badFilterRes = await fetch(`${baseUrl}/reviews?${dirA}&tag=notatag`, { headers: authHeaders });
      assert.equal(badFilterRes.status, 400);
      assert.equal((await badFilterRes.json()).code, 'INVALID_TAGS');

      const allRes = await fetch(`${baseUrl}/all-reviews`, { headers: authHeaders });
      assert.equal(allRes.status, 200);
      const all = await allRes.json();
      assert.ok(all.reviews.length >= 2);
      assert.ok(all.reviews.some((r) => r.id === reviewId));
      assert.ok(all.reviews.some((r) => r.id === 'rev_pre_b'));
      const allFiltered = await (await fetch(`${baseUrl}/all-reviews?tag=pr:9`, { headers: authHeaders })).json();
      assert.deepEqual(allFiltered.reviews.map((r) => r.id), [reviewId]);
      const allBad = await fetch(`${baseUrl}/all-reviews?tag=notatag`, { headers: authHeaders });
      assert.equal(allBad.status, 400);
      assert.equal((await allBad.json()).code, 'INVALID_TAGS');

      const addRes = await fetch(`${baseUrl}/reviews/${reviewId}/tags?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ add: ['user:alice'] }),
      });
      assert.equal(addRes.status, 200);
      const added = await addRes.json();
      assert.ok(added.review.tags.includes('user:alice'));

      const removeRes = await fetch(`${baseUrl}/reviews/${reviewId}/tags?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ remove: ['pr:9'] }),
      });
      assert.equal(removeRes.status, 200);
      const removed = await removeRes.json();
      assert.ok(!removed.review.tags.includes('pr:9'));
      assert.ok(removed.review.tags.includes('task:svc'));

      for (const body of [
        { add: ['bad'] },
        { add: 'user:alice' },
        { remove: [1] },
        {},
      ]) {
        const badEdit = await fetch(`${baseUrl}/reviews/${reviewId}/tags?${dirA}`, {
          method: 'POST',
          headers: jsonHeaders,
          body: JSON.stringify(body),
        });
        assert.equal(badEdit.status, 400, `expected 400 for ${JSON.stringify(body)}`);
        assert.equal((await badEdit.json()).code, 'INVALID_TAGS');
      }

      const missingRes = await fetch(`${baseUrl}/reviews/rev_missing/tags?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ add: ['user:alice'] }),
      });
      assert.equal(missingRes.status, 404);
      assert.equal((await missingRes.json()).code, 'REVIEW_NOT_FOUND');

      // Review file stored under projA's hash claims projB: must 404 and never touch either file.
      const mismatchRes = await fetch(`${baseUrl}/reviews/rev_mismatch/tags?${dirA}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ add: ['user:z'] }),
      });
      assert.equal(mismatchRes.status, 404);
      assert.equal((await mismatchRes.json()).code, 'REVIEW_NOT_FOUND');
      const mismatched = JSON.parse(
        fs.readFileSync(path.join(storeProjA, 'rev_mismatch.json'), 'utf8'),
      );
      assert.deepEqual(mismatched.tags, ['task:x']);
      assert.equal(fs.existsSync(path.join(storeProjB, 'rev_mismatch.json')), false);

      // Clearing every tag removes the field entirely.
      const clearRes = await fetch(`${baseUrl}/reviews/rev_pre_b/tags?${dirB}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ remove: ['task:svc'] }),
      });
      assert.equal(clearRes.status, 200);
      const cleared = await clearRes.json();
      assert.equal('tags' in cleared.review, false);
      const bList = await (await fetch(`${baseUrl}/reviews?${dirB}`, { headers: authHeaders })).json();
      assert.equal('tags' in bList.reviews[0], false);

      // Over-limit add returns 400 INVALID_TAGS and leaves the stored review untouched.
      const fullTags = Array.from({ length: MAX_TAGS_PER_REVIEW }, (_, i) => `pr:${i}`);
      const fullRes = await fetch(`${baseUrl}/reviews?${dirB}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({
          baseRef: 'main',
          headRef: 'HEAD',
          summary: 'Full tags review',
          tags: fullTags,
        }),
      });
      assert.equal(fullRes.status, 201);
      const fullReview = (await fullRes.json()).review;
      assert.equal(fullReview.tags.length, MAX_TAGS_PER_REVIEW);
      const fullPath = path.join(storeProjB, `${fullReview.id}.json`);
      const beforeContent = fs.readFileSync(fullPath, 'utf8');
      const limitRes = await fetch(`${baseUrl}/reviews/${fullReview.id}/tags?${dirB}`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ add: ['user:over'] }),
      });
      assert.equal(limitRes.status, 400);
      assert.equal((await limitRes.json()).code, 'INVALID_TAGS');
      assert.equal(fs.readFileSync(fullPath, 'utf8'), beforeContent);
    } finally {
      if (child && child.exitCode === null) {
        child.kill('SIGTERM');
        await waitForExit(child);
      }
      fs.rmSync(storeDir, { recursive: true, force: true });
      fs.rmSync(base, { recursive: true, force: true });
    }
  });

  it('T11 exports review JSON with project basename tags without leaking the full projectDir', () => {
    const review = baseReview('rev_export_tags', '/very/secret/root/whiteboard-app', {
      baseRef: 'main',
      headRef: 'HEAD',
      mode: 'diff',
      tags: ['project:whiteboard-app', 'task:abcdef'],
    });
    const html = exportReviewToHtml(review, []);
    assert.ok(html.includes('project:whiteboard-app'));
    assert.ok(html.includes('task:abcdef'));
    assert.ok(html.includes('whiteboard-app'));
    assert.equal(html.includes('/very/secret/root'), false);
  });

  it('T12 registers the tags.* keys in both locales without wb.* pollution', () => {
    assert.equal(hasMessageKey('serviceError.INVALID_TAGS'), true);
    assert.ok(Object.keys(EN).includes('serviceError.INVALID_TAGS'));
    assert.ok(Object.keys(ZH_CN).includes('serviceError.INVALID_TAGS'));
    const enTagsKeys = Object.keys(EN).filter((key) => key.startsWith('tags.'));
    const zhTagsKeys = Object.keys(ZH_CN).filter((key) => key.startsWith('tags.'));
    assert.equal(enTagsKeys.length, 41);
    assert.deepEqual([...zhTagsKeys].sort(), [...enTagsKeys].sort());
    for (const key of enTagsKeys) {
      assert.ok(!key.startsWith('wb.'));
      assert.ok(typeof EN[key] === 'string' && EN[key].length > 0, `empty en ${key}`);
      assert.ok(typeof ZH_CN[key] === 'string' && ZH_CN[key].length > 0, `empty zh ${key}`);
    }
  });
});
