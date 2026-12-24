import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  EN,
  LOCALES,
  LOCALE_NATIVE_NAMES,
  localeDirection,
  localeHtmlLang,
  matchLocale,
  normalizeLocale,
  parseLocalePreference,
  resolveLocale,
  resolveLocaleWithHost,
  translate,
} from '../src/shared/i18n.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'shared', 'locales');
const PROTECTED = [
  'Whiteboard', 'OpenChamber', 'OpenCode', 'Small Model', 'whiteboard_add_decision',
  'git diff', 'exports/', '(.md)', '(.html)', 'Settings → Extensions', 'HEAD',
];

// Load each dictionary file directly so the checks never pass through translate()'s English fallback.
const DICTS = {};
for (const f of fs.readdirSync(LOCALES_DIR).filter((n) => n.endsWith('.ts'))) {
  const mod = await import(path.join(LOCALES_DIR, f));
  const exports = Object.values(mod);
  assert.equal(exports.length, 1, `${f} must have exactly one export`);
  DICTS[f.replace(/\.ts$/, '')] = exports[0];
}

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('locale registry and resolver', () => {
  it('lists the 17 OpenChamber locales with a native name each', () => {
    assert.equal(LOCALES.length, 17);
    assert.equal(new Set(LOCALES).size, 17);
    for (const tag of LOCALES) assert.ok(LOCALE_NATIVE_NAMES[tag], tag);
    assert.deepEqual(Object.keys(LOCALE_NATIVE_NAMES).sort(), [...LOCALES].sort());
  });

  it('matches exact, case-insensitive, underscore, regional and legacy tags', () => {
    const cases = {
      de: 'de', 'DE-at': 'de', fr_CA: 'fr', 'pt-PT': 'pt-BR', pt: 'pt-BR', 'pt-br': 'pt-BR',
      zh: 'zh-CN', 'zh-SG': 'zh-CN', 'zh-Hans-CN': 'zh-CN',
      'zh-TW': 'zh-TW', 'zh-HK': 'zh-TW', 'zh-Hant': 'zh-TW', zh_tw: 'zh-TW',
      iw: 'he', 'iw-IL': 'he', he: 'he', ar: 'ar', 'ar-EG': 'ar', gl: 'gl', 'en-GB': 'en',
    };
    for (const [input, expected] of Object.entries(cases)) {
      assert.equal(matchLocale(input), expected, input);
    }
    for (const bad of [undefined, null, '', '  ', 42, {}, 'xx', 'sv', 'zhx']) {
      assert.equal(matchLocale(bad), null, String(bad));
    }
  });

  it('never crosses Simplified and Traditional Chinese', () => {
    for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-TW']) {
      assert.equal(normalizeLocale(tag), 'zh-TW', tag);
    }
    for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans', 'zh-Hans-TW']) {
      assert.equal(normalizeLocale(tag), 'zh-CN', tag);
    }
  });

  it('reads the legacy stored zh preference as zh-CN and unknown values as auto', () => {
    assert.equal(parseLocalePreference('zh'), 'zh-CN');
    assert.equal(parseLocalePreference('de'), 'de');
    assert.equal(parseLocalePreference('auto'), 'auto');
    for (const bad of [undefined, null, 'xx', 7, {}, []]) {
      assert.equal(parseLocalePreference(bad), 'auto');
    }
  });

  it('auto follows the host tag, explicit wins, browser tags are the fallback', () => {
    assert.equal(resolveLocaleWithHost('auto', 'ja', ['en-US']), 'ja');
    assert.equal(resolveLocaleWithHost('auto', 'sv', ['de']), 'en');
    assert.equal(resolveLocaleWithHost('ko', 'ja', ['de']), 'ko');
    assert.equal(resolveLocaleWithHost('auto', undefined, ['fr-CA']), 'fr');
    assert.equal(resolveLocale('auto', []), 'en');
  });

  it('sets rtl only for ar and he and uses the tag as lang', () => {
    for (const tag of LOCALES) {
      assert.equal(localeDirection(tag), tag === 'ar' || tag === 'he' ? 'rtl' : 'ltr', tag);
      assert.equal(localeHtmlLang(tag), tag);
    }
  });

  it('falls back to English for a key missing from a locale, never to the raw key', () => {
    for (const tag of LOCALES) {
      assert.notEqual(translate(tag, 'common.refresh'), 'common.refresh', tag);
    }
  });
});

describe('locale dictionaries', () => {
  const files = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.ts'));

  it('has a dictionary file for every non-English locale', () => {
    const have = new Set(files.map((f) => f.replace(/\.ts$/, '')));
    assert.ok(have.has('zh-CN'));
    for (const tag of LOCALES.filter((l) => l !== 'en')) assert.ok(have.has(tag), `missing ${tag}.ts`);
  });

  it('zh-TW contains no Simplified-only characters', () => {
    const simplifiedOnly = '这们设为时问间发实现还应开关机见说话处经过选请从无错误产务连让键评审调进图态显数据动页项码执级词记隐议签标创运块层类档项';
    const text = Object.values(DICTS['zh-TW']).join('');
    const found = [...new Set([...text].filter((c) => simplifiedOnly.includes(c)))];
    assert.deepEqual(found, []);
  });

  for (const file of files) {
    const tag = file.replace(/\.ts$/, '');
    describe(tag, () => {
      const source = fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8');

      it('uses only a type import from ../i18n.ts (no runtime cycle)', () => {
        const imports = source.split('\n').filter((l) => /^\s*import\b/.test(l));
        assert.deepEqual(imports, ["import type { MessageKey } from '../i18n.ts';"]);
        assert.ok(!/require\(|await import/.test(source));
      });

      it('has the exact English key set, no empty values, same placeholders (except {s})', () => {
        const keys = Object.keys(EN);
        const table = DICTS[tag];
        assert.deepEqual(Object.keys(table), keys, `${tag} key set/order differs from English`);
        for (const key of keys) {
          const value = table[key];
          assert.equal(typeof value, 'string', `${tag} ${key}`);
          assert.ok(value.trim() !== '', `${tag} ${key} is empty`);
          const want = placeholders(EN[key]).filter((p) => p !== 's');
          const got = placeholders(value).filter((p) => p !== 's');
          assert.deepEqual(got, want, `${tag} ${key} placeholders`);
        }
        const extra = [...source.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]).filter((k) => !(k in EN));
        assert.deepEqual(extra, [], `${tag} has keys not in English`);
      });

      it('keeps protected product and code tokens verbatim', () => {
        for (const key of Object.keys(EN)) {
          for (const token of PROTECTED) {
            if (EN[key].includes(token) && tag !== 'zh-CN') {
              assert.ok(DICTS[tag][key].includes(token), `${tag} ${key} lost "${token}"`);
            }
          }
        }
      });

      it('starts with a machine-translation notice (except the hand-written zh-CN)', () => {
        if (tag === 'zh-CN') return;
        assert.match(source.split('\n').slice(0, 3).join('\n'), /machine[- ]translated/i);
      });
    });
  }
});
