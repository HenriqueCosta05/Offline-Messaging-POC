import { MessagingFailure } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { createAppQueryClient, GC_TIME_MS, retryDelay, shouldRetry, STALE_TIME_MS } from './query-client';

describe('createAppQueryClient defaults', () => {
  const defaults = createAppQueryClient().getDefaultOptions();

  it('answers from cache first when offline', () => {
    expect(defaults.queries).toMatchObject({ networkMode: 'offlineFirst', staleTime: STALE_TIME_MS, gcTime: GC_TIME_MS });
  });

  it('pauses mutations until a connection exists', () => {
    expect(defaults.mutations).toMatchObject({ networkMode: 'online', retry: shouldRetry, retryDelay });
  });
});

describe('shouldRetry', () => {
  it('retries transport errors up to three times', () => {
    expect(shouldRetry(0, new Error('network'))).toBe(true);
    expect(shouldRetry(2, new Error('network'))).toBe(true);
    expect(shouldRetry(3, new Error('network'))).toBe(false);
  });

  it('never retries domain errors', () => {
    expect(shouldRetry(0, new MessagingFailure('send_rejected'))).toBe(false);
  });
});

describe('retryDelay', () => {
  it('doubles and caps', () => {
    expect([0, 1, 2].map(retryDelay)).toEqual([1000, 2000, 4000]);
    expect(retryDelay(10)).toBe(30_000);
  });
});
