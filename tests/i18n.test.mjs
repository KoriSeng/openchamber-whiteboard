import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { exportReviewToMarkdown } from '../src/shared/exporter.ts';
import { exportReviewToHtml } from '../src/shared/exportHtml.ts';
import {
  browserLocaleTags,
  getLocale,
  hasMessageKey,
  parseLocalePreference,
  resolveLocale,
  resolveLocaleWithHost,
  isSimplifiedChinese,
  normalizeLocale,
  viewerMessages,
} from '../src/shared/i18n.ts';
import { translate } from '../src/shared/i18n.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const FORBIDDEN_VIEWER_TERMS = ['innerHTML', 'fetch(', 'localStorage', 'sessionStorage', '</script'];
const FORBIDDEN_HTML_TERMS = ['innerHTML', 'fetch(', 'localStorage', 'sessionStorage'];

function placeholders(text) {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function withNavigator(value, fn) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value,
    configurable: true,
    writable: true,
  });
  try {
    return fn();
  } finally {
    if (prev) Object.defineProperty(globalThis, 'navigator', prev);
    else delete globalThis.navigator;
  }
}

function makeReview() {
  return {
    id: 'rev_i18n_1',
    projectDir: '/tmp/i18n-project',
    mode: 'diff',
    baseRef: 'main',
    headRef: 'feat/x',
    headSha: 'abc1234deadbeef',
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T01:00:00.000Z',
    summary: 'Checkout retry flow',
    diagrams: [
      {
        id: 'd1',
        title: 'Flow',
        type: 'architecture',
        nodes: [
          {
            id: 'n1',
            label: 'API',
            kind: 'service',
            summary: 'Handles requests',
            changeStatus: 'modified',
            anchor: { filePath: 'src/app.ts', startLine: 1 },
          },
        ],
        edges: [],
      },
    ],
    hunkOverrides: [],
    decisions: [
      {
        id: 'dec1',
        title: 'Use retry',
        rationale: 'Safe',
        alternativesConsidered: ['none'],
        autonomy: 'agent-autonomous',
        anchors: [],
      },
    ],
    callouts: [
      {
        id: 'c1',
        severity: 'security',
        title: 'Check auth',
        body: 'Verify token',
        anchor: { filePath: 'src/app.ts', startLine: 1 },
      },
    ],
    lenses: [],
  };
}

const sampleFiles = [
  {
    filePath: 'src/app.ts',
    status: 'modified',
    category: 'logic',
    collapsedByDefault: false,
    additions: 3,
    deletions: 1,
    rawDiff: '@@ -1 +1 @@\n+const x = 1;',
    overrides: [],
    hunkSymbols: [],
  },
];

describe('shared i18n catalogue and locale resolution', () => {
  it('starts on en and parses persisted preferences defensively', () => {
    assert.equal(getLocale(), 'en');
    assert.equal(parseLocalePreference('zh'), 'zh-CN');
    assert.equal(parseLocalePreference('en'), 'en');
    assert.equal(parseLocalePreference('auto'), 'auto');
    for (const value of [undefined, null, 'xx', 123, {}, []]) {
      assert.equal(parseLocalePreference(value), 'auto');
    }
  });

  it('resolves auto locale from the first browser tag only', () => {
    assert.equal(resolveLocale('auto', ['zh-CN', 'en']), 'zh-CN');
    assert.equal(resolveLocale('auto', ['en-US']), 'en');
    assert.equal(resolveLocale('auto', []), 'en');
    assert.equal(resolveLocale('auto', undefined), 'en');
    assert.equal(resolveLocale('zh', ['en-US']), 'zh-CN');
    assert.equal(resolveLocale('en', ['zh-CN']), 'en');
    assert.equal(resolveLocale('auto', [123, 'zh-CN']), 'en');
    assert.equal(resolveLocale('auto', ['', 'zh-CN']), 'en');
    assert.equal(resolveLocale('auto', ['  ZH-cn ']), 'zh-CN');
  });

  it('collects browser locale tags while filtering malformed values', () => {
    withNavigator({ languages: ['zh-CN', '', '   ', 42, 'en-US'], language: 'en-US' }, () => {
      assert.deepEqual(browserLocaleTags(), ['zh-CN', 'en-US']);
    });
    withNavigator({ languages: [], language: 'zh-TW' }, () => {
      assert.deepEqual(browserLocaleTags(), ['zh-TW']);
    });
    withNavigator({ languages: 'not-an-array', language: '' }, () => {
      assert.deepEqual(browserLocaleTags(), []);
    });
    withNavigator(undefined, () => {
      assert.deepEqual(browserLocaleTags(), []);
    });
  });

  it('translates with interpolation, preserves missing variables and falls back to the key', () => {
    assert.equal(translate('en', 'time.minutesAgo', { n: 5 }), '5m ago');
    assert.equal(translate('zh-CN', 'time.minutesAgo', { n: 5 }), '5 分钟前');
    assert.equal(translate('en', 'time.minutesAgo'), '{n}m ago');
    assert.equal(translate('zh-CN', 'missing.key'), 'missing.key');
    assert.equal(hasMessageKey('wb.updated'), true);
    assert.equal(hasMessageKey('missing.key'), false);
  });

  it('guards viewer wb.* keys, placeholders, forbidden terms, and locale-aware exports', () => {
    const exportHtmlSource = fs.readFileSync(
      path.join(ROOT, 'src', 'shared', 'exportHtml.ts'),
      'utf8',
    );
    const literalKeys = new Set(
      [...exportHtmlSource.matchAll(/T\('(wb\.[^']+)'/g)].map((m) => m[1]),
    );
    const enMessages = viewerMessages('en');
    const zhMessages = viewerMessages('zh-CN');
    const enKeys = Object.keys(enMessages);
    const zhKeys = Object.keys(zhMessages);

    assert.deepEqual([...literalKeys].sort(), [...enKeys].sort());
    assert.deepEqual([...zhKeys].sort(), [...enKeys].sort());

    for (const key of enKeys) {
      assert.deepEqual(
        placeholders(enMessages[key]),
        placeholders(zhMessages[key]),
        `placeholder mismatch for ${key}`,
      );
      for (const term of FORBIDDEN_VIEWER_TERMS) {
        assert.ok(!enMessages[key].includes(term), `en ${key} contains forbidden ${term}`);
        assert.ok(!zhMessages[key].includes(term), `zh ${key} contains forbidden ${term}`);
      }
    }

    const review = makeReview();
    const zhHtml = exportReviewToHtml(review, sampleFiles, { locale: 'zh-CN' });
    assert.ok(zhHtml.includes('<html lang="zh-CN" dir="ltr">'));
    assert.ok(zhHtml.includes('风险提示'));
    assert.ok(Buffer.byteLength(zhHtml, 'utf8') < 80 * 1024);

    const enHtml = exportReviewToHtml(review, sampleFiles);
    assert.ok(enHtml.includes('<html lang="en" dir="ltr">'));
    assert.ok(enHtml.includes('Whiteboard Review'));
    assert.ok(Buffer.byteLength(enHtml, 'utf8') < 80 * 1024);
    for (const term of FORBIDDEN_HTML_TERMS) {
      assert.ok(!enHtml.includes(term), `default HTML contains forbidden ${term}`);
      assert.ok(!zhHtml.includes(term), `zh HTML contains forbidden ${term}`);
    }
    assert.equal((enHtml.match(/<\/script>/gi) ?? []).length, 2);
    assert.equal((zhHtml.match(/<\/script>/gi) ?? []).length, 2);

    const zhMd = exportReviewToMarkdown(review, sampleFiles, 'zh-CN');
    assert.ok(zhMd.startsWith('# Whiteboard 评审：'));
    const enMd = exportReviewToMarkdown(review, sampleFiles);
    assert.ok(enMd.startsWith('# Whiteboard Review: '));
  });

  it('localizes markdown callout severity and decision autonomy badges, English unchanged', () => {
    const review = makeReview();
    const enMd = exportReviewToMarkdown(review, sampleFiles);
    assert.ok(enMd.includes('- **[SECURITY] Check auth**'));
    assert.ok(enMd.includes('- **Use retry** (`agent-autonomous`)'));

    const zhMd = exportReviewToMarkdown(review, sampleFiles, 'zh-CN');
    assert.ok(zhMd.includes('- **[安全] Check auth**'));
    assert.ok(zhMd.includes('- **Use retry** (`智能体自主`)'));
    assert.ok(!zhMd.includes('[SECURITY]'));
    assert.ok(!zhMd.includes('`agent-autonomous`'));

    const userDirected = {
      ...review,
      decisions: [{ ...review.decisions[0], autonomy: 'user-directed' }],
      callouts: ['info', 'warning', 'breaking'].map((severity) => ({
        ...review.callouts[0],
        id: `c_${severity}`,
        severity,
      })),
    };
    const userMd = exportReviewToMarkdown(userDirected, sampleFiles, 'zh-CN');
    assert.ok(userMd.includes('`用户主导`'));
    assert.ok(userMd.includes('[提示]'));
    assert.ok(userMd.includes('[警告]'));
    assert.ok(userMd.includes('[破坏性变更]'));
  });

  it('keeps zh placeholders within en placeholders for every key (only {s} plural may be omitted)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'shared', 'i18n.ts'), 'utf8');
    const keys = [...src.matchAll(/^ {2}'([\w.\-]+)':/gm)].map((m) => m[1]);
    const unique = [...new Set(keys)];
    assert.ok(unique.length > 100);
    for (const key of unique) {
      const en = placeholders(translate('en', key));
      const zh = placeholders(translate('zh-CN', key));
      const extraInZh = zh.filter((name) => !en.includes(name));
      const missingInZh = en.filter((name) => !zh.includes(name) && name !== 's');
      assert.deepEqual(extraInZh, [], `zh ${key} uses placeholders absent from en`);
      assert.deepEqual(missingInZh, [], `zh ${key} omits placeholders present in en`);
    }
  });
});

describe('auto locale follows the OpenChamber host language', () => {
  it('maps host Simplified Chinese tags to zh-CN and unsupported languages to en', () => {
    for (const tag of ['zh', 'zh-CN', 'zh_CN', 'zh-SG', 'zh-Hans', 'zh-Hans-CN', ' ZH-cn ']) {
      assert.equal(resolveLocaleWithHost('auto', tag, ['en-US']), 'zh-CN', tag);
    }
    for (const tag of ['en', 'en-US', 'sv', 'xx']) {
      assert.equal(resolveLocaleWithHost('auto', tag, ['zh-CN']), 'en', tag);
    }
  });

  it('maps Traditional Chinese hosts to zh-TW and never to Simplified', () => {
    for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-TW']) {
      assert.equal(isSimplifiedChinese(tag), false, tag);
      assert.equal(resolveLocaleWithHost('auto', tag, ['zh-CN']), 'zh-TW', tag);
      assert.equal(normalizeLocale(tag), 'zh-TW', tag);
    }
  });

  it('lets an explicit preference override the host locale', () => {
    assert.equal(resolveLocaleWithHost('en', 'zh-CN', ['zh-CN']), 'en');
    assert.equal(resolveLocaleWithHost('zh-CN', 'en-US', ['en-US']), 'zh-CN');
  });

  it('falls back to browser tags when the host sent no locale', () => {
    for (const host of [undefined, null, '', '   ', 42]) {
      assert.equal(resolveLocaleWithHost('auto', host, ['zh-CN']), 'zh-CN');
      assert.equal(resolveLocaleWithHost('auto', host, ['en-US']), 'en');
      assert.equal(resolveLocaleWithHost('auto', host, undefined), 'en');
    }
  });

  it('wires host.onReady and host.onLocale in the page', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/page/main.tsx'), 'utf8');
    assert.ok(src.includes('host.onLocale'));
    assert.ok(src.includes('ctx.locale'));
    assert.ok(src.includes('resolveLocaleWithHost'));
  });
});
