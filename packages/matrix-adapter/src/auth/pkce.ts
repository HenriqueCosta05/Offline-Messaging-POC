export type Pkce = { verifier: string; challenge: string; state: string };
export type PkceCrypto = { random(bytes: number): Uint8Array; sha256(text: string): Promise<Uint8Array> };

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VERIFIER_BYTES = 48;
const STATE_BYTES = 24;

/** Base64url without padding (RFC 7636); no `btoa`, which not every runtime has. */
export function base64Url(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let acc = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      out += ALPHABET[(acc >> bits) & 63];
    }
    acc &= (1 << bits) - 1;
  }
  return bits > 0 ? out + ALPHABET[(acc << (6 - bits)) & 63] : out;
}

export async function createPkce(crypto: PkceCrypto): Promise<Pkce> {
  const verifier = base64Url(crypto.random(VERIFIER_BYTES));
  return { verifier, challenge: base64Url(await crypto.sha256(verifier)), state: base64Url(crypto.random(STATE_BYTES)) };
}

const DEVICE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DEVICE_ID_LENGTH = 10;

export const newDeviceId = (crypto: PkceCrypto) =>
  Array.from(crypto.random(DEVICE_ID_LENGTH), (byte) => DEVICE_LETTERS[byte % DEVICE_LETTERS.length]).join('');
