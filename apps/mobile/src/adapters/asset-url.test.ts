import { describe, expect, it } from 'vitest';

import { assetUrl } from '@/adapters/asset-url';

describe('assetUrl', () => {
  it('is root-relative when there is no base', () => {
    expect(assetUrl('matrix-crypto/a.wasm', '')).toBe('/matrix-crypto/a.wasm');
    expect(assetUrl('/matrix-crypto/a.wasm', '/')).toBe('/matrix-crypto/a.wasm');
  });

  it('prefixes a sub-path base, with or without slashes', () => {
    expect(assetUrl('a.wasm', '/app')).toBe('/app/a.wasm');
    expect(assetUrl('/a.wasm', '/app/')).toBe('/app/a.wasm');
  });

  it('reads EXPO_BASE_URL by default', () => {
    expect(assetUrl('a.wasm')).toBe('/a.wasm');
  });
});
