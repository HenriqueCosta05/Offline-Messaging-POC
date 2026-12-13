import oauthClient from '@/adapters/oauth/oauth-client.json';

/** Placeholder until a real domain exists; override with EXPO_PUBLIC_OAUTH_CLIENT_URI. See docs/matrix.md. */
export const DEFAULT_CLIENT_URI: string = oauthClient.clientUri;
const OAUTH_REDIRECT_PATH = 'oauth2-callback';

const VALID_SCHEME = /^[a-z][a-z0-9+.-]*$/;

/** Matrix v1.19 "Native clients": the private-use scheme is the client URI host in reverse-DNS notation. */
export function reverseDnsScheme(clientUri: string): string {
  const scheme = new URL(clientUri).hostname.split('.').reverse().join('.');
  if (!VALID_SCHEME.test(scheme)) throw new Error(`Client URI host cannot form a URI scheme: ${clientUri}`);
  return scheme;
}

/** `<scheme>:/oauth2-callback`: a single slash, because the spec forbids an authority component. */
export const privateUseRedirectUri = (clientUri: string): string => `${reverseDnsScheme(clientUri)}:/${OAUTH_REDIRECT_PATH}`;
