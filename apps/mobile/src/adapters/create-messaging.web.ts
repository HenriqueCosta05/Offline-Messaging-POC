import { createMatrixMessaging } from '@offline/matrix-adapter/js';

import { assetUrl } from '@/adapters/asset-url';
import { bridgeUrl, createMeshServices } from '@/adapters/create-mesh-messaging';
import { webCredentials, renewStoredSession } from '@/adapters/credentials/web-credentials';
import type { MessagingServices } from '@/adapters/messaging-services';

export type { MessagingServices } from '@/adapters/messaging-services';

// Served from `public/` (scripts/copy-crypto-wasm.mjs), under the app base so a sub-path or Tauri origin works.
export const CRYPTO_WASM_URL = assetUrl('matrix-crypto/matrix_sdk_crypto_wasm_bg.wasm');

/** Web and Tauri chat over matrix-js-sdk. Memory-only session, so a memory crypto store that sign-out deletes. */
export function createMessagingServices(userId: string): MessagingServices {
  const mesh = bridgeUrl();
  if (mesh) return createMeshServices(userId, mesh);
  const account = webCredentials.peek();
  if (account?.session.userId !== userId) throw new Error('no_session');
  const options = { renewSession: renewStoredSession, persistent: false, wasmUrl: CRYPTO_WASM_URL };
  const { messaging, security, destroy } = createMatrixMessaging(account.session, options);
  return { messaging, security, keysPersist: false, notice: null, demo: null, dispose: () => void destroy().catch(() => {}) };
}
