import { OnboardingFailure } from '@offline/messaging-domain';

import type { TauriBridge } from '@/adapters/oauth/tauri-bridge';

export type TauriAuthorizer = { authorize(url: string, redirectUri: string): Promise<string | null>; cancel(): void };

const TIMEOUT_MS = 5 * 60 * 1000;

const schemeOf = (uri: string) => uri.slice(0, uri.indexOf(':') + 1).toLowerCase();
const stateOf = (uri: string) => new URL(uri.replace(/^[^:]+:/, 'https://x')).searchParams.get('state');

/** Only a redirect to our scheme that echoes this attempt's `state` may end it; others are ignored. */
const answers = (authorizeUrl: string, redirectUri: string, received: string) => {
  const expected = new URL(authorizeUrl).searchParams.get('state');
  return expected !== null && schemeOf(received) === schemeOf(redirectUri) && stateOf(received) === expected;
};

/** Opens the system browser and waits for the shell's redirect; a new attempt, cancel() or timeout yields null. */
export function createTauriAuthorizer(bridge: TauriBridge, timeoutMs: number = TIMEOUT_MS): TauriAuthorizer {
  let finish: ((redirect: string | null) => void) | null = null;
  const cancel = () => finish?.(null);

  const authorize = async (url: string, redirectUri: string) => {
    cancel();
    let settle: (redirect: string | null) => void = () => undefined;
    const outcome = new Promise<string | null>((resolve) => (settle = resolve));
    finish = settle;
    const timer = setTimeout(() => settle(null), timeoutMs);
    let stop = () => {};
    try {
      stop = await bridge.onRedirect((received) => answers(url, redirectUri, received) && settle(received));
      await bridge.openExternal(url).catch(() => {
        throw new OnboardingFailure('oauth_failed');
      });
      return await outcome;
    } finally {
      clearTimeout(timer);
      stop();
      if (finish === settle) finish = null;
    }
  };
  return { authorize, cancel };
}
