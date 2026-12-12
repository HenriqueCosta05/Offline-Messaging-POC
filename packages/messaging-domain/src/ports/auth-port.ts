import type { AuthCredentials, AuthSession } from '../onboarding';

/** Signs in to the homeserver and keeps the client session alive. */
export interface AuthPort {
  login(credentials: AuthCredentials): Promise<AuthSession>;
  restore(session: AuthSession): Promise<void>;
  setDisplayName(name: string): Promise<void>;
}
