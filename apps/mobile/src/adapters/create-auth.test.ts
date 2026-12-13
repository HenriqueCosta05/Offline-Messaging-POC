import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'ios', Version: '18' }, PermissionsAndroid: { PERMISSIONS: {} } }));
vi.mock('expo-secure-store', () => ({ AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1 }));
vi.mock('expo-linking', () => ({ createURL: (path: string) => `offlineprotocolpoc://${path}` }));
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: vi.fn() }));
vi.mock('expo-crypto', () => ({ getRandomValues: vi.fn(), digest: vi.fn(), CryptoDigestAlgorithm: { SHA256: 'SHA-256' } }));
vi.mock('expo-notifications', () => ({ getPermissionsAsync: vi.fn(), requestPermissionsAsync: vi.fn() }));
vi.mock('expo-audio', () => ({ getRecordingPermissionsAsync: vi.fn(), requestRecordingPermissionsAsync: vi.fn() }));
vi.mock('expo-contacts', () => ({ getPermissionsAsync: vi.fn(), requestPermissionsAsync: vi.fn() }));

const { createAuthServices, readAuthConfig } = await import('@/adapters/create-auth');

const BASE = { defaultServer: 'matrix.org', provisioning: null, oauth: null, platform: 'ios' };
const name = (value: object | null) => value?.constructor.name;

afterEach(() => vi.unstubAllEnvs());

describe('createAuthServices', () => {
  it('uses the real auth over fetch, no provisioning and the Keychain on a phone', () => {
    const ports = createAuthServices(BASE);
    expect(name(ports.auth)).toBe('MatrixAuth');
    expect(ports.provisioning).toBeNull();
    expect(name(ports.permissions)).toBe('ExpoPermissions');
    expect(name(ports.store)).toBe('SecureCredentialStore');
  });

  it('adds the bridge only when it is configured', () => {
    const ports = createAuthServices({ ...BASE, provisioning: { url: 'http://pc:8766', token: 't', serverUrl: 'http://pc:8008' } });
    expect(name(ports.provisioning)).toBe('HttpProvisioning');
  });

  it('falls back to memory and demo permissions on the web', () => {
    const ports = createAuthServices({ ...BASE, platform: 'web' });
    expect(name(ports.permissions)).toBe('DemoPermissions');
    expect(name(ports.store)).toBe('MemoryCredentialStore');
  });

  it('builds with the redirect flow configured, whether or not the runtime can run it', () => {
    const oauth = { clientName: 'Offline', clientUri: 'https://example.org' };
    expect(name(createAuthServices({ ...BASE, oauth }).auth)).toBe('MatrixAuth');
  });
});

describe('readAuthConfig', () => {
  it('defaults to matrix.org with nothing else configured', () => {
    vi.stubEnv('EXPO_PUBLIC_MATRIX_SERVER', '');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_URL', '');
    vi.stubEnv('EXPO_PUBLIC_OAUTH_CLIENT_URI', '');
    expect(readAuthConfig()).toEqual({ defaultServer: 'matrix.org', provisioning: null, oauth: null, platform: 'ios' });
  });

  it('reads the server, the bridge and the redirect-flow client from the environment', () => {
    vi.stubEnv('EXPO_PUBLIC_MATRIX_SERVER', 'hs.example.com');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_URL', 'http://pc:8766');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_SERVER', 'http://pc:8008');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_TOKEN', 't0ken');
    vi.stubEnv('EXPO_PUBLIC_OAUTH_CLIENT_URI', 'https://example.org');
    expect(readAuthConfig()).toEqual({
      defaultServer: 'hs.example.com',
      provisioning: { url: 'http://pc:8766', serverUrl: 'http://pc:8008', token: 't0ken' },
      oauth: { clientName: 'Offline Protocol PoC', clientUri: 'https://example.org' },
      platform: 'ios',
    });
  });

  it('needs both the bridge URL and the server it serves', () => {
    vi.stubEnv('EXPO_PUBLIC_PROVISION_URL', 'http://pc:8766');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_SERVER', '');
    expect(readAuthConfig().provisioning).toBeNull();
  });

  it('allows an empty bridge token', () => {
    vi.stubEnv('EXPO_PUBLIC_PROVISION_URL', 'http://pc:8766');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_SERVER', 'http://pc:8008');
    vi.stubEnv('EXPO_PUBLIC_PROVISION_TOKEN', undefined as unknown as string);
    expect(readAuthConfig().provisioning?.token).toBe('');
  });
});
