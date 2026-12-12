import type { MessagingPort } from '@offline/messaging-domain';

import type { DemoControls } from '@/adapters/demo/demo-messaging';

export type MessagingServices = { messaging: MessagingPort; demo: DemoControls | null; dispose: () => void };
