import * as SecureStore from 'expo-secure-store';

import { parseAccount, serializeAccount, type CredentialStore, type StoredAccount } from '@offline/messaging-domain';

const KEY = 'onboarding.account';
// Readable after the first unlock (background sync) and kept out of backups and device transfers.
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** Keeps the Matrix session in the Keychain / Keystore. */
export class SecureCredentialStore implements CredentialStore {
  async load(): Promise<StoredAccount | null> {
    const raw = await SecureStore.getItemAsync(KEY, OPTIONS);
    return raw ? parseAccount(raw) : null;
  }

  async save(account: StoredAccount) {
    await SecureStore.setItemAsync(KEY, serializeAccount(account), OPTIONS);
  }

  async clear() {
    await SecureStore.deleteItemAsync(KEY, OPTIONS);
  }
}
