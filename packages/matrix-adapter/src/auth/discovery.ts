import { OnboardingFailure, type ServerInfo, type SignInKind } from '@offline/messaging-domain';

import { ApiError, failureFrom, type Http } from './http';
import { fetchAuthMetadata } from './oauth';
import { parseServerOrigin } from './server-url';

type Flow = { type?: unknown; oauth_aware_preferred?: unknown };

const CLIENT = '/_matrix/client';

/** `/.well-known/matrix/client`: the base URL may differ from the typed name (matrix.org → matrix-client.matrix.org). */
async function resolveBaseUrl(http: Http, origin: string): Promise<string> {
  const body = await http(`${origin}/.well-known/matrix/client`).catch((error) => {
    if (error instanceof OnboardingFailure) throw error;
    return null;
  });
  const base = (body?.['m.homeserver'] as { base_url?: unknown } | undefined)?.base_url;
  return typeof base === 'string' ? parseServerOrigin(base).origin : origin;
}

/** The server must answer the versions endpoint, or what the user typed is not a server. */
async function assertIsServer(http: Http, baseUrl: string) {
  try {
    const body = await http(`${baseUrl}${CLIENT}/versions`);
    if (!Array.isArray(body.versions)) throw new OnboardingFailure('invalid_server');
  } catch (error) {
    throw error instanceof ApiError ? new OnboardingFailure('invalid_server') : error;
  }
}

async function readFlows(http: Http, baseUrl: string): Promise<Flow[]> {
  try {
    const body = await http(`${baseUrl}${CLIENT}/v3/login`);
    return Array.isArray(body.flows) ? (body.flows as Flow[]) : [];
  } catch (error) {
    throw failureFrom(error);
  }
}

/** An empty `POST /register` is rejected with 403 where registration is closed (matrix.org) and gets 401 stages where open. */
async function probeRegistration(http: Http, baseUrl: string): Promise<ServerInfo['registration']> {
  try {
    await http(`${baseUrl}${CLIENT}/v3/register`, { method: 'POST', json: {} });
    return 'open';
  } catch (error) {
    if (!(error instanceof ApiError)) return 'unknown';
    if (error.status === 401) return 'open';
    return error.status === 403 ? 'disabled' : 'unknown';
  }
}

const isOAuthFlow = (flow: Flow) => flow.type === 'm.login.sso' && flow.oauth_aware_preferred === true;

function methodsOf(flows: Flow[], oauthSupported: boolean): SignInKind[] {
  const kinds: SignInKind[] = [];
  if (oauthSupported && flows.some(isOAuthFlow)) kinds.push('oauth');
  if (flows.some((flow) => flow.type === 'm.login.password')) kinds.push('password');
  if (flows.some((flow) => flow.type === 'm.login.token')) kinds.push('token');
  return kinds;
}

/** Reads what the server allows; `oauthAvailable` is false where the app cannot run the redirect flow. */
export async function discoverServer(http: Http, input: string, oauthAvailable: boolean): Promise<ServerInfo> {
  const typed = parseServerOrigin(input);
  const serverUrl = await resolveBaseUrl(http, typed.origin);
  await assertIsServer(http, serverUrl);
  const [flows, registration, metadata] = await Promise.all([
    readFlows(http, serverUrl),
    probeRegistration(http, serverUrl),
    oauthAvailable ? fetchAuthMetadata(http, serverUrl) : null,
  ]);
  return {
    name: typed.name,
    serverUrl,
    methods: methodsOf(flows, metadata !== null),
    oauthPreferred: flows.some(isOAuthFlow),
    registration,
    createAccountUrl: metadata?.issuer ?? null,
  };
}
