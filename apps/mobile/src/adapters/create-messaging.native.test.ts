import { Secret, type AuthSession, type CredentialStore, type StoredAccount } from '@offline/messaging-domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ create: vi.fn(), open: vi.fn(), restore: vi.fn() }));
vi.mock('@offline/matrix-adapter/native', () => ({ createNativeMessaging: native.create, openNativeClient: native.open, NativeStorage: class { constructor(readonly deps: unknown) {} } }));
vi.mock('@offline/matrix-adapter', () => ({ MatrixAuth: class { restore = native.restore } }));
vi.mock('@/adapters/native/expo-storage', () => ({ expoStorageDeps: () => ({ tag: 'deps' }) }));
vi.mock('@/adapters/native/app-lifecycle', () => ({ appLifecycle: { tag: 'lifecycle' } }));
vi.mock('@/adapters/credentials/secure-credential-store', () => ({ SecureCredentialStore: class {} }));

const { createMessagingServices } = await import('@/adapters/create-messaging.native');

const session: AuthSession = { userId: '@lia:hq', deviceId: 'D', serverUrl: 'https://hq', accessToken: Secret.of('t'), expiresAt: null, renewal: null };

function memoryStore(initial: StoredAccount | null): CredentialStore & { saved: StoredAccount[] } {
  let account = initial;
  const saved: StoredAccount[] = [];
  return { saved, load: async () => account, save: async (next) => void ((account = next), saved.push(next)), clear: async () => void (account = null) };
}

const bundle = () => ({ messaging: { selfId: session.userId }, stop: vi.fn(async () => {}), destroy: vi.fn(async () => {}) });

beforeEach(() => void Object.values(native).forEach((mock) => mock.mockReset()));

describe('createMessagingServices (native)', () => {
  it('builds the Rust adapter with the device storage, lifecycle and the stored session', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    const store = memoryStore({ session, onboarded: true });
    const services = createMessagingServices(session.userId, store);
    const [userId, deps] = native.create.mock.calls[0];
    expect(userId).toBe(session.userId);
    expect(deps).toMatchObject({ open: native.open, storage: { deps: { tag: 'deps' } }, lifecycle: { tag: 'lifecycle' } });
    expect(await deps.loadSession()).toBe(session);
    expect(services).toMatchObject({ messaging: parts.messaging, demo: null });
  });

  it('loads no session when the store is empty', async () => {
    native.create.mockReturnValue(bundle());
    createMessagingServices(session.userId, memoryStore(null));
    expect(await native.create.mock.calls[0][1].loadSession()).toBeNull();
  });

  it('renews through the auth layer and keeps the onboarded flag', async () => {
    native.create.mockReturnValue(bundle());
    const store = memoryStore({ session, onboarded: true });
    createMessagingServices(session.userId, store);
    const renewed = { ...session, accessToken: Secret.of('new') };
    native.restore.mockResolvedValue(renewed);
    await expect(native.create.mock.calls[0][1].renewSession(session)).resolves.toBe(renewed);
    expect(store.saved).toEqual([{ session: renewed, onboarded: true }]);
    const empty = memoryStore(null);
    createMessagingServices(session.userId, empty);
    await native.create.mock.calls[1][1].renewSession(session);
    expect(empty.saved[0].onboarded).toBe(false);
  });

  it('only stops sync on disposal while the account is still signed in', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    createMessagingServices(session.userId, memoryStore({ session, onboarded: true })).dispose();
    await vi.waitFor(() => expect(parts.stop).toHaveBeenCalledOnce());
    expect(parts.destroy).not.toHaveBeenCalled();
  });

  it('wipes the SDK store on disposal once the account is signed out or replaced', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    createMessagingServices(session.userId, memoryStore(null)).dispose();
    createMessagingServices(session.userId, memoryStore({ session: { ...session, userId: '@other:hq' }, onboarded: true })).dispose();
    await vi.waitFor(() => expect(parts.destroy).toHaveBeenCalledTimes(2));
    expect(parts.stop).not.toHaveBeenCalled();
  });

  it('does not throw from disposal when the store cannot be read', async () => {
    native.create.mockReturnValue(bundle());
    const broken: CredentialStore = { load: async () => Promise.reject(new Error('locked')), save: async () => {}, clear: async () => {} };
    expect(() => createMessagingServices(session.userId, broken).dispose()).not.toThrow();
  });
});
