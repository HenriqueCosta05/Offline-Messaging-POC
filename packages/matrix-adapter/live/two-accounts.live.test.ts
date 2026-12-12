// Opt-in: `nx run matrix-adapter:test:live` with MATRIX_TEST_USER_A / MATRIX_TEST_USER_B ("localpart:password").
import { type AuthSession, type Message } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { MatrixAuth } from '../src/auth/matrix-auth';
import { createMatrixMessaging } from '../src/js/create-matrix-messaging';

declare const process: { env: Record<string, string | undefined> };

const SERVER = process.env.MATRIX_TEST_SERVER ?? 'https://matrix-client.matrix.org';
const TIMEOUT_MS = 120_000;

const credentials = (name: string) => {
  const [username, ...password] = (process.env[name] ?? '').split(':');
  if (!username || password.length === 0) throw new Error(`${name} must be "username:password"`);
  return { username, password: password.join(':') };
};

async function signIn(auth: MatrixAuth, name: string): Promise<AuthSession> {
  const server = await auth.discover(SERVER);
  const { username, password } = credentials(name);
  return auth.signIn(server, { kind: 'password', username, password });
}

async function api(session: AuthSession, path: string, body: unknown) {
  const response = await fetch(`${session.serverUrl}/_matrix/client/v3${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.accessToken.reveal()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} failed with ${response.status}`);
  return (await response.json()) as { room_id?: string };
}

const encrypted = { type: 'm.room.encryption', state_key: '', content: { algorithm: 'm.megolm.v1.aes-sha2' } };

describe.skipIf(!process.env.MATRIX_TEST_USER_A || !process.env.MATRIX_TEST_USER_B)('two accounts on a live server', () => {
  it('sends an encrypted message from A and B receives it readable', async () => {
    const auth = new MatrixAuth();
    const [sessionA, sessionB] = [await signIn(auth, 'MATRIX_TEST_USER_A'), await signIn(auth, 'MATRIX_TEST_USER_B')];
    const renewSession = async (current: AuthSession) => auth.restore(current);
    const a = createMatrixMessaging(sessionA, { renewSession, persistent: false });
    const b = createMatrixMessaging(sessionB, { renewSession, persistent: false });
    try {
      const received = new Promise<Message>((resolve) => {
        b.messaging.subscribe((event) => event.type === 'message_received' && event.message.body === 'live-ping' && resolve(event.message));
      });
      const { room_id: roomId } = await api(sessionA, '/createRoom', { is_direct: true, invite: [sessionB.userId], preset: 'trusted_private_chat', initial_state: [encrypted] });
      await api(sessionB, `/join/${encodeURIComponent(roomId ?? '')}`, {});
      await a.messaging.sendMessage({ conversationId: roomId ?? '', senderId: sessionA.userId, body: 'live-ping', clientId: crypto.randomUUID() });
      expect((await received).decryptionState).toBeUndefined();
    } finally {
      await Promise.all([a.destroy(), b.destroy()]);
      await Promise.all([auth.signOut(sessionA), auth.signOut(sessionB)]);
    }
  }, TIMEOUT_MS);
});
