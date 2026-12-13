import { describe, expect, it } from 'vitest';

import { fakeServer, MATRIX_ORG, matrixOrgRoutes } from '../testing/fake-server';
import { discoverServer } from './discovery';
import { createHttp } from './http';

const run = (routes: ReturnType<typeof matrixOrgRoutes>, input = 'matrix.org', oauth = true) => {
  const server = fakeServer(routes);
  return { server, result: discoverServer(createHttp(server.fetch), input, oauth) };
};

describe('discoverServer on public matrix.org', () => {
  it('resolves .well-known, reads the flows and finds registration closed', async () => {
    const { result } = run(matrixOrgRoutes());
    expect(await result).toEqual({
      name: 'matrix.org',
      serverUrl: MATRIX_ORG.base,
      methods: ['oauth', 'password', 'token'],
      oauthPreferred: true,
      registration: 'disabled',
      createAccountUrl: MATRIX_ORG.issuer,
    });
  });

  it('offers only password and token where the app cannot run the redirect flow', async () => {
    const { result, server } = run(matrixOrgRoutes(), 'matrix.org', false);
    const info = await result;
    expect(info.methods).toEqual(['password', 'token']);
    expect(info.createAccountUrl).toBeNull();
    expect(server.calls.some((call) => call.path.endsWith('auth_metadata'))).toBe(false);
  });

  it('drops the redirect flow when the server cannot do PKCE with S256', async () => {
    const routes = matrixOrgRoutes();
    routes[`GET ${MATRIX_ORG.base}/_matrix/client/v1/auth_metadata`] = { body: { issuer: 'x', code_challenge_methods_supported: ['plain'] } };
    expect((await run(routes).result).methods).toEqual(['password', 'token']);
  });

  it('drops the redirect flow when auth_metadata is missing', async () => {
    const routes = matrixOrgRoutes();
    routes[`GET ${MATRIX_ORG.base}/_matrix/client/v1/auth_metadata`] = { status: 404, body: { errcode: 'M_UNRECOGNIZED' } };
    expect((await run(routes).result).methods).toEqual(['password', 'token']);
  });
});

describe('discoverServer on other servers', () => {
  const SELF = 'http://192.168.0.10:8008';
  const selfHosted = (flows: unknown[], register: ReturnType<typeof matrixOrgRoutes>[string]) => ({
    [`GET ${SELF}/.well-known/matrix/client`]: { status: 404, body: { errcode: 'M_NOT_FOUND' } },
    [`GET ${SELF}/_matrix/client/versions`]: { body: { versions: ['v1.12'] } },
    [`GET ${SELF}/_matrix/client/v3/login`]: { body: { flows } },
    [`POST ${SELF}/_matrix/client/v3/register`]: register,
  });

  it('uses the typed address without .well-known and sees open registration', async () => {
    const routes = selfHosted([{ type: 'm.login.password' }], { status: 401, body: { flows: [{ stages: ['m.login.dummy'] }], session: 's' } });
    const info = await run(routes, SELF).result;
    expect(info).toMatchObject({ serverUrl: SELF, methods: ['password'], oauthPreferred: false, registration: 'open', createAccountUrl: null });
  });

  it('reports unknown registration when the probe is inconclusive', async () => {
    const routes = selfHosted([{ type: 'm.login.password' }], { status: 404 });
    expect((await run(routes, SELF).result).registration).toBe('unknown');
    const down = selfHosted([{ type: 'm.login.password' }], new TypeError('reset'));
    expect((await run(down, SELF).result).registration).toBe('unknown');
  });

  it('counts a successful register answer as open', async () => {
    const routes = selfHosted([{ type: 'm.login.password' }], { body: {} });
    expect((await run(routes, SELF).result).registration).toBe('open');
  });

  it('ignores legacy single sign-on, which this app does not implement', async () => {
    const routes = selfHosted([{ type: 'm.login.sso' }], { status: 403 });
    expect((await run(routes, SELF).result).methods).toEqual([]);
  });

  it('survives a login answer without flows', async () => {
    expect((await run(selfHosted([], { status: 403 }), SELF).result).methods).toEqual([]);
    const routes = { ...selfHosted([], { status: 403 }), [`GET ${SELF}/_matrix/client/v3/login`]: { body: { flows: 'x' } } };
    expect((await run(routes, SELF).result).methods).toEqual([]);
  });
});

describe('discoverServer failures', () => {
  const HOST = 'https://down.example';

  it('rejects input that is not a server address', async () => {
    await expect(run(matrixOrgRoutes(), 'not a url').result).rejects.toMatchObject({ code: 'invalid_server' });
  });

  it('reports a server that cannot be reached', async () => {
    const routes = { [`GET ${HOST}/.well-known/matrix/client`]: new TypeError('offline') };
    await expect(run(routes, HOST).result).rejects.toMatchObject({ code: 'server_unreachable' });
  });

  it('reports a host that does not speak the protocol', async () => {
    const wrongBody = { [`GET ${HOST}/.well-known/matrix/client`]: { status: 404 }, [`GET ${HOST}/_matrix/client/versions`]: { body: { hello: 1 } } };
    await expect(run(wrongBody, HOST).result).rejects.toMatchObject({ code: 'invalid_server' });
    const notFound = { [`GET ${HOST}/.well-known/matrix/client`]: { status: 404 }, [`GET ${HOST}/_matrix/client/versions`]: { status: 404 } };
    await expect(run(notFound, HOST).result).rejects.toMatchObject({ code: 'invalid_server' });
  });

  it('reports a server that fails while reading the flows', async () => {
    const routes = {
      [`GET ${HOST}/.well-known/matrix/client`]: { status: 404 },
      [`GET ${HOST}/_matrix/client/versions`]: { body: { versions: ['v1.12'] } },
      [`GET ${HOST}/_matrix/client/v3/login`]: { status: 503 },
      [`POST ${HOST}/_matrix/client/v3/register`]: { status: 403 },
    };
    await expect(run(routes, HOST).result).rejects.toMatchObject({ code: 'server_unreachable' });
  });

  it('refuses a .well-known that points at plain http on the open internet', async () => {
    const routes = { [`GET ${HOST}/.well-known/matrix/client`]: { body: { 'm.homeserver': { base_url: 'http://evil.example.com' } } } };
    await expect(run(routes, HOST).result).rejects.toMatchObject({ code: 'invalid_server' });
  });
});
