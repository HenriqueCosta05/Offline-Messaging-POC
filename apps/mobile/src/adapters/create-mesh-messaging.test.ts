import { afterEach, describe, expect, it, vi } from 'vitest';

const mesh = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@offline/bridge-adapter', () => ({ createMeshMessaging: mesh.create, globalSocketFactory: 'factory' }));

const { bridgeUrl, createMeshServices } = await import('@/adapters/create-mesh-messaging');

afterEach(() => {
  vi.unstubAllEnvs();
  mesh.create.mockReset();
});

describe('bridgeUrl', () => {
  it('is null unless EXPO_PUBLIC_BRIDGE_URL is set to something', () => {
    vi.stubEnv('EXPO_PUBLIC_BRIDGE_URL', '');
    expect(bridgeUrl()).toBeNull();
    vi.stubEnv('EXPO_PUBLIC_BRIDGE_URL', 'ws://127.0.0.1:8765');
    expect(bridgeUrl()).toBe('ws://127.0.0.1:8765');
  });
});

describe('createMeshServices', () => {
  it('builds the mesh adapter for the account over the global socket, without keys or demo controls', () => {
    const dispose = vi.fn();
    const messaging = { selfId: '@lia:hq' };
    mesh.create.mockReturnValue({ messaging, dispose });
    const services = createMeshServices('@lia:hq', 'ws://bridge');
    expect(mesh.create).toHaveBeenCalledWith(expect.objectContaining({ url: 'ws://bridge', selfId: '@lia:hq', createSocket: 'factory' }));
    expect(services).toMatchObject({ messaging, security: null, keysPersist: false, notice: null, demo: null, dispose });
  });

  it('warns with the error code only when the bridge rejects a command', () => {
    mesh.create.mockReturnValue({ messaging: {}, dispose: vi.fn() });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    createMeshServices('@lia:hq', 'ws://bridge');
    mesh.create.mock.calls[0][0].onProtocolError('invalid_recipient', 'details that stay out of the log');
    expect(warn).toHaveBeenCalledWith('[mesh-bridge] the bridge rejected a command: invalid_recipient');
  });
});
