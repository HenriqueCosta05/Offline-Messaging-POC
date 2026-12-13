import { expect, it } from 'vitest';

import { singleParam } from '@/lib/route-params';

it('reads one id from a router param', () => {
  expect(singleParam('conv-ana')).toBe('conv-ana');
  expect(singleParam(['a', 'b'])).toBe('a');
  expect(singleParam('')).toBeNull();
  expect(singleParam([])).toBeNull();
  expect(singleParam(undefined)).toBeNull();
});
