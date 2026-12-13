import { parseSession, serializeSession } from './session';
import type { StoredAccount } from '../ports/credential-store';

/** What a credential store writes: one string holding the session secrets, to keep inside the store. */
export const serializeAccount = (account: StoredAccount): string =>
  JSON.stringify({ session: serializeSession(account.session), onboarded: account.onboarded });

export function parseAccount(raw: string): StoredAccount | null {
  try {
    const { session, onboarded } = JSON.parse(raw) as { session?: unknown; onboarded?: unknown };
    const parsed = typeof session === 'string' ? parseSession(session) : null;
    return parsed ? { session: parsed, onboarded: onboarded === true } : null;
  } catch {
    return null;
  }
}
