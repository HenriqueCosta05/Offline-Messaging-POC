import { beforeEach, describe, expect, it } from 'vitest';

import { OnboardingFlow } from './onboarding-flow';
import { OnboardingFailure } from '../auth/failure';
import { Secret } from '../auth/secret';
import type { AuthSession } from '../auth/session';
import { fakeOnboardingPorts, SERVER, SESSION } from '../testing/fakes';

const PHONE = '+5511999990000';
let ports: ReturnType<typeof fakeOnboardingPorts>;
let flow: OnboardingFlow;

const at = (step: string) => expect(flow.snapshot().step).toBe(step);
const reachSignIn = async () => {
  await flow.boot();
  flow.start();
  await flow.chooseServer('fake.local');
};

beforeEach(() => {
  ports = fakeOnboardingPorts();
  flow = new OnboardingFlow(ports, 'fake.local');
});

describe('boot', () => {
  it('starts at welcome without a stored account', async () => {
    await flow.boot();
    at('welcome');
  });

  it('restores a finished account straight to done', async () => {
    ports.store.account = { session: SESSION, onboarded: true };
    await flow.boot();
    expect(flow.snapshot()).toMatchObject({ step: 'done', userId: SESSION.userId });
    expect(ports.auth.restored).toEqual([SESSION]);
  });

  it('resumes at permissions when onboarding was not finished', async () => {
    ports.store.account = { session: SESSION, onboarded: false };
    await flow.boot();
    at('permissions');
  });

  it('saves the renewed session the adapter returns', async () => {
    const renewed: AuthSession = { ...SESSION, accessToken: Secret.of('token-2') };
    ports.store.account = { session: SESSION, onboarded: true };
    ports.auth.renewed = renewed;
    await flow.boot();
    expect(ports.store.account?.session).toBe(renewed);
  });

  it('signs out and says why when the server no longer knows the token', async () => {
    ports.store.account = { session: SESSION, onboarded: true };
    ports.auth.failRestore = 'session_expired';
    await flow.boot();
    expect(flow.snapshot()).toMatchObject({ step: 'welcome', error: 'session_expired', userId: null });
    expect(ports.store.account).toBeNull();
  });

  it('signs out a deactivated account', async () => {
    ports.store.account = { session: SESSION, onboarded: true };
    ports.auth.failRestore = 'account_deactivated';
    await flow.boot();
    expect(flow.snapshot().error).toBe('account_deactivated');
  });

  it('keeps the session when the server cannot be reached (offline launch)', async () => {
    ports.store.account = { session: SESSION, onboarded: true };
    ports.auth.failRestore = 'server_unreachable';
    await flow.boot();
    expect(flow.snapshot()).toMatchObject({ step: 'done', userId: SESSION.userId, error: null });
    expect(ports.store.account).not.toBeNull();
  });

  it('treats an unreadable store as no account', async () => {
    ports.store.failLoad = true;
    await flow.boot();
    at('welcome');
  });

  it('runs once even when called twice', async () => {
    await Promise.all([flow.boot(), flow.boot()]);
    expect(ports.store.loads).toBe(1);
  });
});

describe('choose server', () => {
  beforeEach(async () => {
    await flow.boot();
    flow.start();
  });

  it('moves from welcome to the server step', () => {
    at('server');
    expect(flow.defaultServer).toBe('fake.local');
  });

  it('discovers the server and goes to sign in', async () => {
    await flow.chooseServer(' hs.example ');
    expect(flow.snapshot()).toMatchObject({ step: 'signin', server: SERVER, error: null });
    expect(ports.auth.discovered).toEqual([' hs.example ']);
  });

  it.each(['invalid_server', 'server_unreachable'] as const)('stays on the step when discovery fails with %s', async (code) => {
    ports.auth.failDiscover = code;
    await flow.chooseServer('nope');
    expect(flow.snapshot()).toMatchObject({ step: 'server', error: code });
  });

  it('reports a server that offers nothing we support', async () => {
    ports.auth.server = { ...SERVER, methods: [] };
    await flow.chooseServer('legacy.example');
    expect(flow.snapshot()).toMatchObject({ step: 'server', error: 'unsupported_flow' });
  });

  it('goes back to the server step from sign in', async () => {
    await flow.chooseServer('x');
    flow.changeServer();
    expect(flow.snapshot()).toMatchObject({ step: 'server', server: null });
  });

  it('is busy only while discovering', async () => {
    const seen: boolean[] = [];
    flow.subscribe(() => seen.push(flow.snapshot().busy));
    await flow.chooseServer('x');
    expect(seen[0]).toBe(true);
    expect(flow.snapshot().busy).toBe(false);
  });
});

describe('sign in', () => {
  beforeEach(reachSignIn);

  it('signs in with a password and stores the session', async () => {
    await flow.signInWithPassword(' ana ', 'hunter2');
    expect(flow.snapshot()).toMatchObject({ step: 'permissions', userId: SESSION.userId });
    expect(ports.auth.signedIn).toEqual([{ kind: 'password', username: 'ana', password: 'hunter2' }]);
    expect(ports.store.saves).toEqual([{ session: SESSION, onboarded: false }]);
  });

  it('never keeps the password or token in the flow state', async () => {
    await flow.signInWithPassword('ana', 'hunter2');
    const text = JSON.stringify(flow.snapshot()) + JSON.stringify(ports.store.saves);
    expect(text).not.toContain('hunter2');
    expect(text).not.toContain('token-1');
  });

  it('asks for both fields without calling the server', async () => {
    await flow.signInWithPassword('', 'x');
    await flow.signInWithPassword('ana', '');
    expect(flow.snapshot()).toMatchObject({ step: 'signin', error: 'invalid_credentials' });
    expect(ports.auth.signedIn).toEqual([]);
  });

  it('signs in with the redirect flow', async () => {
    await flow.signInWithOAuth();
    expect(ports.auth.signedIn).toEqual([{ kind: 'oauth' }]);
    at('permissions');
  });

  it('refuses a method the server did not offer', async () => {
    ports.auth.server = { ...SERVER, methods: ['oauth'] };
    await flow.chooseServer('x');
    await flow.signInWithPassword('ana', 'pw');
    expect(flow.snapshot().error).toBe('unsupported_flow');
    expect(ports.auth.signedIn).toEqual([]);
  });

  it.each(['invalid_credentials', 'account_deactivated', 'server_unreachable', 'oauth_cancelled'] as const)('shows %s and stays', async (code) => {
    ports.auth.failSignIn = new OnboardingFailure(code);
    await flow.signInWithPassword('ana', 'pw');
    expect(flow.snapshot()).toMatchObject({ step: 'signin', error: code, retryAfterMs: null });
  });

  it('shows how long to wait when rate limited', async () => {
    ports.auth.failSignIn = new OnboardingFailure('rate_limited', { retryAfterMs: 12_000 });
    await flow.signInWithPassword('ana', 'pw');
    expect(flow.snapshot()).toMatchObject({ error: 'rate_limited', retryAfterMs: 12_000 });
  });

  it('clears the error and the wait on the next attempt', async () => {
    ports.auth.failSignIn = new OnboardingFailure('rate_limited', { retryAfterMs: 1 });
    await flow.signInWithPassword('ana', 'pw');
    ports.auth.failSignIn = null;
    await flow.signInWithPassword('ana', 'pw');
    expect(flow.snapshot()).toMatchObject({ error: null, retryAfterMs: null });
  });

  it('exposes the create-account URL of the chosen server', () => {
    expect(flow.createAccountUrl()).toBe('https://account.fake.local/');
  });
});

describe('create account', () => {
  it('has no URL before a server is chosen', async () => {
    await flow.boot();
    expect(flow.createAccountUrl()).toBeNull();
  });
});

describe('phone provisioning (self-hosted only)', () => {
  beforeEach(reachSignIn);

  it('is offered when the strategy applies and the server takes passwords', () => {
    expect(flow.snapshot().provisioningAvailable).toBe(true);
    flow.startProvisioning();
    at('phone');
  });

  it('is not offered when the strategy does not apply to the server', async () => {
    ports.provisioning.applies = false;
    await flow.chooseServer('hs.example');
    expect(flow.snapshot().provisioningAvailable).toBe(false);
    flow.startProvisioning();
    at('signin');
    await flow.submitPhone(PHONE);
    expect(ports.provisioning.calls).toEqual([]);
  });

  it('is not offered when the server has no password flow', async () => {
    ports.auth.server = { ...SERVER, methods: ['oauth'] };
    await flow.chooseServer('x');
    expect(flow.snapshot().provisioningAvailable).toBe(false);
  });

  it('is not offered without a configured bridge', async () => {
    const bare = new OnboardingFlow({ ...ports, provisioning: null }, 'fake.local');
    await bare.boot();
    await bare.chooseServer('x');
    expect(bare.snapshot().provisioningAvailable).toBe(false);
    await bare.submitPhone(PHONE);
    expect(bare.snapshot().error).toBe('invalid_phone');
  });

  it('rejects an invalid phone without calling the bridge', async () => {
    flow.startProvisioning();
    await flow.submitPhone('11 99999');
    expect(flow.snapshot()).toMatchObject({ step: 'phone', error: 'invalid_phone' });
    expect(ports.provisioning.calls).toEqual([]);
  });

  it('asks for a username when the phone is new', async () => {
    flow.startProvisioning();
    await flow.submitPhone('+55 11 99999-0000');
    expect(flow.snapshot()).toMatchObject({ step: 'username', phone: PHONE });
  });

  it('signs a known phone straight in with its account', async () => {
    ports.provisioning.accounts.set(PHONE, '@marina:fake.local');
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    expect(flow.snapshot()).toMatchObject({ step: 'permissions', userId: '@marina:fake.local' });
    expect(ports.provisioning.calls).toEqual([`lookup ${PHONE}`, `provision ${PHONE} marina`]);
    expect(ports.auth.signedIn[0]).toMatchObject({ kind: 'password', username: '@marina:fake.local' });
  });

  it('creates the account, signs in and never stores the password', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    await flow.submitUsername(' Marina ');
    expect(flow.snapshot()).toMatchObject({ step: 'permissions', userId: '@marina:fake.local' });
    expect(JSON.stringify(ports.store.saves)).not.toContain('pw-');
  });

  it('keeps the user on the step when the name is taken or the bridge is down', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    ports.provisioning.failNext = new OnboardingFailure('username_taken');
    await flow.submitUsername('marina');
    expect(flow.snapshot()).toMatchObject({ step: 'username', error: 'username_taken' });
    await flow.submitUsername('a');
    expect(flow.snapshot().error).toBe('invalid_username');
  });

  it('adopts the existing account when the phone is already taken', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    ports.provisioning.failNext = new OnboardingFailure('phone_taken', { userId: '@antiga:fake.local' });
    await flow.submitUsername('marina');
    expect(flow.snapshot()).toMatchObject({ step: 'permissions', userId: '@antiga:fake.local' });
  });

  it('rethrows a taken phone that names no account', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    ports.provisioning.failNext = new OnboardingFailure('phone_taken');
    await flow.submitUsername('marina');
    expect(flow.snapshot().error).toBe('phone_taken');
  });

  it('reports a failed login after provisioning', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    ports.auth.failSignIn = new OnboardingFailure('invalid_credentials');
    await flow.submitUsername('marina');
    expect(flow.snapshot()).toMatchObject({ step: 'username', error: 'login_failed' });
  });

  it('keeps the rate-limit verdict after provisioning', async () => {
    flow.startProvisioning();
    await flow.submitPhone(PHONE);
    ports.auth.failSignIn = new OnboardingFailure('rate_limited');
    await flow.submitUsername('marina');
    expect(flow.snapshot().error).toBe('rate_limited');
  });

  it('needs a phone before a username', async () => {
    await flow.submitUsername('marina');
    expect(flow.snapshot().error).toBe('invalid_username');
  });
});

describe('permissions step', () => {
  beforeEach(async () => {
    await reachSignIn();
    await flow.signInWithPassword('ana', 'pw');
  });

  it('loads and requests each permission', async () => {
    ports.permissions.answers = { contacts: 'blocked' };
    await flow.loadPermissions();
    expect(flow.snapshot().permissions.contacts).toBe('blocked');
    await flow.requestPermission('microphone');
    expect(flow.snapshot().permissions.microphone).toBe('granted');
  });

  it('finishes even with denied permissions and remembers it', async () => {
    ports.permissions.answers = { nearby: 'denied' };
    await flow.requestPermission('nearby');
    await flow.finish();
    at('done');
    expect(ports.store.account?.onboarded).toBe(true);
  });
});

describe('sign out', () => {
  beforeEach(async () => {
    await reachSignIn();
    await flow.signInWithPassword('ana', 'pw');
    await flow.finish();
  });

  it('clears the session, the stored account and the user, and returns to welcome', async () => {
    await flow.signOut();
    expect(flow.snapshot()).toMatchObject({ step: 'welcome', userId: null, server: null, error: null });
    expect(ports.store.account).toBeNull();
    expect(ports.auth.signedOut).toEqual([SESSION]);
  });

  it('clears local state even when the server cannot be told', async () => {
    ports.auth.failSignOut = true;
    await flow.signOut();
    expect(flow.snapshot().userId).toBeNull();
    expect(ports.store.account).toBeNull();
  });

  it('cannot finish a signed-out flow', async () => {
    await flow.signOut();
    await flow.finish();
    at('welcome');
  });

  it('signs out without a session', async () => {
    const fresh = new OnboardingFlow(fakeOnboardingPorts(), 'x');
    await fresh.signOut();
    expect(fresh.snapshot().step).toBe('welcome');
  });
});

describe('subscribe', () => {
  it('notifies on change and stops after unsubscribe', async () => {
    let calls = 0;
    const unsubscribe = flow.subscribe(() => calls++);
    await flow.boot();
    unsubscribe();
    flow.start();
    expect(calls).toBe(1);
  });

  it('finish without a session does nothing', async () => {
    await flow.finish();
    at('booting');
  });
});
