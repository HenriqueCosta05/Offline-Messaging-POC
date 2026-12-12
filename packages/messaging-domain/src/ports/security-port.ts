import type { Secret } from '../auth/secret';

export type SecurityStatus = { encryptionReady: boolean; deviceVerified: boolean; backupEnabled: boolean };

/** Encryption keys of this device. A recovery key is a Secret: show it once, never log or store it. */
export interface SecurityPort {
  getStatus(): Promise<SecurityStatus>;
  /** Sets up key backup and returns the new recovery key. */
  enableBackup(): Promise<Secret>;
  restoreFromRecoveryKey(key: Secret): Promise<void>;
}
