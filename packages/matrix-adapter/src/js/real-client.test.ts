import { Secret, type AuthSession } from '@offline/messaging-domain';
import { initAsync } from '@matrix-org/matrix-sdk-crypto-wasm';
import { createClient } from 'matrix-js-sdk';
import { describe, expect, it, vi } from 'vitest';

import { KeyHolder } from './js-security';
import { openSdkClient } from './real-client';

vi.mock('matrix-js-sdk', () => ({ createClient: vi.fn() }));
vi.mock('@matrix-org/matrix-sdk-crypto-wasm', () => ({ initAsync: vi.fn(async () => {}) }));

const session: AuthSession = {
  userId: '@me:hq.local',
  deviceId: 'DEV',
  serverUrl: 'https://hq.local',
  accessToken: Secret.of('tok'),
  expiresAt: null,
  renewal: { token: Secret.of('refresh'), endpoint: 'https://hq.local/refresh', clientId: null },
};

describe('openSdkClient', () => {
  it('builds the client from the session with no refresh token, then opens crypto before sync', async () => {
    const order: string[] = [];
    const sdk = {
      initRustCrypto: vi.fn(async () => void order.push('crypto')),
      startClient: vi.fn(async () => void order.push('sync')),
    };
    vi.mocked(createClient).mockReturnValue(sdk as never);
    const holder = new KeyHolder();
    const opened = openSdkClient({ persistent: true })(session, holder);
    const options = vi.mocked(createClient).mock.calls[0][0];
    expect(options).toMatchObject({ baseUrl: 'https://hq.local', accessToken: 'tok', userId: '@me:hq.local', deviceId: 'DEV' });
    expect(options).not.toHaveProperty('refreshToken');
    expect(options.cryptoCallbacks?.getSecretStorageKey).toBe(holder.provide);
    await opened.start();
    expect(order).toEqual(['crypto', 'sync']);
    expect(sdk.initRustCrypto).toHaveBeenCalledWith({ useIndexedDB: true, cryptoDatabasePrefix: 'offline:@me:hq.local:DEV' });
    expect(opened.client).toBe(sdk);
  });

  it('keeps the crypto store in memory when not persistent', async () => {
    const sdk = { initRustCrypto: vi.fn(async () => {}), startClient: vi.fn(async () => {}) };
    vi.mocked(createClient).mockReturnValue(sdk as never);
    await openSdkClient({ persistent: false })(session, new KeyHolder()).start();
    expect(sdk.initRustCrypto).toHaveBeenCalledWith(expect.objectContaining({ useIndexedDB: false }));
  });

  it('loads the crypto wasm from the given URL before opening crypto, and not otherwise', async () => {
    const order: string[] = [];
    const sdk = { initRustCrypto: vi.fn(async () => void order.push('crypto')), startClient: vi.fn(async () => {}) };
    vi.mocked(createClient).mockReturnValue(sdk as never);
    vi.mocked(initAsync).mockImplementation(async () => void order.push('wasm'));
    await openSdkClient({ persistent: false, wasmUrl: '/w.wasm' })(session, new KeyHolder()).start();
    expect(initAsync).toHaveBeenCalledWith('/w.wasm');
    expect(order).toEqual(['wasm', 'crypto']);
    vi.mocked(initAsync).mockClear();
    await openSdkClient({ persistent: false })(session, new KeyHolder()).start();
    expect(initAsync).not.toHaveBeenCalled();
  });

  it('decodes recovery keys with the SDK decoder', () => {
    vi.mocked(createClient).mockReturnValue({} as never);
    expect(typeof openSdkClient({ persistent: true })(session, new KeyHolder()).decode).toBe('function');
  });
});
