import { createI18n, I18nProvider, useLocale, type I18nInstance, type Locale } from '@offline/i18n';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { LocaleStore } from '@/adapters/locale/locale-store';
import { resolveInitialLocale } from '@/lib/initial-locale';

const StoreContext = createContext<LocaleStore | null>(null);

type LocaleProviderProps = { store: LocaleStore; deviceTags: () => readonly string[]; children: ReactNode };

/** Renders nothing until the saved or device language is known, so no screen flashes the wrong one. */
export function LocaleProvider({ store, deviceTags, children }: LocaleProviderProps) {
  const [i18n, setI18n] = useState<I18nInstance | null>(null);
  useEffect(() => {
    let active = true;
    void resolveInitialLocale(store, deviceTags).then((locale) => {
      if (active) setI18n(createI18n({ locale }));
    });
    return () => {
      active = false;
    };
  }, [store, deviceTags]);
  if (!i18n) return null;
  return (
    <StoreContext.Provider value={store}>
      <I18nProvider i18n={i18n}>{children}</I18nProvider>
    </StoreContext.Provider>
  );
}

/** The current language and a setter that also remembers the choice. */
export function useLanguage() {
  const store = useContext(StoreContext);
  const { locale, setLocale } = useLocale();
  if (!store) throw new Error('useLanguage must be used inside <LocaleProvider>');
  const choose = useCallback(
    async (next: Locale) => {
      await setLocale(next);
      await store.save(next);
    },
    [setLocale, store],
  );
  return { locale, choose };
}
