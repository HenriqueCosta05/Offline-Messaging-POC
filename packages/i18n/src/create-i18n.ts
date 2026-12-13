import { createInstance, type i18n } from 'i18next';

import { NAMESPACES } from './catalogs';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './locale';
import { resources } from './resources';

export type I18nInstance = i18n;

/** Own i18next instance (never the global one); resources are bundled, so init is synchronous. */
export const createI18n = ({ locale }: { locale: Locale }): I18nInstance => {
  const instance = createInstance();
  void instance.init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [...SUPPORTED_LOCALES],
    load: 'currentOnly',
    ns: NAMESPACES,
    defaultNS: 'common',
    resources,
    keySeparator: false,
    initAsync: false,
    returnEmptyString: true,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
  return instance;
};
