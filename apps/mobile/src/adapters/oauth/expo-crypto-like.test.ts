import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-crypto', () => ({
  getRandomValues: (array: Uint8Array) => array.fill(7),
  digest: async () => new Uint8Array([1, 2, 3]).buffer,
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

const { pickCrypto } = await import('@/adapters/oauth/expo-crypto-like');

const webcrypto = globalThis.crypto;

describe('pickCrypto', () => {
  it('keeps the platform WebCrypto when it can hash', () => {
    expect(pickCrypto(webcrypto as never)).toBe(webcrypto);
  });

  it('falls back to expo-crypto when the platform has none', async () => {
    const crypto = pickCrypto(undefined);
    expect(crypto.getRandomValues(new Uint8Array(2))).toEqual(new Uint8Array([7, 7]));
    expect(new Uint8Array(await crypto.subtle!.digest('SHA-256', new Uint8Array(1)))).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('falls back when the platform crypto lacks subtle', () => {
    const noSubtle = { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) };
    expect(pickCrypto(noSubtle as never)).not.toBe(noSubtle);
  });
});
