import { describe, expect, it } from 'vitest';

import { space, SPACE_UNIT } from './spacing';

describe('space', () => {
  it('scales steps by the base unit', () => {
    expect(space(3)).toBe(3 * SPACE_UNIT);
  });
});
