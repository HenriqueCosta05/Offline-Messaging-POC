import { describe, expect, it } from 'vitest';

import { parseAccount, serializeAccount } from './account-codec';
import { SESSION } from '../testing/fakes';

describe('account codec', () => {
  it('round-trips the session and the onboarded flag', () => {
    const back = parseAccount(serializeAccount({ session: SESSION, onboarded: true }));
    expect(back?.onboarded).toBe(true);
    expect(back?.session.accessToken.reveal()).toBe('token-1');
    expect(back?.session.userId).toBe(SESSION.userId);
  });

  it('reads a missing flag as not onboarded', () => {
    const raw = JSON.stringify({ session: JSON.parse(serializeAccount({ session: SESSION, onboarded: true })).session });
    expect(parseAccount(raw)?.onboarded).toBe(false);
  });

  it('rejects broken data', () => {
    expect(parseAccount('{broken')).toBeNull();
    expect(parseAccount('{"session":1}')).toBeNull();
    expect(parseAccount('{"session":"{}"}')).toBeNull();
  });
});
