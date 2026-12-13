import { OnboardingFailure, Secret, type AuthSession } from '@offline/messaging-domain';

import { failureFrom, type Http } from './http';

const CLIENT = '/_matrix/client/v3';
const DEVICE_NAME = 'Offline Protocol PoC';

type LoginBody = { access_token?: string; refresh_token?: string; expires_in_ms?: number; user_id?: string; device_id?: string };

export async function whoami(http: Http, serverUrl: string, token: string): Promise<{ userId: string; deviceId: string | null }> {
  const body = await http(`${serverUrl}${CLIENT}/account/whoami`, { token });
  if (typeof body.user_id !== 'string') throw new OnboardingFailure('unknown');
  return { userId: body.user_id, deviceId: typeof body.device_id === 'string' ? body.device_id : null };
}

function sessionFromLogin(serverUrl: string, body: LoginBody, now: number): AuthSession {
  const { access_token: access, user_id: userId, device_id: deviceId } = body;
  if (!access || !userId || !deviceId) throw new OnboardingFailure('unknown');
  const refresh = body.refresh_token;
  return {
    userId,
    deviceId,
    serverUrl,
    accessToken: Secret.of(access),
    expiresAt: body.expires_in_ms ? now + body.expires_in_ms : null,
    renewal: refresh ? { token: Secret.of(refresh), endpoint: `${serverUrl}${CLIENT}/refresh`, clientId: null } : null,
  };
}

type Credentials = { type: string } & Record<string, unknown>;

/** `POST /login` (spec: legacy API). Asks for refresh tokens so the server may issue short-lived access tokens. */
export async function login(http: Http, serverUrl: string, credentials: Credentials, now: number): Promise<AuthSession> {
  const json = { ...credentials, initial_device_display_name: DEVICE_NAME, refresh_token: true };
  try {
    return sessionFromLogin(serverUrl, (await http(`${serverUrl}${CLIENT}/login`, { method: 'POST', json })) as LoginBody, now);
  } catch (error) {
    throw failureFrom(error);
  }
}

// TEMPORARY: matrix.org is moving to OAuth-only; keep this fallback until the redirect flow is the default.
export const passwordCredentials = (username: string, password: string): Credentials => ({
  type: 'm.login.password',
  identifier: { type: 'm.id.user', user: username },
  password,
});

export const tokenCredentials = (token: string): Credentials => ({ type: 'm.login.token', token });

/** `POST /refresh`: the server rotates the refresh token, so keep the new one. */
export async function refreshLegacy(http: Http, session: AuthSession, now: number): Promise<AuthSession> {
  const { renewal } = session;
  if (!renewal || renewal.clientId) throw new OnboardingFailure('session_expired');
  const body = (await http(renewal.endpoint, { method: 'POST', json: { refresh_token: renewal.token.reveal() } }).catch((error) => {
    throw failureFrom(error);
  })) as LoginBody;
  if (!body.access_token) throw new OnboardingFailure('session_expired');
  const next = body.refresh_token ? Secret.of(body.refresh_token) : renewal.token;
  const expiresAt = body.expires_in_ms ? now + body.expires_in_ms : null;
  return { ...session, accessToken: Secret.of(body.access_token), expiresAt, renewal: { ...renewal, token: next } };
}

export const logout = (http: Http, session: AuthSession) =>
  http(`${session.serverUrl}${CLIENT}/logout`, { method: 'POST', json: {}, token: session.accessToken.reveal() });
