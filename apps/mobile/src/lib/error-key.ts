import { MessagingFailure } from '@offline/messaging-domain';
import type { TranslationKey } from '@offline/i18n';

/** Domain failures carry a code that is also a key of the `errors` catalog. */
export const errorKeyOf = (error: unknown): TranslationKey<'errors'> => (error instanceof MessagingFailure ? error.code : 'unknown');
