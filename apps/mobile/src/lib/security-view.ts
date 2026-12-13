import type { TranslationKey } from '@offline/i18n';
import { Secret, type Message, type SecurityStatus } from '@offline/messaging-domain';
import type { EncryptionKind } from '@offline/ui';

const ERROR_CODES = ['crypto_unavailable', 'backup_failed', 'restore_failed', 'security_unavailable'] as const;

/** Security failures carry a `code` (or a message equal to it) that is also a key of the `errors` catalog. */
export function securityErrorKey(error: unknown): TranslationKey<'errors'> {
  const code = (error as { code?: unknown } | null)?.code ?? (error as Error | null)?.message;
  return ERROR_CODES.find((known) => known === code) ?? 'unknown';
}

/** Null while the status is unknown: the thread then shows no badge rather than a wrong one. */
export const encryptionKindFor = (status: SecurityStatus | undefined): EncryptionKind | null => {
  if (!status) return null;
  return status.deviceVerified ? 'encrypted' : 'unverified';
};

type PromptInput = { status: SecurityStatus | undefined; dismissed: boolean; available: boolean };

/** Ask for a backup once the status is known to say it is off, until the user dismisses it. */
export const shouldPromptBackup = ({ status, dismissed, available }: PromptInput): boolean =>
  available && !dismissed && status !== undefined && !status.backupEnabled;

/** Strips the spaces and line breaks people add when writing a key down; empty input is no key. */
export function recoveryKeyFrom(text: string): Secret | null {
  const compact = text.replace(/\s+/g, '');
  return compact ? Secret.of(compact) : null;
}

export const isUndecryptable = (message: Message): boolean => message.decryptionState === 'undecryptable';
