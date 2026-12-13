import { OnboardingFailure, type AuthPort, type AuthSession, type ServerInfo, type SignInMethod } from '@offline/messaging-domain';

import { discoverServer } from './discovery';
import { createHttp, failureFrom, type Http } from './http';
import { refreshOAuth, revokeOAuth, signInWithOAuth, type OAuthSetup } from './oauth';
import { login, logout, passwordCredentials, refreshLegacy, tokenCredentials, whoami } from './session-api';

export type MatrixAuthOptions = {
  fetch?: typeof fetch;
  /** Null where the app cannot open a browser session or has no secure random source. */
  oauth?: OAuthSetup | null;
  now?: () => number;
};

const isOAuthSession = (session: AuthSession) => session.renewal?.clientId != null;

/** AuthPort over the Client-Server API with plain `fetch`: no SDK is needed to sign in. */
export class MatrixAuth implements AuthPort {
  private readonly http: Http;
  private readonly oauth: MatrixAuthOptions['oauth'];
  private readonly now: () => number;

  constructor(options: MatrixAuthOptions = {}) {
    this.http = createHttp(options.fetch);
    this.oauth = options.oauth ?? null;
    this.now = options.now ?? Date.now;
  }

  discover(input: string) {
    return discoverServer(this.http, input, this.oauth !== null);
  }

  async signIn(server: ServerInfo, method: SignInMethod): Promise<AuthSession> {
    const { serverUrl } = server;
    if (method.kind === 'oauth') return this.signInWithRedirect(serverUrl);
    const credentials = method.kind === 'password' ? passwordCredentials(method.username, method.password) : tokenCredentials(method.token);
    return login(this.http, serverUrl, credentials, this.now());
  }

  /** Renews an expired token first, then proves the server still knows the session. */
  async restore(session: AuthSession): Promise<AuthSession> {
    const current = this.mustRenew(session) ? await this.renew(session) : session;
    try {
      await whoami(this.http, current.serverUrl, current.accessToken.reveal());
      return current;
    } catch (error) {
      const failure = failureFrom(error);
      if (failure instanceof OnboardingFailure && failure.code === 'session_expired' && current === session) return this.renew(session);
      throw failure;
    }
  }

  async signOut(session: AuthSession): Promise<void> {
    if (isOAuthSession(session)) return revokeOAuth(this.http, session);
    await logout(this.http, session);
  }

  private signInWithRedirect(serverUrl: string) {
    if (!this.oauth) throw new OnboardingFailure('unsupported_flow');
    return signInWithOAuth(this.http, this.oauth, serverUrl, this.now());
  }

  private mustRenew({ expiresAt }: AuthSession) {
    return expiresAt !== null && this.now() >= expiresAt;
  }

  private renew(session: AuthSession): Promise<AuthSession> {
    return isOAuthSession(session) ? refreshOAuth(this.http, session, this.now()) : refreshLegacy(this.http, session, this.now());
  }
}
