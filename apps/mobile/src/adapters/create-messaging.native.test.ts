import { Secret, type AuthSession, type CredentialStore, type StoredAccount } from '@offline/messaging-domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ create: vi.fn(), open: vi.fn(), restore: vi.fn() }));
vi.mock('@offline/bridge-adapter', () => ({ createMeshMessaging: () => ({ messaging: { selfId: 'mesh' }, dispose: () => {} }), globalSocketFactory: () => null }));
vi.mock('@offline/matrix-adapter', () => ({ MatrixAuth: class { restore = native.restore } }));
vi.mock('@/adapters/native/expo-storage', () => ({ expoStorageDeps: () => ({ tag: 'deps' }) }));
vi.mock('@/adapters/native/app-lifecycle', () => ({ appLifecycle: { tag: 'lifecycle' } }));
vi.mock('@/adapters/credentials/secure-credential-store', () => ({ SecureCredentialStore: class {} }));

const { createMessagingServices, resetFallbackReport } = await import('@/adapters/create-messaging.native');

const fakeModule = { createNativeMessaging: native.create, openNativeClient: native.open, NativeStorage: class { constructor(readonly deps: unknown) {} } } as never;
const make = (store: CredentialStore) => createMessagingServices(session.userId, store, () => fakeModule);

const session: AuthSession = { userId: '@lia:hq', deviceId: 'D', serverUrl: 'https://hq', accessToken: Secret.of('t'), expiresAt: null, renewal: null };

function memoryStore(initial: StoredAccount | null): CredentialStore & { saved: StoredAccount[] } {
  let account = initial;
  const saved: StoredAccount[] = [];
  return { saved, load: async () => account, save: async (next) => void ((account = next), saved.push(next)), clear: async () => void (account = null) };
}

const bundle = () => ({ messaging: { selfId: session.userId }, security: { tag: 'security' }, stop: vi.fn(async () => {}), destroy: vi.fn(async () => {}) });

beforeEach(() => {
  Object.values(native).forEach((mock) => mock.mockReset());
  vi.restoreAllMocks();
});

describe('createMessagingServices (native)', () => {
  it('builds the Rust adapter with the device storage, lifecycle and the stored session', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    const store = memoryStore({ session, onboarded: true });
    const services = make(store);
    const [userId, deps] = native.create.mock.calls[0];
    expect(userId).toBe(session.userId);
    expect(deps).toMatchObject({ open: native.open, storage: { deps: { tag: 'deps' } }, lifecycle: { tag: 'lifecycle' } });
    expect(await deps.loadSession()).toBe(session);
    expect(services).toMatchObject({ messaging: parts.messaging, security: parts.security, keysPersist: true, notice: null, demo: null });
  });

  it('loads no session when the store is empty', async () => {
    native.create.mockReturnValue(bundle());
    make(memoryStore(null));
    expect(await native.create.mock.calls[0][1].loadSession()).toBeNull();
  });

  it('renews through the auth layer and keeps the onboarded flag', async () => {
    native.create.mockReturnValue(bundle());
    const store = memoryStore({ session, onboarded: true });
    make(store);
    const renewed = { ...session, accessToken: Secret.of('new') };
    native.restore.mockResolvedValue(renewed);
    await expect(native.create.mock.calls[0][1].renewSession(session)).resolves.toBe(renewed);
    expect(store.saved).toEqual([{ session: renewed, onboarded: true }]);
    const empty = memoryStore(null);
    make(empty);
    await native.create.mock.calls[1][1].renewSession(session);
    expect(empty.saved[0].onboarded).toBe(false);
  });

  it('only stops sync on disposal while the account is still signed in', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    make(memoryStore({ session, onboarded: true })).dispose();
    await vi.waitFor(() => expect(parts.stop).toHaveBeenCalledOnce());
    expect(parts.destroy).not.toHaveBeenCalled();
  });

  it('wipes the SDK store on disposal once the account is signed out or replaced', async () => {
    const parts = bundle();
    native.create.mockReturnValue(parts);
    make(memoryStore(null)).dispose();
    make(memoryStore({ session: { ...session, userId: '@other:hq' }, onboarded: true })).dispose();
    await vi.waitFor(() => expect(parts.destroy).toHaveBeenCalledTimes(2));
    expect(parts.stop).not.toHaveBeenCalled();
  });

  it('does not throw from disposal when the store cannot be read', async () => {
    native.create.mockReturnValue(bundle());
    const broken: CredentialStore = { load: async () => Promise.reject(new Error('locked')), save: async () => {}, clear: async () => {} };
    expect(() => make(broken).dispose()).not.toThrow();
  });
});

describe('createMessagingServices (native library cannot load)', () => {
  const failing = () => {
    throw new Error('dlopen failed: libmatrix_sdk_ffi.so (x86_64)');
  };

  it('falls back to the demo chat with a notice instead of crashing', () => {
    resetFallbackReport();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const services = createMessagingServices('@lia:hq', memoryStore(null), failing);
    expect(services).toMatchObject({ security: null, keysPersist: false, notice: 'encrypted_unavailable' });
    expect(services.messaging.selfId).toBe('@lia:hq');
    expect(services.demo).not.toBeNull();
    services.dispose();
  });

  it('logs the reason once per launch, without secrets', () => {
    resetFallbackReport();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    createMessagingServices('@lia:hq', memoryStore(null), failing).dispose();
    createMessagingServices('@lia:hq', memoryStore(null), failing).dispose();
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0])).toContain('dlopen failed');
  });

  it('logs a generic reason when the thrown value is not an error', () => {
    resetFallbackReport();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    createMessagingServices('@lia:hq', memoryStore(null), () => {
      throw 'boom';
    }).dispose();
    expect(String(warn.mock.calls[0][0])).toContain('unknown');
  });
});

describe('mesh bridge opt-in', () => {
  it('uses the mesh adapter, without keys, when EXPO_PUBLIC_BRIDGE_URL is set', () => {
    vi.stubEnv('EXPO_PUBLIC_BRIDGE_URL', 'ws://127.0.0.1:8765');
    const services = make(memoryStore(null));
    vi.unstubAllEnvs();
    expect(services).toMatchObject({ messaging: { selfId: 'mesh' }, security: null, demo: null });
  });
});
