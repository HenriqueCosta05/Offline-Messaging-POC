import { Secret } from '@offline/messaging-domain';

export interface FileSystemPort {
  ensureDir(path: string): Promise<void>;
  removeDir(path: string): Promise<void>;
}

export interface SecretStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export type StorageDeps = {
  files: FileSystemPort;
  secrets: SecretStore;
  /** Random bytes as hex, from the platform's secure generator. */
  randomHex: (bytes: number) => string;
  dataRoot: string;
  cacheRoot: string;
};

export type Account = { userId: string; deviceId: string };
export type StoreLocation = { dataPath: string; cachePath: string; passphrase: Secret };

const PASSPHRASE_BYTES = 32;

/** One-to-one name safe for paths and secure-store keys: every character outside [A-Za-z0-9.-] becomes `_` plus its hex code. */
export const safeName = (text: string) => text.replace(/[^A-Za-z0-9.-]/g, (char) => `_${char.codePointAt(0)?.toString(16)}_`);

/** Per-account store: the SDK database and caches live in their own directories, the key in the secure store. */
export class NativeStorage {
  constructor(private readonly deps: StorageDeps) {}

  async open(account: Account): Promise<StoreLocation> {
    const { dataPath, cachePath } = this.pathsOf(account);
    const { value, fresh } = await this.passphraseOf(account);
    if (fresh) await Promise.all([this.deps.files.removeDir(dataPath), this.deps.files.removeDir(cachePath)]); // a store whose key is gone (restored backup) cannot be read
    await Promise.all([this.deps.files.ensureDir(dataPath), this.deps.files.ensureDir(cachePath)]);
    return { dataPath, cachePath, passphrase: Secret.of(value) };
  }

  /** Sign-out: the database, the caches and the key that opens them. */
  async wipe(account: Account): Promise<void> {
    const { dataPath, cachePath } = this.pathsOf(account);
    await Promise.all([this.deps.files.removeDir(dataPath), this.deps.files.removeDir(cachePath), this.deps.secrets.remove(this.keyOf(account))]);
  }

  private async passphraseOf(account: Account): Promise<{ value: string; fresh: boolean }> {
    const key = this.keyOf(account);
    const stored = await this.deps.secrets.get(key);
    if (stored) return { value: stored, fresh: false };
    const value = this.deps.randomHex(PASSPHRASE_BYTES);
    await this.deps.secrets.set(key, value);
    return { value, fresh: true };
  }

  private pathsOf({ userId, deviceId }: Account) {
    const name = `${safeName(userId)}/${safeName(deviceId)}`;
    return { dataPath: `${this.deps.dataRoot}/${name}`, cachePath: `${this.deps.cacheRoot}/${name}` };
  }

  private keyOf({ userId, deviceId }: Account) {
    return `matrix.store.${safeName(userId)}.${safeName(deviceId)}`;
  }
}
