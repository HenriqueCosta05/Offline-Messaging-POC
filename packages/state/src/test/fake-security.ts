import { Secret, type SecurityPort, type SecurityStatus } from '@offline/messaging-domain';

export const RECOVERY_KEY = 'EsTc 7yQq PcoP';

export class FakeSecurityFailure extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** In-memory SecurityPort: the right key is RECOVERY_KEY; `failNext` rejects the next call. */
export class FakeSecurityPort implements SecurityPort {
  status: SecurityStatus = { encryptionReady: true, deviceVerified: false, backupEnabled: false };
  failNext: Error | null = null;
  readonly restored: string[] = [];

  private fail() {
    const error = this.failNext;
    this.failNext = null;
    if (error) throw error;
  }

  async getStatus() {
    this.fail();
    return { ...this.status };
  }

  async enableBackup() {
    this.fail();
    this.status = { ...this.status, backupEnabled: true };
    return Secret.of(RECOVERY_KEY);
  }

  async restoreFromRecoveryKey(key: Secret) {
    this.fail();
    if (key.reveal() !== RECOVERY_KEY) throw new FakeSecurityFailure('restore_failed');
    this.restored.push('ok');
    this.status = { ...this.status, deviceVerified: true };
  }
}
