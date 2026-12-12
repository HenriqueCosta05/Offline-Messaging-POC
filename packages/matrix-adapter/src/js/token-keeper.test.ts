import { Secret, type AuthSession } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { realTimers, TokenKeeper, type Timers } from './token-keeper';

const session = (token: string, expiresAt: number | null): AuthSession => ({
  userId: '@me:hq.local',
  deviceId: 'D',
  serverUrl: 'https://hq.local',
  accessToken: Secret.of(token),
  expiresAt,
  renewal: null,
});

function clock() {
  const timers: Array<{ run: () => void; ms: number; cleared: boolean }> = [];
  const fake: Timers = {
    now: () => 1_000_000,
    setTimer: (run, ms) => timers[timers.push({ run, ms, cleared: false }) - 1],
    clearTimer: (handle) => void ((handle as { cleared: boolean }).cleared = true),
  };
  return { fake, timers };
}

describe('TokenKeeper', () => {
  it('shares one renewal between concurrent callers (rotating refresh tokens)', async () => {
    const { fake } = clock();
    let release = () => {};
    const renew = vi.fn(() => new Promise<AuthSession>((resolve) => (release = () => resolve(session('new', null)))));
    const instant = async () => session('again', null);
    const apply = vi.fn();
    const keeper = new TokenKeeper(session('old', null), renew, apply, fake);
    const calls = [keeper.refreshNow(), keeper.refreshNow(), keeper.refreshNow()];
    release();
    await Promise.all(calls);
    expect(renew).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledWith('new');
    renew.mockImplementationOnce(instant);
    await keeper.refreshNow();
    expect(renew).toHaveBeenCalledTimes(2);
  });

  it('renews again from the session it got back', async () => {
    const { fake } = clock();
    const renew = vi.fn(async (current: AuthSession) => session(`${current.accessToken.reveal()}+`, null));
    const keeper = new TokenKeeper(session('t', null), renew, vi.fn(), fake);
    await keeper.refreshNow();
    await keeper.refreshNow();
    expect(renew.mock.calls[1][0].accessToken.reveal()).toBe('t+');
  });

  it('schedules a renewal before the token expires, never sooner than 5 s', async () => {
    const { fake, timers } = clock();
    const keeper = new TokenKeeper(session('t', 1_000_000 + 300_000), async () => session('n', 1_000_000 + 10_000), vi.fn(), fake);
    keeper.start();
    expect(timers[0].ms).toBe(240_000);
    timers[0].run();
    await keeper.refreshNow();
    expect(timers.at(-1)?.ms).toBe(5_000);
    expect(timers[0].cleared).toBe(true);
  });

  it('does not schedule for a session that never expires', () => {
    const { fake, timers } = clock();
    new TokenKeeper(session('t', null), vi.fn(), vi.fn(), fake).start();
    expect(timers).toHaveLength(0);
  });

  it('retries in a minute after a failed renewal, without changing the token', async () => {
    const { fake, timers } = clock();
    const apply = vi.fn();
    const keeper = new TokenKeeper(session('t', null), async () => Promise.reject(new Error('offline')), apply, fake);
    await keeper.refreshNow();
    expect(apply).not.toHaveBeenCalled();
    expect(timers[0].ms).toBe(60_000);
  });

  it('stops: no timer fires or is armed afterwards', async () => {
    const { fake, timers } = clock();
    const keeper = new TokenKeeper(session('t', 1_000_000 + 300_000), async () => session('n', 1_000_000 + 300_000), vi.fn(), fake);
    keeper.start();
    keeper.stop();
    expect(timers[0].cleared).toBe(true);
    await keeper.refreshNow();
    expect(timers).toHaveLength(1);
    keeper.stop();
  });

  it('uses the real clock by default', () => {
    const handle = realTimers.setTimer(() => {}, 1_000_000);
    realTimers.clearTimer(handle);
    expect(realTimers.now()).toBeGreaterThan(0);
  });
});
