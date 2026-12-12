import type { ServerInfo } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { signInOptions } from '@/lib/sign-in-options';

const server = (patch: Partial<ServerInfo>): ServerInfo => ({
  name: 'matrix.org',
  serverUrl: 'https://matrix-client.matrix.org',
  methods: ['oauth', 'password'],
  oauthPreferred: true,
  registration: 'disabled',
  createAccountUrl: 'https://account.matrix.org/',
  ...patch,
});

describe('signInOptions', () => {
  it('offers the redirect flow first and marks the password form as the fallback', () => {
    expect(signInOptions(server({}), false)).toEqual({ oauth: true, password: true, passwordIsFallback: true, createAccount: true, phone: false });
  });

  it('offers only the password form when the server has no redirect flow', () => {
    const options = signInOptions(server({ methods: ['password'], createAccountUrl: null }), false);
    expect(options).toMatchObject({ oauth: false, password: true, passwordIsFallback: false, createAccount: false });
  });

  it('offers only the redirect flow when passwords are off', () => {
    expect(signInOptions(server({ methods: ['oauth'] }), false)).toMatchObject({ oauth: true, password: false, passwordIsFallback: false });
  });

  it('offers the phone path only where provisioning is available', () => {
    expect(signInOptions(server({ methods: ['password'] }), true).phone).toBe(true);
  });
});
