import { SUPPORTED_LOCALES, type Locale } from '@offline/i18n';

export type LocaleStore = { load: () => Promise<Locale | null>; save: (locale: Locale) => Promise<void> };
export type KeyValue = { get: (key: string) => Promise<string | null>; set: (key: string, value: string) => Promise<void> };

const KEY = 'locale.choice';

/** Remembers the language the person picked; a storage failure never blocks the app. */
export class PersistedLocaleStore implements LocaleStore {
  constructor(private readonly storage: KeyValue) {}

  async load() {
    try {
      const stored = await this.storage.get(KEY);
      return SUPPORTED_LOCALES.find((locale) => locale === stored) ?? null;
    } catch {
      return null;
    }
  }

  async save(locale: Locale) {
    try {
      await this.storage.set(KEY, locale);
    } catch {
      // The choice still applies for this session.
    }
  }
}
