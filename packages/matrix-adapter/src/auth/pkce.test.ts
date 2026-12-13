import { describe, expect, it } from 'vitest';

import { nodeCrypto } from '../testing/fake-crypto';
import { base64Url, createPkce, newDeviceId } from './pkce';

describe('base64Url', () => {
  it.each([[[], ''], [[0xfb, 0xff], '-_8'], [[102], 'Zg'], [[102, 111], 'Zm8'], [[102, 111, 111], 'Zm9v']] as const)('encodes %j', (bytes, text) => {
    expect(base64Url(Uint8Array.from(bytes))).toBe(text);
  });
});

describe('createPkce', () => {
  it('matches the S256 test vector of RFC 7636 appendix B', async () => {
    const digest = await nodeCrypto().sha256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
    expect(base64Url(digest)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('builds an S256 challenge from the verifier (RFC 7636 appendix B shape)', async () => {
    const crypto = nodeCrypto();
    const pkce = await createPkce(crypto);
    expect(pkce.verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
    expect(pkce.challenge).toBe(base64Url(await crypto.sha256(pkce.verifier)));
    expect(pkce.state).not.toBe(pkce.verifier);
  });
});

describe('newDeviceId', () => {
  it('is ten letters', () => {
    expect(newDeviceId(nodeCrypto())).toMatch(/^[A-Z]{10}$/);
  });
});
