import { codeOf, isTerminal, OnboardingFailure, type OnboardingErrorCode } from '../auth/failure';
import { offers, type ServerInfo, type SignInMethod } from '../auth/server';
import type { AuthSession } from '../auth/session';
import {
  initialPermissions,
  localpartOf,
  normalizePhone,
  PERMISSION_KINDS,
  validateUsername,
  type OnboardingStep,
  type PermissionKind,
  type PermissionMap,
} from '../onboarding';
import type { OnboardingPorts } from '../ports/onboarding-ports';

export type OnboardingState = {
  step: OnboardingStep;
  server: ServerInfo | null;
  provisioningAvailable: boolean;
  phone: string | null;
  userId: string | null;
  error: OnboardingErrorCode | null;
  retryAfterMs: number | null;
  busy: boolean;
  permissions: PermissionMap;
};

const initialState = (): OnboardingState => ({
  step: 'booting',
  server: null,
  provisioningAvailable: false,
  phone: null,
  userId: null,
  error: null,
  retryAfterMs: null,
  busy: false,
  permissions: initialPermissions(),
});

/** Application service: welcome → server → sign in → permissions, on top of the onboarding ports. */
export class OnboardingFlow {
  private state = initialState();
  private session: AuthSession | null = null;
  private booting: Promise<void> | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly ports: OnboardingPorts,
    readonly defaultServer: string,
  ) {}

  // Arrow properties so React can call them detached (useSyncExternalStore).
  snapshot = (): OnboardingState => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  boot() {
    this.booting ??= this.restore();
    return this.booting;
  }

  start() {
    this.patch({ step: 'server', error: null, retryAfterMs: null });
  }

  changeServer() {
    this.patch({ step: 'server', error: null, retryAfterMs: null, server: null });
  }

  async chooseServer(input: string) {
    await this.attempt(async () => {
      const server = await this.ports.auth.discover(input);
      if (server.methods.length === 0) throw new OnboardingFailure('unsupported_flow');
      const provisioningAvailable = this.canProvision(server);
      this.patch({ server, provisioningAvailable, step: 'signin' });
    });
  }

  async signInWithPassword(username: string, password: string) {
    if (!username.trim() || !password) return this.patch({ error: 'invalid_credentials', retryAfterMs: null });
    await this.attempt(() => this.signIn({ kind: 'password', username: username.trim(), password }));
  }

  async signInWithOAuth() {
    await this.attempt(() => this.signIn({ kind: 'oauth' }));
  }

  /** Phone and username steps exist only where `provisioningAvailable` is true. */
  startProvisioning() {
    if (!this.state.provisioningAvailable) return;
    this.patch({ step: 'phone', error: null, retryAfterMs: null });
  }

  async submitPhone(raw: string) {
    const provisioning = this.state.provisioningAvailable ? this.ports.provisioning : null;
    const phone = normalizePhone(raw);
    if (!provisioning || !phone) return this.patch({ error: 'invalid_phone' });
    await this.attempt(async () => {
      const known = await provisioning.lookup(phone);
      this.patch({ phone });
      if (known) return this.provisionAndSignIn(phone, localpartOf(known));
      this.patch({ step: 'username' });
    });
  }

  async submitUsername(raw: string) {
    const username = validateUsername(raw);
    const phone = this.state.phone;
    if (!username || !phone) return this.patch({ error: 'invalid_username' });
    await this.attempt(() => this.provisionAndSignIn(phone, username));
  }

  createAccountUrl(): string | null {
    return this.state.server?.createAccountUrl ?? null;
  }

  async loadPermissions() {
    const statuses = await Promise.all(PERMISSION_KINDS.map((kind) => this.ports.permissions.check(kind)));
    const entries = PERMISSION_KINDS.map((kind, index) => [kind, statuses[index]] as const);
    this.patch({ permissions: { ...this.state.permissions, ...Object.fromEntries(entries) } });
  }

  async requestPermission(kind: PermissionKind) {
    const status = await this.ports.permissions.request(kind);
    this.patch({ permissions: { ...this.state.permissions, [kind]: status } });
  }

  async finish() {
    if (!this.session) return;
    await this.ports.store.save({ session: this.session, onboarded: true });
    this.patch({ step: 'done' });
  }

  /** Clears the stored session, then the state; the account-keyed state tree unmounts with `userId`. */
  async signOut() {
    const session = this.session;
    this.session = null;
    if (session) await this.ports.auth.signOut(session).catch(() => {});
    await this.ports.store.clear().catch(() => {});
    this.state = { ...initialState(), step: 'welcome' };
    this.notify();
  }

  private canProvision(server: ServerInfo) {
    return Boolean(this.ports.provisioning?.appliesTo(server)) && offers(server, 'password');
  }

  private async restore(): Promise<void> {
    const account = await this.ports.store.load().catch(() => null);
    if (!account) return this.patch({ step: 'welcome' });
    const session = await this.renew(account.session);
    if (typeof session === 'string') return this.rejectStored(session);
    if (session !== account.session) await this.ports.store.save({ session, onboarded: account.onboarded });
    this.session = session;
    this.patch({ step: account.onboarded ? 'done' : 'permissions', userId: session.userId });
  }

  // Offline launch must keep the session: only a server verdict ends it.
  private async renew(session: AuthSession): Promise<AuthSession | OnboardingErrorCode> {
    try {
      return await this.ports.auth.restore(session);
    } catch (error) {
      const code = codeOf(error);
      return isTerminal(code) ? code : session;
    }
  }

  private async rejectStored(error: OnboardingErrorCode) {
    await this.ports.store.clear().catch(() => {});
    this.patch({ step: 'welcome', error });
  }

  private async provisionAndSignIn(phone: string, username: string) {
    const provisioning = this.ports.provisioning;
    const server = this.state.server;
    if (!provisioning || !server) throw new OnboardingFailure('unsupported_flow');
    const account = await this.provisionOrAdopt(provisioning, phone, username);
    await this.signIn({ kind: 'password', username: account.userId, password: account.password }).catch((error) => {
      throw new OnboardingFailure(codeOf(error) === 'rate_limited' ? 'rate_limited' : 'login_failed');
    });
  }

  private async provisionOrAdopt(provisioning: NonNullable<OnboardingPorts['provisioning']>, phone: string, username: string) {
    try {
      return await provisioning.provision(phone, username);
    } catch (error) {
      const existing = error instanceof OnboardingFailure && error.code === 'phone_taken' ? error.detail.userId : undefined;
      if (!existing) throw error;
      return provisioning.provision(phone, localpartOf(existing));
    }
  }

  private async signIn(method: SignInMethod) {
    const server = this.state.server;
    if (!server) throw new OnboardingFailure('unsupported_flow');
    if (!offers(server, method.kind)) throw new OnboardingFailure('unsupported_flow');
    const session = await this.ports.auth.signIn(server, method);
    await this.ports.store.save({ session, onboarded: false });
    this.session = session;
    this.patch({ step: 'permissions', userId: session.userId });
  }

  private async attempt(work: () => Promise<void>) {
    this.patch({ error: null, retryAfterMs: null, busy: true });
    try {
      await work();
    } catch (error) {
      const retryAfterMs = error instanceof OnboardingFailure ? (error.detail.retryAfterMs ?? null) : null;
      this.patch({ error: codeOf(error), retryAfterMs });
    } finally {
      this.patch({ busy: false });
    }
  }

  private patch(change: Partial<OnboardingState>) {
    this.state = { ...this.state, ...change };
    this.notify();
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }
}
