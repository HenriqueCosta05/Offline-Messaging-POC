import { MessagingFailure } from '@offline/messaging-domain';
import { expect, it } from 'vitest';

import { errorKeyOf } from '@/lib/error-key';

it('maps domain failures to their code and anything else to unknown', () => {
  expect(errorKeyOf(new MessagingFailure('send_rejected'))).toBe('send_rejected');
  expect(errorKeyOf(new Error('boom'))).toBe('unknown');
  expect(errorKeyOf(undefined)).toBe('unknown');
});
