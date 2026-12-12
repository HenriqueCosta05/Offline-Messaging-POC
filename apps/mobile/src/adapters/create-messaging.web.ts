import { createMatrixMessaging } from '@offline/matrix-adapter/js';

import { webCredentials, renewStoredSession } from '@/adapters/credentials/web-credentials';
import type { MessagingServices } from '@/adapters/messaging-services';

export type { MessagingServices } from '@/adapters/messaging-services';

/** Web and Tauri chat over matrix-js-sdk; `.web.ts` wins over `create-messaging.ts` in Metro. */
export function createMessagingServices(userId: string): MessagingServices {
  const account = webCredentials.peek();
  if (account?.session.userId !== userId) throw new Error('no_session');
  const { messaging, stop } = createMatrixMessaging(account.session, { renewSession: renewStoredSession });
  return { messaging, demo: null, dispose: stop };
}
