import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, isLocale, resolveLocale, SUPPORTED_LOCALES } from './locale';

describe('resolveLocale', () => {
  it.each([
    [['pt-PT'], 'pt-BR'],
    [['pt-BR'], 'pt-BR'],
    [['es-MX'], 'es'],
    [['es-419'], 'es'],
    [['en-GB'], 'en'],
    [['fr-FR', 'pt-BR'], 'pt-BR'],
    [['es_AR'], 'es'],
    [['PT'], 'pt-BR'],
    [['en-GB', 'pt-BR'], 'en'],
    [['pt-BR', 'es'], 'pt-BR'],
  ])('maps %j to %s', (tags, expected) => {
    expect(resolveLocale(tags)).toBe(expected);
  });

  it.each([[[]], [['']], [['--']], [['x']], [['ptolemy']], [['fr-FR', 'de-DE']], [['  ']]])(
    'falls back to the default for %j',
    (tags) => {
      expect(resolveLocale(tags)).toBe(DEFAULT_LOCALE);
    },
  );

  it('skips malformed tags before a supported one', () => {
    expect(resolveLocale(['', '??', 'es-CL'])).toBe('es');
  });
});

describe('isLocale', () => {
  it('accepts every supported locale and rejects anything else', () => {
    expect(SUPPORTED_LOCALES.every(isLocale)).toBe(true);
    expect([isLocale('pt'), isLocale(undefined), isLocale(3)]).toEqual([false, false, false]);
  });
});
