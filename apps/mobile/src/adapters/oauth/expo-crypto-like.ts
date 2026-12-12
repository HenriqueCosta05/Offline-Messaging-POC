import * as ExpoCrypto from 'expo-crypto';

export type CryptoLike = Pick<Crypto, 'getRandomValues'> & { subtle?: Pick<SubtleCrypto, 'digest'> };

const expoCrypto: CryptoLike = {
  getRandomValues: ExpoCrypto.getRandomValues as Crypto['getRandomValues'],
  subtle: { digest: (_algorithm, data) => ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data as BufferSource) },
};

/** Hermes has no WebCrypto; use the platform one when it has SHA-256, else expo-crypto. */
export const pickCrypto = (platformCrypto: CryptoLike | undefined): CryptoLike => (platformCrypto?.subtle ? platformCrypto : expoCrypto);
