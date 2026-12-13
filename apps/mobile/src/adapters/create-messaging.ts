import { createDemoMessaging } from '@/adapters/demo/demo-messaging';
import type { MessagingServices } from '@/adapters/messaging-services';

export type { MessagingServices } from '@/adapters/messaging-services';

/** Demo chat, used by tests and by any platform without a `.native.ts` or `.web.ts` seam. */
export function createMessagingServices(userId: string): MessagingServices {
  const { messaging, controls, dispose } = createDemoMessaging(userId);
  return { messaging, security: null, keysPersist: false, notice: null, demo: controls, dispose };
}
