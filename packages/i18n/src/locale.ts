export const SUPPORTED_LOCALES = ['en', 'pt-BR', 'es'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

const LANGUAGE_TO_LOCALE: Readonly<Record<string, Locale>> = { en: 'en', pt: 'pt-BR', es: 'es' };

const localeOfTag = (tag: string): Locale | undefined => {
  const language = tag.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  return LANGUAGE_TO_LOCALE[language];
};

/** Picks the first device language tag we support (any pt* is pt-BR); falls back to English. */
export const resolveLocale = (deviceLanguageTags: readonly string[]): Locale => {
  for (const tag of deviceLanguageTags) {
    const locale = localeOfTag(tag);
    if (locale) return locale;
  }
  return DEFAULT_LOCALE;
};

export const isLocale = (value: unknown): value is Locale => SUPPORTED_LOCALES.some((locale) => locale === value);
