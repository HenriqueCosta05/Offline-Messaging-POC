import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ openAuthSessionAsync: vi.fn() }));
vi.mock('expo-web-browser', () => browser);
vi.mock('expo-linking', () => ({ createURL: (path: string) => `https://app.example/${path}` }));

const { createOAuthRuntime } = await import('@/adapters/oauth/expo-oauth-runtime');

const webCrypto = globalThis.crypto;

const CLIENT = 'https://app.example.com';

afterEach(() => vi.unstubAllGlobals());
beforeEach(() => browser.openAuthSessionAsync.mockReset());

describe('createOAuthRuntime', () => {
  it('is unavailable where the runtime has no secure random or SHA-256 (Hermes)', () => {
    expect(createOAuthRuntime('ios', undefined, CLIENT)).toBeNull();
    expect(createOAuthRuntime('ios', { getRandomValues: webCrypto.getRandomValues.bind(webCrypto) }, CLIENT)).toBeNull();
    expect(createOAuthRuntime('ios', { subtle: webCrypto.subtle } as never, CLIENT)).toBeNull();
  });

  it('describes the redirect and the app kind per platform', () => {
    expect(createOAuthRuntime('ios', webCrypto, CLIENT)).toMatchObject({ redirectUri: 'com.example.app:/oauth2-callback', applicationType: 'native' });
    expect(createOAuthRuntime('web', webCrypto, CLIENT)).toMatchObject({ redirectUri: 'https://app.example/oauth-callback', applicationType: 'web' });
  });

  it('draws random bytes and hashes with SHA-256', async () => {
    const runtime = createOAuthRuntime('ios', webCrypto, CLIENT)!;
    expect(runtime.random(16)).toHaveLength(16);
    const digest = await runtime.sha256('abc');
    expect(Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('returns the redirect URL after a successful browser session and null otherwise', async () => {
    const runtime = createOAuthRuntime('ios', webCrypto, CLIENT)!;
    browser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'success', url: 'com.example.app:/oauth2-callback?code=c' });
    expect(await runtime.authorize('https://account.example/authorize', 'com.example.app:/oauth2-callback')).toBe('com.example.app:/oauth2-callback?code=c');
    expect(browser.openAuthSessionAsync).toHaveBeenCalledWith('https://account.example/authorize', 'com.example.app:/oauth2-callback');
    browser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'cancel' });
    expect(await runtime.authorize('u', 'r')).toBeNull();
  });

  it('inside Tauri it uses the private-use redirect and the shell instead of the browser session', async () => {
    const listen = vi.fn(async () => () => undefined);
    const invoke = vi.fn(async () => undefined);
    vi.stubGlobal('__TAURI__', { core: { invoke }, event: { listen } });
    const runtime = createOAuthRuntime('web', webCrypto, CLIENT)!;
    expect(runtime).toMatchObject({ redirectUri: 'com.example.app:/oauth2-callback', applicationType: 'native' });
    const pending = runtime.authorize('https://account.example/authorize?state=s', runtime.redirectUri);
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith('open_external', { url: 'https://account.example/authorize?state=s' }));
    expect(browser.openAuthSessionAsync).not.toHaveBeenCalled();
    const [, handler] = listen.mock.calls[0] as unknown as [string, (event: { payload: unknown }) => void];
    handler({ payload: 'com.example.app:/oauth2-callback?code=c&state=s' });
    expect(await pending).toBe('com.example.app:/oauth2-callback?code=c&state=s');
  });
});
