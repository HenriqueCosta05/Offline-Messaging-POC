import { Secret, type AuthSession, type ServerInfo } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { fakeServer, MATRIX_ORG, matrixOrgRoutes, type Reply } from '../testing/fake-server';
import { MatrixAuth } from './matrix-auth';

const BASE = MATRIX_ORG.base;
const LOGIN = `POST ${BASE}/_matrix/client/v3/login`;
const SERVER = { serverUrl: BASE } as ServerInfo;
const NOW = 1_000_000;
const ok = (extra: object = {}): Reply => ({
  body: { access_token: 'syt_access', user_id: '@ana:matrix.org', device_id: 'DEV', ...extra },
});

const setup = (routes: Record<string, Reply | ((seen: never) => Reply)> = {}) => {
  const server = fakeServer({ ...matrixOrgRoutes(), ...routes } as ReturnType<typeof matrixOrgRoutes>);
  return { server, auth: new MatrixAuth({ fetch: server.fetch, now: () => NOW }) };
};

const session = (patch: Partial<AuthSession> = {}): AuthSession => ({
  userId: '@ana:matrix.org',
  deviceId: 'DEV',
  serverUrl: BASE,
  accessToken: Secret.of('old-access'),
  expiresAt: null,
  renewal: { token: Secret.of('old-refresh'), endpoint: `${BASE}/_matrix/client/v3/refresh`, clientId: null },
  ...patch,
});

describe('discover', () => {
  it('delegates to server discovery', async () => {
    const info = await setup().auth.discover('matrix.org');
    expect(info).toMatchObject({ serverUrl: BASE, registration: 'disabled', methods: ['password', 'token'] });
  });
});

describe('password sign-in', () => {
  const password = { kind: 'password', username: 'ana', password: 'hunter2' } as const;

  it('posts m.login.password asking for refresh tokens and returns an opaque session', async () => {
    const { auth, server } = setup({ [LOGIN]: ok({ refresh_token: 'syt_refresh', expires_in_ms: 60_000 }) });
    const result = await auth.signIn(SERVER, password);
    expect(server.bodyOf(0)).toMatchObject({
      type: 'm.login.password',
      identifier: { type: 'm.id.user', user: 'ana' },
      password: 'hunter2',
      refresh_token: true,
    });
    expect(result).toMatchObject({ userId: '@ana:matrix.org', deviceId: 'DEV', serverUrl: BASE, expiresAt: NOW + 60_000 });
    expect(result.accessToken.reveal()).toBe('syt_access');
    expect(result.renewal?.endpoint).toBe(`${BASE}/_matrix/client/v3/refresh`);
    expect(JSON.stringify(result)).not.toContain('syt_');
  });

  it('keeps no renewal or expiry when the server issues long-lived tokens', async () => {
    const result = await setup({ [LOGIN]: ok() }).auth.signIn(SERVER, password);
    expect(result).toMatchObject({ expiresAt: null, renewal: null });
  });

  it('signs in with a login token', async () => {
    const { auth, server } = setup({ [LOGIN]: ok() });
    await auth.signIn(SERVER, { kind: 'token', token: 'login-token' });
    expect(server.bodyOf(0)).toMatchObject({ type: 'm.login.token', token: 'login-token' });
  });

  it.each([
    [403, { errcode: 'M_FORBIDDEN', error: 'Invalid username or password' }, 'invalid_credentials'],
    [403, { errcode: 'M_USER_DEACTIVATED', error: 'This account has been deactivated' }, 'account_deactivated'],
    [400, { errcode: 'M_UNRECOGNIZED', error: 'Unknown login type' }, 'unsupported_flow'],
    [500, { errcode: 'M_UNKNOWN' }, 'server_unreachable'],
  ])('maps %i %j to %s', async (status, body, code) => {
    await expect(setup({ [LOGIN]: { status, body } }).auth.signIn(SERVER, password)).rejects.toMatchObject({ code });
  });

  it('shows the wait of M_LIMIT_EXCEEDED', async () => {
    const limited: Reply = { status: 429, body: { errcode: 'M_LIMIT_EXCEEDED', error: 'Too Many Requests', retry_after_ms: 8000 } };
    await expect(setup({ [LOGIN]: limited }).auth.signIn(SERVER, password)).rejects.toMatchObject({
      code: 'rate_limited',
      detail: { retryAfterMs: 8000 },
    });
  });

  it('reports an unreachable server', async () => {
    await expect(setup({ [LOGIN]: new TypeError('Network request failed') }).auth.signIn(SERVER, password)).rejects.toMatchObject({
      code: 'server_unreachable',
    });
  });

  it('rejects an answer without a token or device', async () => {
    await expect(setup({ [LOGIN]: { body: { user_id: '@a:b' } } }).auth.signIn(SERVER, password)).rejects.toMatchObject({ code: 'unknown' });
  });

  it('never puts the password or token in an error', async () => {
    const error = await setup({ [LOGIN]: { status: 403, body: { errcode: 'M_FORBIDDEN' } } }).auth.signIn(SERVER, password).catch((e) => e);
    expect(JSON.stringify(error) + String(error.message)).not.toContain('hunter2');
  });

  it('has no redirect flow without a runtime', async () => {
    await expect(setup().auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'unsupported_flow' });
  });
});

describe('restore', () => {
  const WHOAMI = `GET ${BASE}/_matrix/client/v3/account/whoami`;
  const REFRESH = `POST ${BASE}/_matrix/client/v3/refresh`;
  const whoami: Reply = { body: { user_id: '@ana:matrix.org', device_id: 'DEV' } };
  const unknown: Reply = { status: 401, body: { errcode: 'M_UNKNOWN_TOKEN', soft_logout: false } };

  it('keeps a session the server still knows, sending the token as bearer', async () => {
    const { auth, server } = setup({ [WHOAMI]: whoami });
    const current = session();
    expect(await auth.restore(current)).toBe(current);
    expect(server.calls[0].headers.Authorization).toBe('Bearer old-access');
  });

  it('refreshes an expired token first and keeps the rotated refresh token', async () => {
    const refreshed = { access_token: 'new-access', refresh_token: 'new-refresh', expires_in_ms: 30_000 };
    const { auth, server } = setup({ [REFRESH]: { body: refreshed }, [WHOAMI]: whoami });
    const result = await auth.restore(session({ expiresAt: NOW - 1 }));
    expect(server.bodyOf(0)).toEqual({ refresh_token: 'old-refresh' });
    expect([result.accessToken.reveal(), result.renewal?.token.reveal(), result.expiresAt]).toEqual(['new-access', 'new-refresh', NOW + 30_000]);
    expect(server.calls[1].headers.Authorization).toBe('Bearer new-access');
  });

  it('keeps the old refresh token when the server does not rotate it', async () => {
    const { auth } = setup({ [REFRESH]: { body: { access_token: 'new-access' } }, [WHOAMI]: whoami });
    const result = await auth.restore(session({ expiresAt: NOW - 1 }));
    expect([result.renewal?.token.reveal(), result.expiresAt]).toEqual(['old-refresh', null]);
  });

  it('refreshes once after M_UNKNOWN_TOKEN and accepts the new token', async () => {
    let known = false;
    const { auth } = setup({
      [WHOAMI]: () => (known ? whoami : unknown),
      [REFRESH]: () => {
        known = true;
        return { body: { access_token: 'new-access' } };
      },
    } as never);
    expect((await auth.restore(session())).accessToken.reveal()).toBe('new-access');
  });

  it('ends the session on M_UNKNOWN_TOKEN when it cannot be renewed', async () => {
    const { auth } = setup({ [WHOAMI]: unknown });
    await expect(auth.restore(session({ renewal: null }))).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('ends the session when the refresh token is rejected', async () => {
    const { auth } = setup({ [REFRESH]: { status: 401, body: { errcode: 'M_UNKNOWN_TOKEN' } } });
    await expect(auth.restore(session({ expiresAt: NOW - 1 }))).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('ends the session when the renewed token is still refused', async () => {
    const { auth } = setup({ [REFRESH]: { body: { access_token: 'new-access' } }, [WHOAMI]: unknown });
    await expect(auth.restore(session({ expiresAt: NOW - 1 }))).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('ends the session when a refresh answer carries no token', async () => {
    const { auth } = setup({ [REFRESH]: { body: {} } });
    await expect(auth.restore(session({ expiresAt: NOW - 1 }))).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('reports a deactivated account', async () => {
    const { auth } = setup({ [WHOAMI]: { status: 403, body: { errcode: 'M_USER_DEACTIVATED' } } });
    await expect(auth.restore(session())).rejects.toMatchObject({ code: 'account_deactivated' });
  });

  it('is not a verdict when the server is unreachable', async () => {
    const { auth } = setup({ [WHOAMI]: new TypeError('offline') });
    await expect(auth.restore(session())).rejects.toMatchObject({ code: 'server_unreachable' });
  });

  it('rejects a whoami answer without a user', async () => {
    const { auth } = setup({ [WHOAMI]: { body: {} } });
    await expect(auth.restore(session())).rejects.toMatchObject({ code: 'unknown' });
  });

  it('cannot refresh a redirect-flow session through /refresh', async () => {
    const redirect = session({ expiresAt: NOW - 1, renewal: { token: Secret.of('r'), endpoint: 'https://x/token', clientId: 'cid' } });
    const { auth } = setup({ 'POST https://x/token': { status: 400, body: { error: 'invalid_grant' } } });
    await expect(auth.restore(redirect)).rejects.toMatchObject({ code: 'session_expired' });
  });
});

describe('sign out', () => {
  it('calls /logout with the bearer token', async () => {
    const { auth, server } = setup({ [`POST ${BASE}/_matrix/client/v3/logout`]: {} });
    await auth.signOut(session());
    expect(server.calls[0].headers.Authorization).toBe('Bearer old-access');
  });

  it('lets the caller handle a server that cannot be told', async () => {
    const { auth } = setup({ [`POST ${BASE}/_matrix/client/v3/logout`]: new TypeError('offline') });
    await expect(auth.signOut(session())).rejects.toMatchObject({ code: 'server_unreachable' });
  });
});
