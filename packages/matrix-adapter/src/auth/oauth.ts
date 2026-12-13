import { OnboardingFailure, Secret, type AuthSession } from '@offline/messaging-domain';

import { failureFrom, type Http } from './http';
import { createPkce, newDeviceId, type PkceCrypto } from './pkce';
import { whoami } from './session-api';

export type OAuthRuntime = PkceCrypto & {
  redirectUri: string;
  applicationType: 'native' | 'web';
  /** Opens the system browser at `url` and resolves with the redirect URL, or null when the user closed it. */
  authorize(url: string, redirectUri: string): Promise<string | null>;
};
export type OAuthConfig = { clientName: string; clientUri: string };

type Metadata = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
  revocation_endpoint?: string;
};
type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number };

const METADATA_PATH = '/_matrix/client/v1/auth_metadata';
const API_SCOPE = 'urn:matrix:client:api:*';
const DEVICE_SCOPE = 'urn:matrix:client:device:';
const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** Returns the server's OAuth metadata when it supports the code flow with S256, else null. */
export async function fetchAuthMetadata(http: Http, serverUrl: string): Promise<Metadata | null> {
  const body = await http(serverUrl + METADATA_PATH).catch(() => null);
  if (!body) return null;
  const methods = body.code_challenge_methods_supported;
  const grants = body.grant_types_supported;
  const capable = Array.isArray(methods) && methods.includes('S256') && Array.isArray(grants) && grants.includes('authorization_code');
  const found = { ...body } as Partial<Metadata>;
  const complete = Boolean(found.issuer && found.authorization_endpoint && found.token_endpoint && found.registration_endpoint);
  return capable && complete ? (found as Metadata) : null;
}

async function registerClient(http: Http, metadata: Metadata, runtime: OAuthRuntime, config: OAuthConfig) {
  const body = await http(metadata.registration_endpoint, {
    method: 'POST',
    json: {
      client_name: config.clientName,
      client_uri: config.clientUri,
      redirect_uris: [runtime.redirectUri],
      application_type: runtime.applicationType,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    },
  });
  return text(body.client_id);
}

function authorizationUrl(metadata: Metadata, query: Record<string, string>) {
  const url = new URL(metadata.authorization_endpoint);
  Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
}

/** Reads `code` from the redirect; a wrong `state` or an `error` ends the attempt. */
function codeFrom(redirect: string, state: string): string {
  const url = new URL(redirect);
  const params = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : url.search);
  const error = params.get('error');
  if (error) throw new OnboardingFailure(error === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed');
  const code = params.get('code');
  if (!code || params.get('state') !== state) throw new OnboardingFailure('oauth_failed');
  return code;
}

const expiryOf = (token: TokenResponse, now: number) => (token.expires_in ? now + token.expires_in * 1000 : null);

async function exchange(http: Http, metadata: Metadata, form: Record<string, string>): Promise<TokenResponse> {
  try {
    return (await http(metadata.token_endpoint, { method: 'POST', form })) as TokenResponse;
  } catch (error) {
    throw failureFrom(error);
  }
}

export type OAuthSetup = { runtime: OAuthRuntime; config: OAuthConfig };
type Grant = { code: string; verifier: string; clientId: string; deviceId: string };

/** Sends the user to the server's page and returns the authorization code from the redirect. */
async function requestGrant(http: Http, metadata: Metadata, { runtime, config }: OAuthSetup): Promise<Grant> {
  const clientId = await registerClient(http, metadata, runtime, config).catch((error) => {
    throw failureFrom(error);
  });
  const deviceId = newDeviceId(runtime);
  const pkce = await createPkce(runtime);
  const url = authorizationUrl(metadata, {
    response_type: 'code',
    response_mode: 'query',
    client_id: clientId,
    redirect_uri: runtime.redirectUri,
    scope: `${API_SCOPE} ${DEVICE_SCOPE}${deviceId}`,
    state: pkce.state,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
  });
  const redirect = await runtime.authorize(url, runtime.redirectUri);
  if (!redirect) throw new OnboardingFailure('oauth_cancelled');
  return { code: codeFrom(redirect, pkce.state), verifier: pkce.verifier, clientId, deviceId };
}

/** Authorization-code flow with PKCE (spec: OAuth 2.0 API). The browser sees the password, we never do. */
export async function signInWithOAuth(http: Http, setup: OAuthSetup, serverUrl: string, now: number): Promise<AuthSession> {
  const metadata = await fetchAuthMetadata(http, serverUrl);
  if (!metadata) throw new OnboardingFailure('unsupported_flow');
  const grant = await requestGrant(http, metadata, setup);
  const token = await exchange(http, metadata, {
    grant_type: 'authorization_code',
    code: grant.code,
    redirect_uri: setup.runtime.redirectUri,
    client_id: grant.clientId,
    code_verifier: grant.verifier,
  });
  return sessionFrom(http, serverUrl, token, { metadata, clientId: grant.clientId, deviceId: grant.deviceId, now });
}

type Context = { metadata: Metadata; clientId: string; deviceId: string; now: number };

async function sessionFrom(http: Http, serverUrl: string, token: TokenResponse, context: Context): Promise<AuthSession> {
  if (!token.access_token) throw new OnboardingFailure('oauth_failed');
  const identity = await whoami(http, serverUrl, token.access_token).catch((error) => {
    throw failureFrom(error);
  });
  const renewal = token.refresh_token
    ? { token: Secret.of(token.refresh_token), endpoint: context.metadata.token_endpoint, clientId: context.clientId }
    : null;
  return {
    userId: identity.userId,
    deviceId: context.deviceId,
    serverUrl,
    accessToken: Secret.of(token.access_token),
    expiresAt: expiryOf(token, context.now),
    renewal,
  };
}

/** Refresh-token grant; the server rotates the refresh token, so keep the new one. */
export async function refreshOAuth(http: Http, session: AuthSession, now: number): Promise<AuthSession> {
  const { renewal } = session;
  if (!renewal?.clientId) throw new OnboardingFailure('session_expired');
  const body = (await http(renewal.endpoint, {
    method: 'POST',
    form: { grant_type: 'refresh_token', refresh_token: renewal.token.reveal(), client_id: renewal.clientId },
  }).catch((error) => {
    throw failureFrom(error);
  })) as TokenResponse;
  if (!body.access_token) throw new OnboardingFailure('session_expired');
  const next = body.refresh_token ? Secret.of(body.refresh_token) : renewal.token;
  return { ...session, accessToken: Secret.of(body.access_token), expiresAt: expiryOf(body, now), renewal: { ...renewal, token: next } };
}

/** RFC 7009 revocation of the refresh token; the access token dies with it. */
export async function revokeOAuth(http: Http, session: AuthSession): Promise<void> {
  const { renewal } = session;
  const metadata = await fetchAuthMetadata(http, session.serverUrl);
  if (!renewal?.clientId || !metadata?.revocation_endpoint) return;
  await http(metadata.revocation_endpoint, {
    method: 'POST',
    form: { token: renewal.token.reveal(), token_type_hint: 'refresh_token', client_id: renewal.clientId },
  });
}
