import type { TranslationKey } from '@offline/i18n';
import type { OnboardingErrorCode } from '@offline/messaging-domain';

type ErrorKey = TranslationKey<'errors'>;
export type AuthErrorCopy = { key: ErrorKey; params?: { seconds: number } };

const MS_PER_SECOND = 1000;

/** Every failure code is also a key of the `errors` catalog; a rate limit shows the wait. */
export function authErrorCopy(code: OnboardingErrorCode, retryAfterMs: number | null): AuthErrorCopy {
  if (code !== 'rate_limited') return { key: code };
  if (!retryAfterMs) return { key: 'rate_limited_unknown' };
  return { key: 'rate_limited', params: { seconds: Math.ceil(retryAfterMs / MS_PER_SECOND) } };
}
