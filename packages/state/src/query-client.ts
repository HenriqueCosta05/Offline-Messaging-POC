import { MessagingFailure } from '@offline/messaging-domain';
import { QueryClient } from '@tanstack/react-query';

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

export const STALE_TIME_MS = 30_000;
export const GC_TIME_MS = 24 * 60 * 60 * 1000;

/** Domain errors are final; only transport failures are worth another attempt. */
export const shouldRetry = (failureCount: number, error: Error) =>
  !(error instanceof MessagingFailure) && failureCount < MAX_RETRIES;

export const retryDelay = (attempt: number) => Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);

/** Queries answer from the local cache first; mutations wait for a connection so sends queue. */
export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'offlineFirst', retry: shouldRetry, retryDelay, staleTime: STALE_TIME_MS, gcTime: GC_TIME_MS },
      mutations: { networkMode: 'online', retry: shouldRetry, retryDelay, gcTime: GC_TIME_MS },
    },
  });
}
