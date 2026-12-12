import { Secret, type SecurityPort, type SecurityStatus } from '@offline/messaging-domain';

import { SecurityFailure } from '../shared/security-failure';
import type { NativeEncryption } from './sdk';

export type NativeSecurityOptions = {
  /** Runs after keys were restored, so undecryptable messages are tried again. */
  onKeysRestored?: () => Promise<void>;
};

const OFF: SecurityStatus = { encryptionReady: false, deviceVerified: false, backupEnabled: false };

/** SecurityPort over the Rust SDK's recovery: it sets up cross-signing, secret storage and key backup in one call. */
export class NativeSecurity implements SecurityPort {
  constructor(
    private readonly encryption: NativeEncryption,
    private readonly options: NativeSecurityOptions = {},
  ) {}

  getStatus(): Promise<SecurityStatus> {
    return this.encryption.status().catch(() => OFF);
  }

  async enableBackup(): Promise<Secret> {
    const key = await this.encryption.enableRecovery().catch(() => '');
    if (!key) throw new SecurityFailure('backup_failed');
    return Secret.of(key);
  }

  async restoreFromRecoveryKey(key: Secret): Promise<void> {
    try {
      await this.encryption.recover(key.reveal());
      await this.options.onKeysRestored?.();
    } catch {
      throw new SecurityFailure('restore_failed');
    }
  }
}
