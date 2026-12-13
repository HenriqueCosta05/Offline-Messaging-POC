import { describe, expect, it } from 'vitest';

import { PersistedLocaleStore, type KeyValue } from '@/adapters/locale/locale-store';

const memory = (initial: Record<string, string> = {}): KeyValue => {
  const data = new Map(Object.entries(initial));
  return { get: async (key) => data.get(key) ?? null, set: async (key, value) => void data.set(key, value) };
};
const broken: KeyValue = { get: () => Promise.reject(new Error('no')), set: () => Promise.reject(new Error('no')) };

describe('PersistedLocaleStore', () => {
  it('round-trips a choice', async () => {
    const store = new PersistedLocaleStore(memory());
    expect(await store.load()).toBeNull();
    await store.save('es');
    expect(await store.load()).toBe('es');
  });

  it('ignores unsupported stored values', async () => {
    expect(await new PersistedLocaleStore(memory({ 'locale.choice': 'fr' })).load()).toBeNull();
  });

  it('never throws when storage fails', async () => {
    const store = new PersistedLocaleStore(broken);
    expect(await store.load()).toBeNull();
    await expect(store.save('en')).resolves.toBeUndefined();
  });
});
