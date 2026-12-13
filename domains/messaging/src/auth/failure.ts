export type OnboardingErrorCode =
  | 'invalid_phone'
  | 'invalid_username'
  | 'username_taken'
  | 'phone_taken'
  | 'bridge_unreachable'
  | 'login_failed'
  | 'invalid_server'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'server_unreachable'
  | 'unsupported_flow'
  | 'account_deactivated'
  | 'session_expired'
  | 'oauth_cancelled'
  | 'oauth_failed'
  | 'unknown';

export type FailureDetail = { userId?: string; retryAfterMs?: number };

export class OnboardingFailure extends Error {
  constructor(
    readonly code: OnboardingErrorCode,
    readonly detail: FailureDetail = {},
  ) {
    super(code);
  }
}

/** Failures after which a stored session can never work again. */
const TERMINAL: readonly OnboardingErrorCode[] = ['session_expired', 'account_deactivated'];

export const isTerminal = (code: OnboardingErrorCode) => TERMINAL.includes(code);

export const codeOf = (error: unknown): OnboardingErrorCode => (error instanceof OnboardingFailure ? error.code : 'unknown');
