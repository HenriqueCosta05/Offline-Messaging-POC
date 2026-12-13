import { beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ openAuthSessionAsync: vi.fn() }));
vi.mock('expo-web-browser', () => browser);
vi.mock('expo-linking', () => ({ createURL: (path: string) => `offlineprotocolpoc://${path}` }));

const { createOAuthRuntime } = await import('@/adapters/oauth/expo-oauth-runtime');

const webCrypto = globalThis.crypto;

beforeEach(() => browser.openAuthSessionAsync.mockReset());

describe('createOAuthRuntime', () => {
  it('is unavailable where the runtime has no secure random or SHA-256 (Hermes)', () => {
    expect(createOAuthRuntime('ios', undefined)).toBeNull();
    expect(createOAuthRuntime('ios', { getRandomValues: webCrypto.getRandomValues.bind(webCrypto) })).toBeNull();
    expect(createOAuthRuntime('ios', { subtle: webCrypto.subtle } as never)).toBeNull();
  });

  it('describes the redirect and the app kind per platform', () => {
    expect(createOAuthRuntime('ios', webCrypto)).toMatchObject({ redirectUri: 'offlineprotocolpoc://oauth-callback', applicationType: 'native' });
    expect(createOAuthRuntime('web', webCrypto)?.applicationType).toBe('web');
  });

  it('draws random bytes and hashes with SHA-256', async () => {
    const runtime = createOAuthRuntime('ios', webCrypto)!;
    expect(runtime.random(16)).toHaveLength(16);
    const digest = await runtime.sha256('abc');
    expect(Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('returns the redirect URL after a successful browser session and null otherwise', async () => {
    const runtime = createOAuthRuntime('ios', webCrypto)!;
    browser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'success', url: 'offlineprotocolpoc://oauth-callback?code=c' });
    expect(await runtime.authorize('https://account.example/authorize', 'offlineprotocolpoc://oauth-callback')).toBe('offlineprotocolpoc://oauth-callback?code=c');
    expect(browser.openAuthSessionAsync).toHaveBeenCalledWith('https://account.example/authorize', 'offlineprotocolpoc://oauth-callback');
    browser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'cancel' });
    expect(await runtime.authorize('u', 'r')).toBeNull();
  });
});
