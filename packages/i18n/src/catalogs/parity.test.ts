import { describe, expect, it } from 'vitest';

import { catalogs, NAMESPACES, type Namespace } from './index';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from '../locale';

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const PLACEHOLDER = /\{\{\s*([\w.]+)\s*\}\}/g;
const EMPTY_ON_PURPOSE = new Set(['onboarding:permissions.status.undetermined']);
const OTHER_LOCALES = SUPPORTED_LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

const entries = (ns: Namespace, locale: Locale) => Object.entries<string>(catalogs[ns][locale]);
const keysOf = (ns: Namespace, locale: Locale) => entries(ns, locale).map(([key]) => key).sort();
const placeholdersOf = (text: string) => [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]))].sort();

const baseKeyPlaceholders = (ns: Namespace, locale: Locale) => {
  const byBase = new Map<string, Set<string>>();
  for (const [key, text] of entries(ns, locale)) {
    const base = key.replace(PLURAL_SUFFIX, '');
    const found = byBase.get(base) ?? new Set<string>();
    placeholdersOf(text).forEach((name) => found.add(name!));
    byBase.set(base, found);
  }
  return byBase;
};

const describeDiff = (ns: Namespace, locale: Locale, expected: string[], actual: string[]) => {
  const missing = expected.filter((key) => !actual.includes(key)).map((key) => `missing key "${key}" in locale "${locale}"`);
  const extra = actual.filter((key) => !expected.includes(key)).map((key) => `unexpected key "${key}" in locale "${locale}"`);
  return [...missing, ...extra].map((line) => `[${ns}] ${line}`);
};

describe.each(NAMESPACES)('catalog parity: %s', (ns) => {
  it.each(OTHER_LOCALES)('%s has exactly the same keys as the default locale', (locale) => {
    const problems = describeDiff(ns, locale, keysOf(ns, DEFAULT_LOCALE), keysOf(ns, locale));
    expect(problems).toEqual([]);
  });

  it.each(OTHER_LOCALES)('%s uses the same interpolation placeholders as the default locale', (locale) => {
    const expected = baseKeyPlaceholders(ns, DEFAULT_LOCALE);
    const actual = baseKeyPlaceholders(ns, locale);
    const problems = [...expected].flatMap(([key, names]) => {
      const got = [...(actual.get(key) ?? [])].sort().join(',');
      const want = [...names].sort().join(',');
      return got === want ? [] : [`[${ns}] key "${key}" in locale "${locale}" has placeholders {${got}}, expected {${want}}`];
    });
    expect(problems).toEqual([]);
  });

  it.each(SUPPORTED_LOCALES)('%s has valid plural forms', (locale) => {
    const valid = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    const forms = new Map<string, string[]>();
    for (const [key] of entries(ns, locale)) {
      const suffix = PLURAL_SUFFIX.exec(key)?.[1];
      if (suffix) forms.set(key.replace(PLURAL_SUFFIX, ''), [...(forms.get(key.replace(PLURAL_SUFFIX, '')) ?? []), suffix]);
    }
    const problems = [...forms].flatMap(([base, found]) => [
      ...(found.includes('other') ? [] : [`[${ns}] plural key "${base}" in locale "${locale}" lacks the "other" form`]),
      ...found.filter((form) => !valid.includes(form as Intl.LDMLPluralRule)).map((form) => `[${ns}] plural key "${base}" in locale "${locale}" has form "${form}" which this locale does not use`),
    ]);
    expect(problems).toEqual([]);
  });

  it.each(SUPPORTED_LOCALES)('%s has no empty strings except on purpose', (locale) => {
    const empty = entries(ns, locale)
      .filter(([key, text]) => text.trim() === '' && !EMPTY_ON_PURPOSE.has(`${ns}:${key}`))
      .map(([key]) => `[${ns}] key "${key}" in locale "${locale}" is empty`);
    expect(empty).toEqual([]);
  });
});

describe('parity checks themselves', () => {
  it('describeDiff names the missing key and the locale', () => {
    expect(describeDiff('chat', 'es', ['a', 'b'], ['a'])).toEqual(['[chat] missing key "b" in locale "es"']);
    expect(describeDiff('chat', 'es', ['a'], ['a', 'z'])).toEqual(['[chat] unexpected key "z" in locale "es"']);
  });

  it('placeholdersOf finds each distinct placeholder once', () => {
    expect(placeholdersOf('{{a}} and {{ b }} and {{a}}')).toEqual(['a', 'b']);
  });

  it('pt-BR and es declare plural forms Intl.PluralRules accepts', () => {
    expect(new Intl.PluralRules('pt-BR').select(1)).toBe('one');
    expect(new Intl.PluralRules('es').select(5)).toBe('other');
  });
});
