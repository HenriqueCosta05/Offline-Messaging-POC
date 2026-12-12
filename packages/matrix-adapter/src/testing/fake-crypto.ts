import type { PkceCrypto } from '../auth/pkce';

/** Deterministic random bytes and a real SHA-256 (Web Crypto), for tests. */
export const nodeCrypto = (): PkceCrypto => {
  let counter = 0;
  return {
    random: (bytes) => Uint8Array.from({ length: bytes }, () => (counter += 37) % 256),
    sha256: async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
  };
};
