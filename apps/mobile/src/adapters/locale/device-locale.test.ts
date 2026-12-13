import { expect, it, vi } from 'vitest';

import { deviceLanguageTags } from '@/adapters/locale/device-locale';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'pt-BR' }, { languageTag: 'en-US' }] }));

it('lists the device language tags in order', () => {
  expect(deviceLanguageTags()).toEqual(['pt-BR', 'en-US']);
});
