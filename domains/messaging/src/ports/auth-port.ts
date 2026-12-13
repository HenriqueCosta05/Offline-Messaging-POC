import type { AuthSession } from '../auth/session';
import type { ServerInfo, SignInMethod } from '../auth/server';

/** Finds out what a server allows, signs in and out, and keeps a stored session usable. */
export interface AuthPort {
  /** Resolves a typed server name or URL and reads the sign-in methods it offers. */
  discover(input: string): Promise<ServerInfo>;
  signIn(server: ServerInfo, method: SignInMethod): Promise<AuthSession>;
  /** Checks a stored session, renews it when it expired, and returns the one to keep. */
  restore(session: AuthSession): Promise<AuthSession>;
  /** Best effort on the server; the caller always clears local state. */
  signOut(session: AuthSession): Promise<void>;
}
