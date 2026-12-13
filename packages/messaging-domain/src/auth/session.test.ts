import { describe, expect, it } from 'vitest';

import { Secret } from './secret';
import { isExpired, parseSession, serializeSession, type AuthSession } from './session';

const SESSION: AuthSession = {
  userId: '@a:s',
  deviceId: 'D',
  serverUrl: 'https://s',
  accessToken: Secret.of('access'),
  expiresAt: 1000,
  renewal: { token: Secret.of('refresh'), endpoint: 'https://s/refresh', clientId: null },
};

describe('session codec', () => {
  it('round-trips a session with its renewal', () => {
    const back = parseSession(serializeSession(SESSION));
    expect(back?.accessToken.reveal()).toBe('access');
    expect(back?.renewal?.token.reveal()).toBe('refresh');
    expect(back).toMatchObject({ userId: '@a:s', deviceId: 'D', serverUrl: 'https://s', expiresAt: 1000 });
  });

  it('round-trips a session without expiry or renewal', () => {
    const plain = { ...SESSION, expiresAt: null, renewal: null };
    expect(parseSession(serializeSession(plain))).toMatchObject({ expiresAt: null, renewal: null });
  });

  it('rejects broken or incomplete data', () => {
    expect(parseSession('{broken')).toBeNull();
    expect(parseSession('{"userId":"@a:s"}')).toBeNull();
    expect(parseSession(JSON.stringify({ ...JSON.parse(serializeSession(SESSION)), accessToken: '' }))).toBeNull();
  });

  it('drops a renewal without a token', () => {
    const raw = JSON.parse(serializeSession(SESSION));
    raw.renewal.token = '';
    expect(parseSession(JSON.stringify(raw))?.renewal).toBeNull();
  });
});

describe('isExpired', () => {
  it('never expires without a deadline', () => {
    expect(isExpired({ ...SESSION, expiresAt: null }, 9e12)).toBe(false);
  });

  it('expires inside the skew window', () => {
    expect(isExpired(SESSION, 900, 100)).toBe(true);
    expect(isExpired(SESSION, 800, 100)).toBe(false);
  });
});
