import type { MessagingPort } from '@offline/messaging-domain';

import { createDemoMessaging, type DemoControls } from '@/adapters/demo/demo-messaging';

export type MessagingServices = { messaging: MessagingPort; demo: DemoControls | null; dispose: () => void };

// Seam: the Matrix / mesh adapter replaces the demo here, with `demo: null`.
export function createMessagingServices(userId: string): MessagingServices {
  const { messaging, controls, dispose } = createDemoMessaging(userId);
  return { messaging, demo: controls, dispose };
}
