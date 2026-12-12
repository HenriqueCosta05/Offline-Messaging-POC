export type SecurityFailureCode = 'crypto_unavailable' | 'backup_failed' | 'restore_failed';

/** The message is the code only: no key or token ever reaches an error. */
export class SecurityFailure extends Error {
  constructor(readonly code: SecurityFailureCode) {
    super(code);
  }
}
