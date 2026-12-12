import type { CredentialStore, StoredAccount } from '@offline/messaging-domain';

/** Web keeps tokens out of localStorage (any XSS reads it): the session lasts until the tab closes. */
export class MemoryCredentialStore implements CredentialStore {
  private account: StoredAccount | null = null;

  /** Synchronous read for the composition root, which builds services in render. */
  peek() {
    return this.account;
  }

  async load() {
    return this.account;
  }

  async save(account: StoredAccount) {
    this.account = account;
  }

  async clear() {
    this.account = null;
  }
}
