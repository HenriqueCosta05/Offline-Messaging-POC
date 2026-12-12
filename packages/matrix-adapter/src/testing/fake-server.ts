type Json = Record<string, unknown>;
type Seen = { method: string; path: string; body: string; headers: Record<string, string> };
export type Reply = { status?: number; body?: unknown; headers?: Record<string, string> } | Error;
type Handler = Reply | ((seen: Seen) => Reply);

/** A `fetch` that answers from a route table (matrix.org-like); unknown routes fail the test loudly. */
export function fakeServer(routes: Record<string, Handler>) {
  const calls: Seen[] = [];
  const fetchFn = (async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    const seen = { method, path: url.origin + url.pathname, body: String(init.body ?? ''), headers: (init.headers ?? {}) as Record<string, string> };
    calls.push(seen);
    const handler = routes[`${method} ${seen.path}`];
    if (!handler) throw new Error(`fakeServer: no route for ${method} ${seen.path}`);
    const reply = typeof handler === 'function' ? handler(seen) : handler;
    if (reply instanceof Error) throw reply;
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200, headers: { 'Content-Type': 'application/json', ...reply.headers } });
  }) as typeof fetch;
  return { fetch: fetchFn, calls, bodyOf: (index: number) => JSON.parse(calls[index].body || '{}') as Json };
}

export const MATRIX_ORG = {
  origin: 'https://matrix.org',
  base: 'https://matrix-client.matrix.org',
  issuer: 'https://account.matrix.org/',
};

/** The public matrix.org as verified on 2026-12-12: password + SSO(oauth preferred) + token, registration closed. */
export function matrixOrgRoutes(): Record<string, Handler> {
  const { origin, base, issuer } = MATRIX_ORG;
  return {
    [`GET ${origin}/.well-known/matrix/client`]: { body: { 'm.homeserver': { base_url: `${base}/` } } },
    [`GET ${base}/_matrix/client/versions`]: { body: { versions: ['v1.1', 'v1.12'] } },
    [`GET ${base}/_matrix/client/v3/login`]: {
      body: { flows: [{ type: 'm.login.password' }, { type: 'm.login.sso', oauth_aware_preferred: true }, { type: 'm.login.token' }] },
    },
    [`POST ${base}/_matrix/client/v3/register`]: { status: 403, body: { errcode: 'M_FORBIDDEN', error: 'Only m.login.application_service registrations are allowed.' } },
    [`GET ${base}/_matrix/client/v1/auth_metadata`]: {
      body: {
        issuer,
        authorization_endpoint: `${issuer}authorize`,
        token_endpoint: `${issuer}oauth2/token`,
        registration_endpoint: `${issuer}oauth2/registration`,
        revocation_endpoint: `${issuer}oauth2/revoke`,
        code_challenge_methods_supported: ['S256'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
      },
    },
  };
}
