import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { DEFAULT_CLIENT_URI, privateUseRedirectUri, reverseDnsScheme } from '@/adapters/oauth/redirect-scheme';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const desktop = (path: string) => readFileSync(here(`../../../../desktop/src-tauri/${path}`), 'utf8');

describe('reverseDnsScheme', () => {
  it('reverses the client URI host, ignoring scheme, port and path', () => {
    expect(reverseDnsScheme('https://example.com/')).toBe('com.example');
    expect(reverseDnsScheme('https://poc.offlineprotocol.com:8443/app')).toBe('com.offlineprotocol.poc');
  });

  it('rejects hosts that cannot form a URI scheme', () => {
    expect(() => reverseDnsScheme('http://127.0.0.1')).toThrow('cannot form a URI scheme');
    expect(() => reverseDnsScheme('not a url')).toThrow();
  });
});

describe('privateUseRedirectUri', () => {
  it('has a single slash and no authority (Matrix v1.19, Native clients)', () => {
    expect(privateUseRedirectUri('https://example.com')).toBe('com.example:/oauth2-callback');
  });
});

describe('one client URI drives mobile and desktop', () => {
  const scheme = reverseDnsScheme(DEFAULT_CLIENT_URI);

  it('app.json and app.config.js carry the derived scheme and follow the env override', () => {
    const appJson = JSON.parse(readFileSync(here('../../../app.json'), 'utf8')).expo;
    expect(appJson.scheme).toBe(scheme);
    const config = createRequire(import.meta.url)(here('../../../app.config.js')) as (input: { config: object }) => { scheme: string };
    expect(config({ config: appJson }).scheme).toBe(scheme);
    process.env.EXPO_PUBLIC_OAUTH_CLIENT_URI = 'https://example.com';
    try {
      expect(config({ config: appJson }).scheme).toBe('com.example');
    } finally {
      delete process.env.EXPO_PUBLIC_OAUTH_CLIENT_URI;
    }
  });

  it('the Tauri shell registers the same scheme and path', () => {
    expect(desktop('src/redirect.rs')).toContain(`OAUTH_SCHEME: &str = "${scheme}"`);
    expect(desktop('src/redirect.rs')).toContain(`OAUTH_PATH: &str = "/${privateUseRedirectUri(DEFAULT_CLIENT_URI).split(':/')[1]}"`);
    expect(JSON.parse(desktop('tauri.conf.json')).plugins['deep-link'].desktop.schemes).toEqual([scheme]);
  });
});
