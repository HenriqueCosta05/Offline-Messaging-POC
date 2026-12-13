import type { AuthSession } from '../auth/session';

export type StoredAccount = { session: AuthSession; onboarded: boolean };

/** Persists the signed-in session (see serializeSession); never the password. */
export interface CredentialStore {
  load(): Promise<StoredAccount | null>;
  save(account: StoredAccount): Promise<void>;
  clear(): Promise<void>;
}
