import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import type { OAuthRuntime } from '@offline/matrix-adapter';

import type { CryptoLike } from '@/adapters/oauth/expo-crypto-like';
import { privateUseRedirectUri } from '@/adapters/oauth/redirect-scheme';
import { createTauriAuthorizer } from '@/adapters/oauth/tauri-authorize';
import { detectTauri } from '@/adapters/oauth/tauri-bridge';

type Flow = Pick<OAuthRuntime, 'redirectUri' | 'applicationType' | 'authorize'>;

const browserSession: OAuthRuntime['authorize'] = async (url, redirectUri) => {
  const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
  return result.type === 'success' ? result.url : null;
};

/** Plain browser: the page's own origin. Phone and Tauri: the private-use scheme from the client URI. */
function pickFlow(platform: string, clientUri: string): Flow {
  const tauri = detectTauri();
  if (tauri) return { redirectUri: privateUseRedirectUri(clientUri), applicationType: 'native', authorize: createTauriAuthorizer(tauri).authorize };
  if (platform === 'web') return { redirectUri: Linking.createURL('oauth-callback'), applicationType: 'web', authorize: browserSession };
  return { redirectUri: privateUseRedirectUri(clientUri), applicationType: 'native', authorize: browserSession };
}

/** Needs a CSPRNG and SHA-256; where the runtime has neither (Hermes), the redirect flow is simply not offered. */
export function createOAuthRuntime(platform: string, crypto: CryptoLike | undefined, clientUri: string): OAuthRuntime | null {
  const subtle = crypto?.subtle;
  if (!crypto?.getRandomValues || !subtle) return null;
  return {
    ...pickFlow(platform, clientUri),
    random: (bytes) => crypto.getRandomValues(new Uint8Array(bytes)),
    sha256: async (text) => new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(text))),
  };
}
