import { describe, expect, it } from 'vitest';

import { codeOf, isTerminal, OnboardingFailure } from './failure';

describe('failures', () => {
  it('carries the code and its detail', () => {
    const failure = new OnboardingFailure('rate_limited', { retryAfterMs: 5000 });
    expect([failure.code, failure.detail.retryAfterMs, failure instanceof Error]).toEqual(['rate_limited', 5000, true]);
  });

  it('maps anything else to unknown', () => {
    expect(codeOf(new Error('x'))).toBe('unknown');
    expect(codeOf(new OnboardingFailure('invalid_server'))).toBe('invalid_server');
  });

  it('only a server verdict is terminal', () => {
    expect(isTerminal('session_expired')).toBe(true);
    expect(isTerminal('account_deactivated')).toBe(true);
    expect(isTerminal('server_unreachable')).toBe(false);
  });
});
