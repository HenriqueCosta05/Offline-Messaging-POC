import type { AuthPort, AuthSession } from '@offline/messaging-domain';
import { MatrixAuth } from '@offline/matrix-adapter';

import { MemoryCredentialStore } from '@/adapters/credentials/memory-credential-store';

/** The web session store, shared by sign-in and the chat adapter; memory only, so a reload signs out. */
export const webCredentials = new MemoryCredentialStore();

// Renewal is due this long before expiry, so a token never lapses while a request is in flight.
const RENEW_EARLY_MS = 60_000;

/** Renews through the auth layer and keeps the rotated refresh token in the store. */
export async function renewStoredSession(
  current: AuthSession,
  auth: AuthPort = new MatrixAuth({ now: () => Date.now() + RENEW_EARLY_MS }),
  store: MemoryCredentialStore = webCredentials,
): Promise<AuthSession> {
  const next = await auth.restore(current);
  await store.save({ session: next, onboarded: store.peek()?.onboarded ?? false });
  return next;
}
