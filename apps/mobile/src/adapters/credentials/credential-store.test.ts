import { Secret, type StoredAccount } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

const secure = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 6,
  getItemAsync: vi.fn(async (key: string) => secure.get(key) ?? null),
  setItemAsync: vi.fn(async (key: string, value: string) => void secure.set(key, value)),
  deleteItemAsync: vi.fn(async (key: string) => void secure.delete(key)),
}));

const { SecureCredentialStore } = await import('@/adapters/credentials/secure-credential-store');
const { MemoryCredentialStore } = await import('@/adapters/credentials/memory-credential-store');
const ACCOUNT: StoredAccount = {
  session: {
    userId: '@m:hq',
    deviceId: 'DEV',
    serverUrl: 'https://hs',
    accessToken: Secret.of('tok'),
    expiresAt: 1234,
    renewal: { token: Secret.of('refresh'), endpoint: 'https://hs/refresh', clientId: null },
  },
  onboarded: true,
};
const revealed = (account: StoredAccount | null) =>
  account && { ...account.session, accessToken: account.session.accessToken.reveal(), renewal: account.session.renewal && { ...account.session.renewal, token: account.session.renewal.token.reveal() } };

describe.each([
  ['SecureCredentialStore', () => new SecureCredentialStore()],
  ['MemoryCredentialStore', () => new MemoryCredentialStore()],
])('%s', (_name, create) => {
  it('saves, loads and clears the account', async () => {
    const store = create();
    expect(await store.load()).toBeNull();
    await store.save(ACCOUNT);
    const loaded = await store.load();
    expect(revealed(loaded)).toEqual(revealed(ACCOUNT));
    expect(loaded?.onboarded).toBe(true);
    await store.clear();
    expect(await store.load()).toBeNull();
  });
});

it('treats unreadable secure data as no account', async () => {
  secure.set('onboarding.account', '{broken');
  expect(await new SecureCredentialStore().load()).toBeNull();
});

it('keeps the tokens out of backups and writes them only as the session string', async () => {
  const { setItemAsync } = await import('expo-secure-store');
  await new SecureCredentialStore().save(ACCOUNT);
  expect(setItemAsync).toHaveBeenLastCalledWith('onboarding.account', expect.stringContaining('tok'), { keychainAccessible: 6 });
});
