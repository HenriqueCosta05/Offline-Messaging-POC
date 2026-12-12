// @vitest-environment jsdom
import { useTranslation } from '@offline/i18n';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { LocaleProvider, useLanguage } from '@/lib/locale-provider';

const makeStore = (saved: 'es' | 'en' | null = null) => ({ load: async () => saved, save: vi.fn(async () => {}) });

function Probe() {
  const { t } = useTranslation('common');
  return <p>{t('continue')}</p>;
}

const wrap = (store: ReturnType<typeof makeStore>, tags: string[] = ['en']) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <LocaleProvider store={store} deviceTags={() => tags}>
        {children}
      </LocaleProvider>
    );
  };

describe('LocaleProvider', () => {
  it('renders nothing until the language is known, then in the saved language', async () => {
    const { container } = render(<Probe />, { wrapper: wrap(makeStore('es')) });
    expect(container.textContent).toBe('');
    await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());
  });

  it('uses the device language without a saved choice', async () => {
    render(<Probe />, { wrapper: wrap(makeStore(), ['pt-BR']) });
    await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());
  });

  it('switches language and remembers the choice', async () => {
    const store = makeStore();
    const { result } = renderHook(() => useLanguage(), { wrapper: wrap(store) });
    await waitFor(() => expect(result.current?.locale).toBe('en'));
    await act(() => result.current.choose('pt-BR'));
    expect(result.current.locale).toBe('pt-BR');
    expect(store.save).toHaveBeenCalledWith('pt-BR');
  });

  it('requires the provider', () => {
    expect(() => renderHook(() => useLanguage())).toThrow('inside <LocaleProvider>');
  });
});
