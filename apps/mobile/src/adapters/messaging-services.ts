import type { MessagingPort, SecurityPort } from '@offline/messaging-domain';

import type { DemoControls } from '@/adapters/demo/demo-messaging';

/** Shown to the user when the encrypted adapter could not start and the demo took over. */
type ServicesNotice = 'encrypted_unavailable';

export type MessagingServices = {
  messaging: MessagingPort;
  /** Null without a real backend: there are no keys to manage. */
  security: SecurityPort | null;
  /** False on the web seam: its crypto store lives in memory, so only the recovery key restores history. */
  keysPersist: boolean;
  notice: ServicesNotice | null;
  demo: DemoControls | null;
  dispose: () => void;
};
