import { createDemoMessaging } from '@/adapters/demo/demo-messaging';
import type { MessagingServices } from '@/adapters/messaging-services';

export type { MessagingServices } from '@/adapters/messaging-services';

// Native keeps the demo adapter until the matrix-rust-sdk adapter lands; Metro picks `.web.ts` on web.
export function createMessagingServices(userId: string): MessagingServices {
  const { messaging, controls, dispose } = createDemoMessaging(userId);
  return { messaging, demo: controls, dispose };
}
