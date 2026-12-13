import { Secret, type AuthSession, type ServerInfo } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { nodeCrypto } from '../testing/fake-crypto';
import { fakeServer, MATRIX_ORG, matrixOrgRoutes, type Reply } from '../testing/fake-server';
import { MatrixAuth } from './matrix-auth';
import type { OAuthRuntime } from './oauth';

const { base, issuer } = MATRIX_ORG;
const REDIRECT = 'offlineprotocolpoc://oauth-callback';
const SERVER = { serverUrl: base } as ServerInfo;
const TOKEN = `POST ${issuer}oauth2/token`;
const NOW = 5_000_000;
const tokenReply: Reply = { body: { access_token: 'mas_access', refresh_token: 'mas_refresh', expires_in: 300, token_type: 'Bearer' } };

const routes = (extra: Record<string, Reply> = {}) => ({
  ...matrixOrgRoutes(),
  [`POST ${issuer}oauth2/registration`]: { status: 201, body: { client_id: 'client-1' } },
  [TOKEN]: tokenReply,
  [`GET ${base}/_matrix/client/v3/account/whoami`]: { body: { user_id: '@ana:matrix.org' } },
  ...extra,
});

type Browser = (url: string) => string | null | Promise<string | null>;
const setup = (browser: Browser, extra: Record<string, Reply> = {}) => {
  const server = fakeServer(routes(extra));
  const seen: string[] = [];
  const runtime: OAuthRuntime = {
    ...nodeCrypto(),
    redirectUri: REDIRECT,
    applicationType: 'native',
    authorize: async (url) => {
      seen.push(url);
      return browser(url);
    },
  };
  const auth = new MatrixAuth({ fetch: server.fetch, now: () => NOW, oauth: { runtime, config: { clientName: 'Offline PoC', clientUri: 'https://example.org' } } });
  return { server, auth, seen };
};

const approve: Browser = (url) => {
  const params = new URL(url).searchParams;
  return `${REDIRECT}?code=the-code&state=${params.get('state')}`;
};

describe('redirect sign-in (OAuth 2.0 + PKCE)', () => {
  it('registers the client, sends the user to the browser and trades the code for a session', async () => {
    const { auth, server, seen } = setup(approve);
    const session = await auth.signIn(SERVER, { kind: 'oauth' });

    const query = new URL(seen[0]).searchParams;
    expect(seen[0].startsWith(`${issuer}authorize`)).toBe(true);
    expect(query.get('code_challenge_method')).toBe('S256');
    expect(query.get('response_type')).toBe('code');
    expect(query.get('client_id')).toBe('client-1');
    expect(query.get('scope')).toMatch(/^urn:matrix:client:api:\* urn:matrix:client:device:[A-Z]{10}$/);

    const registration = server.bodyOf(server.calls.findIndex((call) => call.path.endsWith('registration')));
    expect(registration).toMatchObject({ redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none', application_type: 'native' });

    const exchange = new URLSearchParams(server.calls.find((call) => call.path.endsWith('oauth2/token'))?.body);
    expect(exchange.get('grant_type')).toBe('authorization_code');
    expect(exchange.get('code')).toBe('the-code');
    expect(exchange.get('code_verifier')).toBeTruthy();
    expect(query.get('code_challenge')).not.toBe(exchange.get('code_verifier'));

    expect(session).toMatchObject({ userId: '@ana:matrix.org', serverUrl: base, expiresAt: NOW + 300_000 });
    expect(session.deviceId).toBe(query.get('scope')?.split('device:')[1]);
    expect(session.accessToken.reveal()).toBe('mas_access');
    expect(session.renewal).toMatchObject({ endpoint: `${issuer}oauth2/token`, clientId: 'client-1' });
    expect(JSON.stringify(session)).not.toContain('mas_');
  });

  it('reads the code from a fragment redirect', async () => {
    const { auth } = setup((url) => `${REDIRECT}#code=c&state=${new URL(url).searchParams.get('state')}`);
    await expect(auth.signIn(SERVER, { kind: 'oauth' })).resolves.toBeDefined();
  });

  it('treats a closed browser as cancelled', async () => {
    await expect(setup(() => null).auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_cancelled' });
  });

  it('treats access_denied as cancelled and other errors as failed', async () => {
    await expect(setup(() => `${REDIRECT}?error=access_denied`).auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_cancelled' });
    await expect(setup(() => `${REDIRECT}?error=server_error`).auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_failed' });
  });

  it('rejects a redirect with the wrong state or no code (CSRF)', async () => {
    await expect(setup(() => `${REDIRECT}?code=c&state=forged`).auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_failed' });
    await expect(setup((url) => `${REDIRECT}?state=${new URL(url).searchParams.get('state')}`).auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_failed' });
  });

  it('fails when the server has no usable OAuth metadata', async () => {
    const { auth } = setup(approve, { [`GET ${base}/_matrix/client/v1/auth_metadata`]: { status: 404 } });
    await expect(auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'unsupported_flow' });
  });

  it('reports a refused client registration', async () => {
    const { auth } = setup(approve, { [`POST ${issuer}oauth2/registration`]: { status: 400, body: { error: 'invalid_redirect_uri' } } });
    await expect(auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'unknown' });
  });

  it('reports a refused code exchange and an answer without a token', async () => {
    const refused = setup(approve, { [TOKEN]: { status: 400, body: { error: 'invalid_grant' } } });
    await expect(refused.auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'session_expired' });
    const empty = setup(approve, { [TOKEN]: { body: {} } });
    await expect(empty.auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'oauth_failed' });
  });

  it('works without a refresh token or expiry', async () => {
    const { auth } = setup(approve, { [TOKEN]: { body: { access_token: 'a' } } });
    expect(await auth.signIn(SERVER, { kind: 'oauth' })).toMatchObject({ expiresAt: null, renewal: null });
  });

  it('reports a failed identity check after the exchange', async () => {
    const { auth } = setup(approve, { [`GET ${base}/_matrix/client/v3/account/whoami`]: { status: 401, body: { errcode: 'M_UNKNOWN_TOKEN' } } });
    await expect(auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'session_expired' });
  });
});

describe('redirect session upkeep', () => {
  const stored = (patch: Partial<AuthSession> = {}): AuthSession => ({
    userId: '@ana:matrix.org',
    deviceId: 'DEVICEIDXX',
    serverUrl: base,
    accessToken: Secret.of('old'),
    expiresAt: NOW - 1,
    renewal: { token: Secret.of('old-refresh'), endpoint: `${issuer}oauth2/token`, clientId: 'client-1' },
    ...patch,
  });

  it('renews with the refresh-token grant and keeps the rotated token', async () => {
    const { auth, server } = setup(approve, { [TOKEN]: { body: { access_token: 'n', refresh_token: 'n-refresh', expires_in: 60 } } });
    const result = await auth.restore(stored());
    const form = new URLSearchParams(server.calls[0].body);
    expect([form.get('grant_type'), form.get('refresh_token'), form.get('client_id')]).toEqual(['refresh_token', 'old-refresh', 'client-1']);
    expect([result.accessToken.reveal(), result.renewal?.token.reveal(), result.expiresAt]).toEqual(['n', 'n-refresh', NOW + 60_000]);
  });

  it('keeps the refresh token when the grant does not rotate it', async () => {
    const { auth } = setup(approve, { [TOKEN]: { body: { access_token: 'n' } } });
    expect((await auth.restore(stored())).renewal?.token.reveal()).toBe('old-refresh');
  });

  it('cannot renew without a client id or an access token in the answer', async () => {
    const { auth } = setup(approve, { [TOKEN]: { body: {} } });
    await expect(auth.restore(stored())).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('revokes the refresh token on sign out', async () => {
    const revoke = vi.fn((): Reply => ({}));
    const { auth, server } = setup(approve, { [`POST ${issuer}oauth2/revoke`]: revoke as never });
    await auth.signOut(stored());
    const form = new URLSearchParams(server.calls.find((call) => call.path.endsWith('revoke'))?.body);
    expect([form.get('token'), form.get('client_id')]).toEqual(['old-refresh', 'client-1']);
  });

  it('skips revocation when the server has no revocation endpoint', async () => {
    const metadata = { ...matrixOrgRoutes()[`GET ${base}/_matrix/client/v1/auth_metadata`] } as { body: Record<string, unknown> };
    const { revocation_endpoint: _drop, ...rest } = metadata.body;
    const { auth, server } = setup(approve, { [`GET ${base}/_matrix/client/v1/auth_metadata`]: { body: rest } });
    await auth.signOut(stored());
    expect(server.calls.every((call) => !call.path.endsWith('revoke'))).toBe(true);
  });
});
