import * as Crypto from 'expo-crypto';
import { Directory, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

import type { StorageDeps } from '@offline/matrix-adapter/native';

const ROOT = 'matrix';
// Readable after the first unlock (background sync) and kept out of backups and device transfers.
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** The Rust SDK wants plain paths, not file:// URLs. */
const plainPath = (uri: string) => uri.replace(/^file:\/\//, '').replace(/\/$/, '');

const files: StorageDeps['files'] = {
  ensureDir: async (path) => new Directory(`file://${path}`).create({ intermediates: true, idempotent: true }),
  removeDir: async (path) => {
    const directory = new Directory(`file://${path}`);
    if (directory.exists) directory.delete();
  },
};

const secrets: StorageDeps['secrets'] = {
  get: (key) => SecureStore.getItemAsync(key, OPTIONS),
  set: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  remove: (key) => SecureStore.deleteItemAsync(key, OPTIONS),
};

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Database in the document directory, caches apart, and the key that opens them in the Keychain / Keystore. */
export const expoStorageDeps = (): StorageDeps => ({
  files,
  secrets,
  randomHex: (bytes) => hex(Crypto.getRandomBytes(bytes)),
  dataRoot: plainPath(`${Paths.document.uri}${ROOT}`),
  cacheRoot: plainPath(`${Paths.cache.uri}${ROOT}`),
});
