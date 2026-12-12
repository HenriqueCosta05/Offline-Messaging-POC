import type { AuthSession, MessagingPort, SecurityPort } from '@offline/messaging-domain';

import { JsMessaging } from './js-messaging';
import { JsSecurity, KeyHolder } from './js-security';
import { openSdkClient, type OpenClient } from './real-client';
import { TokenKeeper, realTimers, type SessionRenewer, type Timers } from './token-keeper';

export type MatrixMessagingOptions = {
  /** Renews an expired session (the auth layer's `restore`) and persists the result. */
  renewSession: SessionRenewer;
  open?: OpenClient;
  /** Crypto store in IndexedDB (default) or in memory: use memory when the session itself is not persisted. */
  persistent?: boolean;
  /** URL the browser loads the crypto .wasm from (see apps/mobile `copy-crypto-wasm`). */
  wasmUrl?: string;
  timers?: Timers;
};

export type MatrixMessaging = {
  messaging: MessagingPort;
  security: SecurityPort;
  /** Stops sync and closes the crypto store; the device keeps its keys. */
  stop: () => void;
  /** Stops, then deletes the crypto store: use on sign-out or when the session cannot resume. */
  destroy: () => Promise<void>;
};

/** One client per call: a caller makes one per account and stops it on sign-out. No module state. */
export function createMatrixMessaging(session: AuthSession, options: MatrixMessagingOptions): MatrixMessaging {
  const holder = new KeyHolder();
  const { client, start, decode } = (options.open ?? openSdkClient({ persistent: options.persistent ?? true, wasmUrl: options.wasmUrl }))(session, holder);
  const timers = options.timers ?? realTimers;
  const keeper = new TokenKeeper(session, options.renewSession, (token) => client.setAccessToken(token), timers);
  const ready = start().then(() => keeper.start());
  ready.catch(() => {}); // each port call re-throws it; this only stops an unhandled rejection
  const messaging = new JsMessaging(client, session.userId, { ready, onTokenRejected: () => void keeper.refreshNow() });
  const security = new JsSecurity(client, { userId: session.userId, decode, holder, onKeysRestored: () => messaging.retryUndecryptable() });
  const stop = () => {
    keeper.stop();
    messaging.detach();
    client.stopClient();
    client.getCrypto()?.stop();
  };
  return { messaging, security, stop, destroy: async () => (stop(), client.clearStores()) };
}
