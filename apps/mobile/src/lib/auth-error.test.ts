import { describe, expect, it } from 'vitest';

import { authErrorCopy } from '@/lib/auth-error';

describe('authErrorCopy', () => {
  it.each(['invalid_credentials', 'server_unreachable', 'unsupported_flow', 'account_deactivated', 'session_expired'] as const)(
    'uses the catalog key %s as is',
    (code) => {
      expect(authErrorCopy(code, null)).toEqual({ key: code });
    },
  );

  it('shows the wait of a rate limit in whole seconds, rounded up', () => {
    expect(authErrorCopy('rate_limited', 1200)).toEqual({ key: 'rate_limited', params: { seconds: 2 } });
    expect(authErrorCopy('rate_limited', 30_000)).toEqual({ key: 'rate_limited', params: { seconds: 30 } });
  });

  it('falls back to a generic wait message when the server gave none', () => {
    expect(authErrorCopy('rate_limited', null)).toEqual({ key: 'rate_limited_unknown' });
  });
});
