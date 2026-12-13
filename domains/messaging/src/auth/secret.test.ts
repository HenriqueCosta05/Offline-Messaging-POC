import { describe, expect, it } from 'vitest';

import { Secret } from './secret';

describe('Secret', () => {
  it('reveals its value only on request', () => {
    expect(Secret.of('abc').reveal()).toBe('abc');
  });

  it('hides the value from strings, JSON and inspection', () => {
    const secret = Secret.of('syt_super_secret');
    const leaks = [String(secret), JSON.stringify({ secret }), `${secret}`, JSON.stringify(Object.entries(secret))];
    expect(leaks.join(' ')).not.toContain('syt_super_secret');
    expect(JSON.stringify(secret)).toBe('"[secret]"');
  });
});
