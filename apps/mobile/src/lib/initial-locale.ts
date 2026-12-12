import { resolveLocale, type Locale } from '@offline/i18n';

import type { LocaleStore } from '@/adapters/locale/locale-store';

/** The saved choice wins; without one, the device languages decide. */
export async function resolveInitialLocale(store: LocaleStore, deviceTags: () => readonly string[]): Promise<Locale> {
  return (await store.load()) ?? resolveLocale(deviceTags());
}
