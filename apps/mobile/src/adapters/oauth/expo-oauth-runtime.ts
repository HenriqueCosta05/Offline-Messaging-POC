import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import type { OAuthRuntime } from '@offline/matrix-adapter';

import type { CryptoLike } from '@/adapters/oauth/expo-crypto-like';

/** Needs a CSPRNG and SHA-256; where the runtime has neither (Hermes), the redirect flow is simply not offered. */
export function createOAuthRuntime(platform: string, crypto: CryptoLike | undefined): OAuthRuntime | null {
  const subtle = crypto?.subtle;
  if (!crypto?.getRandomValues || !subtle) return null;
  return {
    redirectUri: Linking.createURL('oauth-callback'),
    applicationType: platform === 'web' ? 'web' : 'native',
    random: (bytes) => crypto.getRandomValues(new Uint8Array(bytes)),
    sha256: async (text) => new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(text))),
    authorize: async (url, redirectUri) => {
      const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
      return result.type === 'success' ? result.url : null;
    },
  };
}
