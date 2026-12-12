import { Secret } from './secret';

/** How to get a new access token: POST to `endpoint`; `clientId` is set for the redirect flow. */
export type SessionRenewal = { token: Secret; endpoint: string; clientId: string | null };

export type AuthSession = {
  userId: string;
  deviceId: string;
  serverUrl: string;
  accessToken: Secret;
  expiresAt: number | null;
  renewal: SessionRenewal | null;
};

type StoredRenewal = { token: string; endpoint: string; clientId: string | null };
type StoredSession = Omit<AuthSession, 'accessToken' | 'renewal'> & { accessToken: string; renewal: StoredRenewal | null };

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** The only place that reveals secrets for storage; keep the output inside the credential store. */
export function serializeSession(session: AuthSession): string {
  const { renewal } = session;
  const stored: StoredSession = {
    ...session,
    accessToken: session.accessToken.reveal(),
    renewal: renewal && { ...renewal, token: renewal.token.reveal() },
  };
  return JSON.stringify(stored);
}

function reviveRenewal(renewal: Partial<StoredRenewal> | null | undefined): SessionRenewal | null {
  if (!renewal || !isText(renewal.token) || !isText(renewal.endpoint)) return null;
  return { token: Secret.of(renewal.token), endpoint: renewal.endpoint, clientId: renewal.clientId ?? null };
}

function revive(raw: Partial<StoredSession>): AuthSession | null {
  const { userId, deviceId, serverUrl, accessToken } = raw;
  if (!isText(userId) || !isText(deviceId) || !isText(serverUrl) || !isText(accessToken)) return null;
  const expiresAt = typeof raw.expiresAt === 'number' ? raw.expiresAt : null;
  return { userId, deviceId, serverUrl, accessToken: Secret.of(accessToken), expiresAt, renewal: reviveRenewal(raw.renewal) };
}

export function parseSession(raw: string): AuthSession | null {
  try {
    return revive(JSON.parse(raw) as Partial<StoredSession>);
  } catch {
    return null;
  }
}

export const isExpired = (session: AuthSession, now: number, skewMs = 60_000) =>
  session.expiresAt !== null && now + skewMs >= session.expiresAt;
