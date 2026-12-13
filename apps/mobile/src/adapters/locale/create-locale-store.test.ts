import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLocaleStore } from '@/adapters/locale/create-locale-store';

const secure = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void secure.set(key, value),
}));

afterEach(() => vi.unstubAllGlobals());

describe('createLocaleStore', () => {
  it('uses the secure store on native', async () => {
    const store = createLocaleStore('ios');
    await store.save('pt-BR');
    expect(secure.get('locale.choice')).toBe('pt-BR');
    expect(await store.load()).toBe('pt-BR');
  });

  it('uses localStorage on the web', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
    const store = createLocaleStore('web');
    await store.save('es');
    expect(data.get('locale.choice')).toBe('es');
    expect(await store.load()).toBe('es');
  });

  it('survives a web runtime without localStorage', async () => {
    vi.stubGlobal('localStorage', undefined);
    const store = createLocaleStore('web');
    await store.save('es');
    expect(await store.load()).toBeNull();
  });
});
