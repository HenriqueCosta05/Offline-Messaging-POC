import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTauriAuthorizer } from '@/adapters/oauth/tauri-authorize';
import type { TauriBridge } from '@/adapters/oauth/tauri-bridge';

const REDIRECT = 'com.example:/oauth2-callback';
const URL_ = 'https://account.example/authorize?state=s1';

function fakeBridge(open: () => Promise<void> = async () => undefined) {
  const handlers = new Set<(url: string) => void>();
  const stop = vi.fn();
  const bridge: TauriBridge = {
    openExternal: vi.fn(open),
    onRedirect: async (handler) => {
      handlers.add(handler);
      return () => (stop(), handlers.delete(handler));
    },
  };
  return { bridge, stop, handlers, emit: (url: string) => handlers.forEach((handler) => handler(url)) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createTauriAuthorizer', () => {
  it('listens before opening the browser and resolves with the matching redirect', async () => {
    const fake = fakeBridge();
    const { authorize } = createTauriAuthorizer(fake.bridge);
    const pending = authorize(URL_, REDIRECT);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.handlers.size).toBe(1);
    expect(fake.bridge.openExternal).toHaveBeenCalledWith(URL_);
    fake.emit(`${REDIRECT}?code=c&state=s1`);
    expect(await pending).toBe(`${REDIRECT}?code=c&state=s1`);
    expect(fake.stop).toHaveBeenCalledOnce();
  });

  it('ignores redirects with another state, scheme or no state, and keeps waiting', async () => {
    const fake = fakeBridge();
    const pending = createTauriAuthorizer(fake.bridge).authorize(URL_, REDIRECT);
    await vi.advanceTimersByTimeAsync(0);
    ['com.example:/oauth2-callback?code=x&state=other', 'evil:/oauth2-callback?state=s1', `${REDIRECT}?code=x`].forEach(fake.emit);
    fake.emit(`${REDIRECT}?code=ok&state=s1`);
    expect(await pending).toBe(`${REDIRECT}?code=ok&state=s1`);
  });

  it('never accepts a redirect when the authorize URL has no state', async () => {
    const fake = fakeBridge();
    const pending = createTauriAuthorizer(fake.bridge, 100).authorize('https://account.example/authorize', REDIRECT);
    await vi.advanceTimersByTimeAsync(0);
    fake.emit(`${REDIRECT}?code=x`);
    await vi.advanceTimersByTimeAsync(100);
    expect(await pending).toBeNull();
  });

  it('gives up with null after the timeout and stops listening', async () => {
    const fake = fakeBridge();
    const pending = createTauriAuthorizer(fake.bridge, 1000).authorize(URL_, REDIRECT);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toBeNull();
    expect(fake.handlers.size).toBe(0);
  });

  it('cancel() ends the pending attempt with null, and a new attempt supersedes an old one', async () => {
    const fake = fakeBridge();
    const authorizer = createTauriAuthorizer(fake.bridge);
    const first = authorizer.authorize(URL_, REDIRECT);
    await vi.advanceTimersByTimeAsync(0);
    authorizer.cancel();
    expect(await first).toBeNull();
    const second = authorizer.authorize(URL_, REDIRECT);
    await vi.advanceTimersByTimeAsync(0);
    const third = authorizer.authorize(URL_, REDIRECT);
    expect(await second).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    fake.emit(`${REDIRECT}?code=c&state=s1`);
    expect(await third).toContain('code=c');
  });

  it('fails as oauth_failed when the shell refuses to open the URL, and cleans up', async () => {
    const fake = fakeBridge(async () => {
      throw new Error('url not allowed');
    });
    const result = createTauriAuthorizer(fake.bridge).authorize(URL_, REDIRECT);
    await expect(result).rejects.toMatchObject({ code: 'oauth_failed' });
    expect(fake.handlers.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
