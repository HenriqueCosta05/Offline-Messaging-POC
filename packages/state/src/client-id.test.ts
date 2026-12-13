import { expect, it } from 'vitest';

import { createClientId } from './client-id';

it('creates distinct ids', () => {
  expect(new Set(Array.from({ length: 50 }, createClientId)).size).toBe(50);
});
