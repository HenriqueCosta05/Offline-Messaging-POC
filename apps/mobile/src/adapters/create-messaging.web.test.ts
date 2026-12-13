import { Secret, type AuthSession } from '@offline/messaging-domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const matrix = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@offline/bridge-adapter', () => ({ createMeshMessaging: () => ({ messaging: { selfId: 'mesh' }, dispose: () => {} }), globalSocketFactory: () => null }));
vi.mock('@offline/matrix-adapter', () => ({ MatrixAuth: class {} }));

const { createMessagingServices: create, CRYPTO_WASM_URL } = await import('@/adapters/create-messaging.web');
const createMessagingServices = (userId: string) => create(userId, () => ({ createMatrixMessaging: matrix.create }) as never);
const { renewStoredSession, webCredentials } = await import('@/adapters/credentials/web-credentials');

const session: AuthSession = {
  userId: '@lia:hq.local',
  deviceId: 'D',
  serverUrl: 'https://hq.local',
  accessToken: Secret.of('tok'),
  expiresAt: null,
  renewal: null,
};

describe('createMessagingServices (web)', () => {
  beforeEach(async () => {
    matrix.create.mockReset();
    await webCredentials.clear();
  });

  it('builds the Matrix adapter from the stored session, without demo controls', async () => {
    const destroy = vi.fn(async () => {});
    const messaging = { selfId: session.userId };
    const security = { tag: 'security' };
    matrix.create.mockReturnValue({ messaging, security, destroy });
    await webCredentials.save({ session, onboarded: true });
    const services = createMessagingServices(session.userId);
    expect(matrix.create).toHaveBeenCalledWith(session, { renewSession: renewStoredSession, persistent: false, wasmUrl: CRYPTO_WASM_URL });
    expect(services).toMatchObject({ messaging, security, keysPersist: false, notice: null, demo: null });
    services.dispose();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('does not throw when deleting the crypto store fails on sign-out', async () => {
    matrix.create.mockReturnValue({ messaging: {}, destroy: async () => Promise.reject(new Error('idb')) });
    await webCredentials.save({ session, onboarded: true });
    expect(() => createMessagingServices(session.userId).dispose()).not.toThrow();
    await Promise.resolve();
  });

  it('refuses to build for an account that has no stored session', async () => {
    expect(() => createMessagingServices(session.userId)).toThrow('no_session');
    await webCredentials.save({ session, onboarded: true });
    expect(() => createMessagingServices('@other:hq.local')).toThrow('no_session');
  });
});

describe('renewStoredSession', () => {
  it('stores the renewed session and keeps the onboarded flag', async () => {
    await webCredentials.save({ session, onboarded: true });
    const renewed = { ...session, accessToken: Secret.of('new') };
    const auth = { restore: vi.fn(async () => renewed) };
    await expect(renewStoredSession(session, auth as never)).resolves.toBe(renewed);
    expect(webCredentials.peek()).toEqual({ session: renewed, onboarded: true });
  });

  it('defaults to not onboarded when nothing is stored', async () => {
    await webCredentials.clear();
    await renewStoredSession(session, { restore: async () => session } as never);
    expect(webCredentials.peek()?.onboarded).toBe(false);
  });
});

describe('mesh bridge opt-in', () => {
  it('uses the mesh adapter, without keys, when EXPO_PUBLIC_BRIDGE_URL is set', () => {
    vi.stubEnv('EXPO_PUBLIC_BRIDGE_URL', 'ws://127.0.0.1:8765');
    const services = createMessagingServices(session.userId);
    vi.unstubAllEnvs();
    expect(services).toMatchObject({ messaging: { selfId: 'mesh' }, security: null, demo: null });
  });
});
