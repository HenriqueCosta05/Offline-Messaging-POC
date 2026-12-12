import { Secret } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { FakeNativeClient } from '../testing/fake-native';
import { NativeSecurity } from './native-security';

const setup = (onKeysRestored?: () => Promise<void>) => {
  const { encryption } = new FakeNativeClient();
  return { encryption, security: new NativeSecurity(encryption, { onKeysRestored }) };
};

describe('NativeSecurity', () => {
  it('reports the SDK status, and "off" when it cannot be read', async () => {
    const { encryption, security } = setup();
    expect(await security.getStatus()).toEqual({ encryptionReady: true, deviceVerified: true, backupEnabled: true });
    encryption.failWith = new Error('x');
    expect(await security.getStatus()).toEqual({ encryptionReady: false, deviceVerified: false, backupEnabled: false });
  });

  it('wraps the new recovery key in a Secret that never prints', async () => {
    const { security } = setup();
    const key = await security.enableBackup();
    expect(key.reveal()).toBe('EsTc fake recovery key');
    expect(JSON.stringify(key)).not.toContain('EsTc');
  });

  it('fails the backup with a code that carries no secret', async () => {
    const { encryption, security } = setup();
    encryption.failWith = new Error('server said EsTc');
    await expect(security.enableBackup()).rejects.toMatchObject({ code: 'backup_failed', message: 'backup_failed' });
    encryption.failWith = null;
    encryption.recoveryKey = '';
    await expect(security.enableBackup()).rejects.toMatchObject({ code: 'backup_failed' });
  });

  it('recovers with the typed key, then retries undecryptable messages', async () => {
    const retry = vi.fn(async () => {});
    const { encryption, security } = setup(retry);
    await security.restoreFromRecoveryKey(Secret.of('typed key'));
    expect(encryption.recovered).toEqual(['typed key']);
    expect(retry).toHaveBeenCalledOnce();
  });

  it('fails a restore with a code, not the key', async () => {
    const { encryption, security } = setup();
    encryption.failWith = new Error('bad key typed key');
    await expect(security.restoreFromRecoveryKey(Secret.of('typed key'))).rejects.toMatchObject({ code: 'restore_failed', message: 'restore_failed' });
    encryption.failWith = null;
    await expect(security.restoreFromRecoveryKey(Secret.of('typed key'))).resolves.toBeUndefined();
  });
});
