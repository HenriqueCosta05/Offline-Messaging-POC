import { Secret, type SecurityPort, type SecurityStatus } from '@offline/messaging-domain';

import type { SdkClient, SdkCrypto } from './sdk';

export type SecurityFailureCode = 'crypto_unavailable' | 'backup_failed' | 'restore_failed';

/** The message is the code only: no key or token ever reaches an error. */
export class SecurityFailure extends Error {
  constructor(readonly code: SecurityFailureCode) {
    super(code);
  }
}

/** Decodes a typed recovery key; lets the secret-storage callback hand the SDK the key bytes. */
export type RecoveryKeyDecoder = (encoded: string) => Uint8Array<ArrayBuffer>;

/** Holds the decoded recovery key only while a restore runs. */
export class KeyHolder {
  private bytes: Uint8Array<ArrayBuffer> | null = null;

  hold(bytes: Uint8Array<ArrayBuffer>) {
    this.bytes = bytes;
  }

  clear() {
    this.bytes?.fill(0);
    this.bytes = null;
  }

  /** Shape of the SDK `getSecretStorageKey` callback. */
  provide = async ({ keys }: { keys: Record<string, unknown> }): Promise<[string, Uint8Array<ArrayBuffer>] | null> => {
    const keyId = Object.keys(keys)[0];
    return this.bytes && keyId ? [keyId, this.bytes] : null;
  };
}

export type JsSecurityOptions = {
  userId: string;
  decode: RecoveryKeyDecoder;
  holder: KeyHolder;
  /** Runs after keys were restored, so undecryptable messages are tried again. */
  onKeysRestored?: () => Promise<void>;
};

/** SecurityPort over the SDK's Rust crypto: cross-signing, secret storage and key backup. */
export class JsSecurity implements SecurityPort {
  constructor(
    private readonly client: SdkClient,
    private readonly options: JsSecurityOptions,
  ) {}

  async getStatus(): Promise<SecurityStatus> {
    const crypto = this.client.getCrypto();
    if (!crypto) return { encryptionReady: false, deviceVerified: false, backupEnabled: false };
    const deviceId = this.client.getDeviceId();
    const verification = deviceId ? await crypto.getDeviceVerificationStatus(this.options.userId, deviceId) : null;
    return {
      encryptionReady: await crypto.isCrossSigningReady(),
      deviceVerified: verification?.crossSigningVerified ?? false,
      backupEnabled: (await crypto.getActiveSessionBackupVersion()) !== null,
    };
  }

  async enableBackup(): Promise<Secret> {
    const crypto = this.cryptoOrFail();
    let encoded: string | undefined;
    try {
      await crypto.bootstrapCrossSigning({ authUploadDeviceSigningKeys: (makeRequest) => makeRequest(null) });
      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => {
          const key = await crypto.createRecoveryKeyFromPassphrase();
          encoded = key.encodedPrivateKey;
          return key;
        },
        setupNewSecretStorage: true,
        setupNewKeyBackup: true,
      });
    } catch {
      throw new SecurityFailure('backup_failed');
    }
    if (!encoded) throw new SecurityFailure('backup_failed');
    return Secret.of(encoded);
  }

  async restoreFromRecoveryKey(key: Secret): Promise<void> {
    const crypto = this.cryptoOrFail();
    try {
      this.options.holder.hold(this.options.decode(key.reveal()));
      await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
      await crypto.restoreKeyBackup();
      await crypto.bootstrapCrossSigning({});
      await this.options.onKeysRestored?.();
    } catch {
      throw new SecurityFailure('restore_failed');
    } finally {
      this.options.holder.clear();
    }
  }

  private cryptoOrFail(): SdkCrypto {
    const crypto = this.client.getCrypto();
    if (!crypto) throw new SecurityFailure('crypto_unavailable');
    return crypto;
  }
}
