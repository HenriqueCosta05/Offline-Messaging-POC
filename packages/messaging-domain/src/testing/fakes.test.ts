import { describe, expect, it } from 'vitest';

import { OnboardingFailure } from '../auth/failure';
import { fakeOnboardingPorts, SERVER, SESSION } from './fakes';

describe('onboarding fakes', () => {
  it('provision registers once and lookup finds it', async () => {
    const { provisioning } = fakeOnboardingPorts();
    const account = await provisioning.provision('+5511999990000', 'marina');
    expect(account).toEqual({ userId: '@marina:fake.local', password: 'pw-+5511999990000' });
    expect(await provisioning.lookup('+5511999990000')).toBe('@marina:fake.local');
    expect(provisioning.appliesTo(SERVER)).toBe(true);
  });

  it('can be told to fail with a code', async () => {
    const ports = fakeOnboardingPorts();
    ports.provisioning.failNext = new OnboardingFailure('username_taken');
    await expect(ports.provisioning.provision('+5511999990000', 'x')).rejects.toMatchObject({ code: 'username_taken' });
    ports.auth.failSignIn = new OnboardingFailure('invalid_credentials');
    await expect(ports.auth.signIn(SERVER, { kind: 'oauth' })).rejects.toMatchObject({ code: 'invalid_credentials' });
    ports.auth.failDiscover = 'server_unreachable';
    await expect(ports.auth.discover('x')).rejects.toMatchObject({ code: 'server_unreachable' });
  });

  it('auth signs in with the typed user id and records sign-outs', async () => {
    const { auth } = fakeOnboardingPorts();
    const session = await auth.signIn(SERVER, { kind: 'password', username: '@ana:fake.local', password: 'x' });
    expect(session.userId).toBe('@ana:fake.local');
    await expect(auth.signOut(session)).resolves.toBeUndefined();
    auth.failSignOut = true;
    await expect(auth.signOut(session)).rejects.toThrow();
    expect(auth.signedOut).toHaveLength(2);
  });

  it('store keeps what it saved and counts loads', async () => {
    const { store } = fakeOnboardingPorts();
    await store.save({ session: SESSION, onboarded: true });
    expect(await store.load()).toEqual({ session: SESSION, onboarded: true });
    await store.clear();
    expect(await store.load()).toBeNull();
    expect(store.loads).toBe(2);
  });
});
