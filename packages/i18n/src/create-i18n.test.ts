import { describe, expect, it } from 'vitest';

import { createI18n } from './create-i18n';
import { SUPPORTED_LOCALES } from './locale';
import { resources } from './resources';

const translate = (locale: 'en' | 'pt-BR' | 'es', key: string, options?: Record<string, unknown>) =>
  createI18n({ locale }).t(key, { ns: 'chat', ...options });

describe('createI18n', () => {
  it('returns independent instances', () => {
    const a = createI18n({ locale: 'en' });
    const b = createI18n({ locale: 'es' });
    expect([a.language, b.language]).toEqual(['en', 'es']);
    expect(a).not.toBe(b);
  });

  it('is ready synchronously with the requested language', () => {
    expect(createI18n({ locale: 'pt-BR' }).isInitialized).toBe(true);
  });

  it('keeps pt-BR text verbatim from the original app', () => {
    const i18n = createI18n({ locale: 'pt-BR' });
    expect(i18n.t('invalid_phone', { ns: 'errors' })).toBe('Use o formato com DDI, por exemplo +55 11 99999-0000.');
  });

  it('interpolates values', () => {
    expect(createI18n({ locale: 'es' }).t('home.signed_in_as', { ns: 'onboarding', name: 'ana' })).toBe('Iniciaste sesión como ana.');
  });

  it('returns the empty string for the intentionally empty status', () => {
    expect(createI18n({ locale: 'en' }).t('permissions.status.undetermined', { ns: 'onboarding' })).toBe('');
  });

  it.each([
    ['en', 1, '1 unread message'],
    ['en', 5, '5 unread messages'],
    ['pt-BR', 0, '0 mensagem não lida'],
    ['pt-BR', 1, '1 mensagem não lida'],
    ['pt-BR', 2, '2 mensagens não lidas'],
    ['es', 1, '1 mensaje sin leer'],
    ['es', 0, '0 mensajes sin leer'],
    ['es', 3, '3 mensajes sin leer'],
  ] as const)('pluralizes %s count %i', (locale, count, expected) => {
    expect(translate(locale, 'unread', { count })).toBe(expected);
  });

  it('uses the "other" form for the "many" category in pt-BR and es', () => {
    expect(translate('pt-BR', 'unread', { count: 1_000_000 })).toBe('1000000 mensagens não lidas');
    expect(translate('es', 'unread', { count: 1_000_000 })).toBe('1000000 mensajes sin leer');
  });

  it('falls back to English for an unsupported language', async () => {
    const i18n = createI18n({ locale: 'en' });
    await i18n.changeLanguage('fr');
    expect(i18n.t('composer.send', { ns: 'chat' })).toBe('Send');
  });

  it('has resources for every supported locale', () => {
    expect(Object.keys(resources).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });
});
