import { Secret, type AuthSession } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { eventOf, FakeNativeClient, MemoryFiles, MemorySecrets, SELF } from '../testing/fake-native';
import { createNativeMessaging, type AppLifecycle } from './create-native-messaging';
import { NativeStorage, type StoreLocation } from './storage';

const session: AuthSession = { userId: SELF, deviceId: 'DEV', serverUrl: 'https://hq.local', accessToken: Secret.of('old'), expiresAt: null, renewal: null };

function setup() {
  const clients: FakeNativeClient[] = [];
  const open = vi.fn(async (_session: AuthSession, _location: StoreLocation) => {
    const client = new FakeNativeClient();
    client.addRoom('!dm');
    clients.push(client);
    return client;
  });
  const files = new MemoryFiles();
  const secrets = new MemorySecrets();
  const storage = new NativeStorage({ files, secrets, randomHex: () => 'k', dataRoot: '/d', cacheRoot: '/c' });
  const active: Array<(isActive: boolean) => void> = [];
  const lifecycle: AppLifecycle = { onActiveChange: (listener) => (active.push(listener), () => void active.splice(0)) };
  const renewSession = vi.fn(async (current: AuthSession) => ({ ...current, accessToken: Secret.of('fresh') }));
  const bundle = createNativeMessaging(session.userId, { loadSession: async () => session, open, storage, lifecycle, renewSession });
  return { bundle, open, clients, files, secrets, active, renewSession };
}

describe('createNativeMessaging', () => {
  it('restores one client from the session on the account store, then starts sync', async () => {
    const { bundle, open, clients, files } = setup();
    await bundle.messaging.listConversations();
    expect(open).toHaveBeenCalledOnce();
    expect(vi.mocked(open).mock.calls[0][0]).toBe(session);
    expect(vi.mocked(open).mock.calls[0][1].dataPath).toBe('/d/_40_me_3a_hq.local/DEV');
    expect(clients[0].started).toBe(1);
    expect(files.dirs.size).toBe(2);
  });

  it('stops sync in the background and starts it again in the foreground', async () => {
    const { bundle, clients, active } = setup();
    await bundle.messaging.listConversations();
    active[0](false);
    await vi.waitFor(() => expect(clients[0].stopped).toBe(1));
    active[0](true);
    await vi.waitFor(() => expect(clients[0].started).toBe(2));
  });

  it('renews the session and reopens the client on the same store when the token is rejected', async () => {
    const { bundle, open, clients, renewSession } = setup();
    await bundle.messaging.listConversations();
    clients[0].emit({ type: 'auth_error' });
    clients[0].emit({ type: 'auth_error' });
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(renewSession).toHaveBeenCalledOnce();
    expect(clients[0].stopped).toBe(1);
    expect(vi.mocked(open).mock.calls[1][0].accessToken.reveal()).toBe('fresh');
    await bundle.messaging.listConversations();
    clients[1].push('!dm', eventOf({ uniqueId: 'x' }));
    await expect(bundle.messaging.listMessages('!dm', { limit: 5 })).resolves.toHaveLength(1);
  });

  it('keeps the old client when the renewal fails, and can try again', async () => {
    const { bundle, open, clients, renewSession } = setup();
    await bundle.messaging.listConversations();
    renewSession.mockRejectedValueOnce(new Error('revoked'));
    clients[0].emit({ type: 'auth_error' });
    await vi.waitFor(() => expect(renewSession).toHaveBeenCalledOnce());
    clients[0].emit({ type: 'auth_error' });
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
  });

  it('reaches the encryption of the current client', async () => {
    const { bundle } = setup();
    expect(await bundle.security.getStatus()).toMatchObject({ backupEnabled: true });
    expect((await bundle.security.enableBackup()).reveal()).toBe('EsTc fake recovery key');
  });

  it('stop keeps the store; destroy wipes it with its key', async () => {
    const { bundle, clients, files, secrets, active } = setup();
    await bundle.messaging.listConversations();
    await bundle.stop();
    expect(clients[0].stopped).toBe(1);
    expect(active).toHaveLength(0);
    expect(files.dirs.size).toBe(2);
    await bundle.destroy();
    expect(files.dirs.size).toBe(0);
    expect(secrets.values.size).toBe(0);
  });

  it('opens nothing when the stored session belongs to someone else or is gone', async () => {
    const { open } = setup();
    const storage = new NativeStorage({ files: new MemoryFiles(), secrets: new MemorySecrets(), randomHex: () => 'k', dataRoot: '/d', cacheRoot: '/c' });
    const lifecycle = { onActiveChange: () => () => {} };
    const other = createNativeMessaging(SELF, { loadSession: async () => ({ ...session, userId: '@x:hq' }), open, storage, lifecycle, renewSession: vi.fn() });
    const none = createNativeMessaging(SELF, { loadSession: async () => null, open, storage, lifecycle, renewSession: vi.fn() });
    await expect(other.messaging.listConversations()).rejects.toThrow('no_session');
    await expect(none.messaging.listConversations()).rejects.toThrow('no_session');
    await expect(none.destroy()).resolves.toBeUndefined();
  });

  it('survives a client that cannot open', async () => {
    const open = vi.fn(async () => {
      throw new Error('no store');
    });
    const storage = new NativeStorage({ files: new MemoryFiles(), secrets: new MemorySecrets(), randomHex: () => 'k', dataRoot: '/d', cacheRoot: '/c' });
    const bundle = createNativeMessaging(session.userId, { loadSession: async () => session, open, storage, lifecycle: { onActiveChange: () => () => {} }, renewSession: vi.fn() });
    await expect(bundle.messaging.listConversations()).rejects.toThrow('no store');
    await expect(bundle.destroy()).resolves.toBeUndefined();
  });
});
