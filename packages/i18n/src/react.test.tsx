// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { createI18n } from './create-i18n';
import { I18nProvider, useLocale, useTranslation } from './react';

const wrapperFor = (locale: 'en' | 'pt-BR' | 'es') => {
  const i18n = createI18n({ locale });
  return ({ children }: { children: ReactNode }) => createElement(I18nProvider, { i18n }, children);
};

describe('useTranslation', () => {
  it('translates keys of its namespace', () => {
    const { result } = renderHook(() => useTranslation('chat'), { wrapper: wrapperFor('pt-BR') });
    expect(result.current.t('composer.placeholder')).toBe('Digite uma mensagem');
    expect(result.current.t('unread', { count: 3 })).toBe('3 mensagens não lidas');
  });

  it('rejects unknown keys and keys of another namespace at compile time', () => {
    const { result } = renderHook(() => useTranslation('chat'), { wrapper: wrapperFor('en') });
    // @ts-expect-error not a key of chat
    result.current.t('does.not.exist');
    // @ts-expect-error belongs to the errors namespace
    result.current.t('invalid_phone');
    // @ts-expect-error plural suffixes are not callable keys
    result.current.t('unread_one');
    expect(true).toBe(true);
  });
});

describe('useLocale', () => {
  it('exposes the locale and re-renders consumers after setLocale', async () => {
    const { result } = renderHook(
      () => ({ locale: useLocale(), chat: useTranslation('chat') }),
      { wrapper: wrapperFor('en') },
    );
    expect(result.current.locale.locale).toBe('en');
    await act(() => result.current.locale.setLocale('es'));
    expect(result.current.locale.locale).toBe('es');
    expect(result.current.chat.t('composer.send')).toBe('Enviar');
  });

  it('reports the default locale when the language is unsupported', async () => {
    const i18n = createI18n({ locale: 'es' });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(I18nProvider, { i18n }, children);
    const { result } = renderHook(() => useLocale(), { wrapper });
    await act(() => i18n.changeLanguage('fr'));
    expect(result.current.locale).toBe('en');
  });
});
