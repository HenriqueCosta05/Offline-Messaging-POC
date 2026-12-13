import { OnboardingFailure, type OnboardingErrorCode } from '../auth/failure';
import { Secret } from '../auth/secret';
import type { ServerInfo, SignInMethod } from '../auth/server';
import type { AuthSession } from '../auth/session';
import type { PermissionKind, PermissionStatus } from '../onboarding';
import type { AuthPort } from '../ports/auth-port';
import type { CredentialStore, StoredAccount } from '../ports/credential-store';
import type { OnboardingPorts } from '../ports/onboarding-ports';
import type { PermissionsPort } from '../ports/permissions-port';
import type { ProvisionedAccount, ProvisioningStrategy } from '../ports/provisioning-port';

export const SERVER: ServerInfo = {
  name: 'fake.local',
  serverUrl: 'https://fake.local',
  methods: ['password', 'oauth'],
  oauthPreferred: true,
  registration: 'disabled',
  createAccountUrl: 'https://account.fake.local/',
};

export const SESSION: AuthSession = {
  userId: '@marina:fake.local',
  deviceId: 'DEVICE1',
  serverUrl: SERVER.serverUrl,
  accessToken: Secret.of('token-1'),
  expiresAt: null,
  renewal: null,
};

export class FakeProvisioning implements ProvisioningStrategy {
  accounts = new Map<string, string>();
  applies = true;
  failNext: OnboardingFailure | Error | null = null;
  calls: string[] = [];

  appliesTo(_server: ServerInfo) {
    return this.applies;
  }

  async lookup(phone: string) {
    this.calls.push(`lookup ${phone}`);
    this.throwIfArmed();
    return this.accounts.get(phone) ?? null;
  }

  async provision(phone: string, username: string): Promise<ProvisionedAccount> {
    this.calls.push(`provision ${phone} ${username}`);
    this.throwIfArmed();
    const userId = `@${username}:fake.local`;
    this.accounts.set(phone, userId);
    return { userId, password: `pw-${phone}` };
  }

  private throwIfArmed() {
    const failure = this.failNext;
    this.failNext = null;
    if (failure) throw failure;
  }
}

export class FakeAuth implements AuthPort {
  server: ServerInfo = SERVER;
  failDiscover: OnboardingErrorCode | null = null;
  failSignIn: OnboardingFailure | null = null;
  failRestore: OnboardingErrorCode | null = null;
  failSignOut = false;
  renewed: AuthSession | null = null;
  discovered: string[] = [];
  signedIn: SignInMethod[] = [];
  restored: AuthSession[] = [];
  signedOut: AuthSession[] = [];

  async discover(input: string) {
    this.discovered.push(input);
    if (this.failDiscover) throw new OnboardingFailure(this.failDiscover);
    return this.server;
  }

  async signIn(_server: ServerInfo, method: SignInMethod) {
    if (this.failSignIn) throw this.failSignIn;
    this.signedIn.push(method);
    const userId = method.kind === 'password' && method.username.startsWith('@') ? method.username : SESSION.userId;
    return { ...SESSION, userId };
  }

  async restore(session: AuthSession) {
    if (this.failRestore) throw new OnboardingFailure(this.failRestore);
    this.restored.push(session);
    return this.renewed ?? session;
  }

  async signOut(session: AuthSession) {
    this.signedOut.push(session);
    if (this.failSignOut) throw new Error('offline');
  }
}

export class FakePermissions implements PermissionsPort {
  answers: Partial<Record<PermissionKind, PermissionStatus>> = {};
  requested: PermissionKind[] = [];

  async check(kind: PermissionKind) {
    return this.answers[kind] ?? 'undetermined';
  }

  async request(kind: PermissionKind) {
    this.requested.push(kind);
    return this.answers[kind] ?? 'granted';
  }
}

export class FakeCredentialStore implements CredentialStore {
  account: StoredAccount | null = null;
  failLoad = false;
  loads = 0;
  saves: StoredAccount[] = [];

  async load() {
    this.loads++;
    if (this.failLoad) throw new Error('keychain locked');
    return this.account;
  }

  async save(account: StoredAccount) {
    this.saves.push(account);
    this.account = account;
  }

  async clear() {
    this.account = null;
  }
}

export function fakeOnboardingPorts() {
  return {
    auth: new FakeAuth(),
    permissions: new FakePermissions(),
    store: new FakeCredentialStore(),
    provisioning: new FakeProvisioning(),
  } satisfies OnboardingPorts;
}
