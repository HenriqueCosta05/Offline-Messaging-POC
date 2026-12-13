import * as SecureStore from 'expo-secure-store';

import { PersistedLocaleStore, type KeyValue, type LocaleStore } from '@/adapters/locale/locale-store';

const secureStorage: KeyValue = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
};

// expo-secure-store has no web build, so the browser keeps the choice in localStorage.
const browserStorage: KeyValue = {
  get: async (key) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  set: async (key, value) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
};

export const createLocaleStore = (platform: string): LocaleStore =>
  new PersistedLocaleStore(platform === 'web' ? browserStorage : secureStorage);
