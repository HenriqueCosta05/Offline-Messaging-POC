import { Secret } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { FakeClient } from '../testing/fake-sdk';
import { JsSecurity, KeyHolder, SecurityFailure } from './js-security';

function setup() {
  const client = new FakeClient();
  const holder = new KeyHolder();
  const onKeysRestored = vi.fn(async () => {});
  const decode = vi.fn((encoded: string) => new Uint8Array(encoded.length) as Uint8Array<ArrayBuffer>);
  const security = new JsSecurity(client, { userId: '@me:hq.local', decode, holder, onKeysRestored });
  return { client, holder, security, onKeysRestored, decode };
}

describe('getStatus', () => {
  it('reports cross-signing, device verification and backup', async () => {
    const { client, security } = setup();
    expect(await security.getStatus()).toEqual({ encryptionReady: true, deviceVerified: true, backupEnabled: true });
    client.crypto.crossSigning = false;
    client.crypto.verified = null;
    client.crypto.backup = null;
    expect(await security.getStatus()).toEqual({ encryptionReady: false, deviceVerified: false, backupEnabled: false });
  });

  it('is not ready when crypto never started or the device is unknown', async () => {
    const { client, security } = setup();
    client.getDeviceId = () => null;
    expect((await security.getStatus()).deviceVerified).toBe(false);
    client.getCrypto = () => undefined;
    expect(await security.getStatus()).toEqual({ encryptionReady: false, deviceVerified: false, backupEnabled: false });
  });
});

describe('enableBackup', () => {
  it('sets up cross-signing, secret storage and backup, and returns the key as a Secret', async () => {
    const { client, security } = setup();
    const key = await security.enableBackup();
    expect(client.crypto.calls).toEqual(['crossSigning', 'secretStorage']);
    expect(key).toBeInstanceOf(Secret);
    expect(key.reveal()).toBe('EsTc fake recovery key');
    expect(String(key)).toBe('[secret]');
  });

  it('fails without leaking the key or the cause', async () => {
    const { client, security } = setup();
    client.crypto.failWith = new Error('uia needed EsTc fake recovery key');
    const error = await security.enableBackup().catch((e: unknown) => e);
    expect(error).toEqual(new SecurityFailure('backup_failed'));
    expect((error as Error).message).toBe('backup_failed');
  });

  it('fails when the SDK gives no encoded key, or no crypto', async () => {
    const { client, security } = setup();
    client.crypto.recoveryKey = undefined;
    await expect(security.enableBackup()).rejects.toMatchObject({ code: 'backup_failed' });
    client.getCrypto = () => undefined;
    await expect(security.enableBackup()).rejects.toMatchObject({ code: 'crypto_unavailable' });
  });
});

describe('restoreFromRecoveryKey', () => {
  it('loads the backup key from secret storage, restores, retries decryption and forgets the key', async () => {
    const { client, holder, security, onKeysRestored, decode } = setup();
    client.crypto.loadSessionBackupPrivateKeyFromSecretStorage = async () => {
      client.crypto.calls.push('load');
      expect(await holder.provide({ keys: { K1: {} } })).toEqual(['K1', expect.any(Uint8Array)]);
    };
    await security.restoreFromRecoveryKey(Secret.of('typed key'));
    expect(decode).toHaveBeenCalledWith('typed key');
    expect(client.crypto.calls).toEqual(['load', 'restoreBackup', 'crossSigning']);
    expect(onKeysRestored).toHaveBeenCalledOnce();
    expect(await holder.provide({ keys: { K1: {} } })).toBeNull();
  });

  it('forgets the key and reports restore_failed when the key is wrong', async () => {
    const { client, holder, security, onKeysRestored } = setup();
    client.crypto.failWith = new Error('bad key');
    await expect(security.restoreFromRecoveryKey(Secret.of('wrong'))).rejects.toEqual(new SecurityFailure('restore_failed'));
    expect(onKeysRestored).not.toHaveBeenCalled();
    expect(await holder.provide({ keys: { K1: {} } })).toBeNull();
  });

  it('works without a retry hook and fails without crypto', async () => {
    const client = new FakeClient();
    const security = new JsSecurity(client, { userId: '@me', decode: () => new Uint8Array(1), holder: new KeyHolder() });
    await security.restoreFromRecoveryKey(Secret.of('k'));
    client.getCrypto = () => undefined;
    await expect(security.restoreFromRecoveryKey(Secret.of('k'))).rejects.toMatchObject({ code: 'crypto_unavailable' });
  });
});

describe('KeyHolder', () => {
  it('provides nothing without a key or without a key id, and zeroes the key on clear', async () => {
    const holder = new KeyHolder();
    expect(await holder.provide({ keys: { K: {} } })).toBeNull();
    const bytes = new Uint8Array([1, 2, 3]);
    holder.hold(bytes);
    expect(await holder.provide({ keys: {} })).toBeNull();
    holder.clear();
    expect([...bytes]).toEqual([0, 0, 0]);
  });
});
