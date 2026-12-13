import { I18nextProvider, useTranslation as useBaseTranslation } from 'react-i18next';

import type { Namespace, TranslationKey } from './catalogs';
import { DEFAULT_LOCALE, isLocale, type Locale } from './locale';

export { I18nextProvider as I18nProvider };

type TranslateOptions = { count?: number } & Record<string, string | number>;

export type TypedTranslate<N extends Namespace> = (key: TranslationKey<N>, options?: TranslateOptions) => string;

/** Typed `t` for one namespace: an unknown key or a key of another namespace fails to compile. */
export const useTranslation = <N extends Namespace>(namespace: N) => {
  const { t } = useBaseTranslation(namespace);
  return { t: t as unknown as TypedTranslate<N> };
};

export const useLocale = () => {
  const { i18n } = useBaseTranslation();
  const locale: Locale = isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
  const setLocale = (next: Locale) => i18n.changeLanguage(next).then(() => undefined);
  return { locale, setLocale };
};
