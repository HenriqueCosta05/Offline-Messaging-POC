import { assetUrl } from '@/adapters/asset-url';
import { bridgeUrl, createMeshServices } from '@/adapters/create-mesh-messaging';
import { webCredentials, renewStoredSession } from '@/adapters/credentials/web-credentials';
import type { MessagingServices } from '@/adapters/messaging-services';

export type { MessagingServices } from '@/adapters/messaging-services';

type MatrixJs = typeof import('@offline/matrix-adapter/js');

/** Loaded on demand: the dev server renders on Node, and matrix-js-sdk throws if it evaluates twice there. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would evaluate the SDK during server rendering
export const loadMatrixJs = (): MatrixJs => require('@offline/matrix-adapter/js');

// Served from `public/` (scripts/copy-crypto-wasm.mjs), under the app base so a sub-path or Tauri origin works.
export const CRYPTO_WASM_URL = assetUrl('matrix-crypto/matrix_sdk_crypto_wasm_bg.wasm');

/** Web and Tauri chat over matrix-js-sdk. Memory-only session, so a memory crypto store that sign-out deletes. */
export function createMessagingServices(userId: string, load: () => MatrixJs = loadMatrixJs): MessagingServices {
  const mesh = bridgeUrl();
  if (mesh) return createMeshServices(userId, mesh);
  const account = webCredentials.peek();
  if (account?.session.userId !== userId) throw new Error('no_session');
  const options = { renewSession: renewStoredSession, persistent: false, wasmUrl: CRYPTO_WASM_URL };
  const { messaging, security, destroy } = load().createMatrixMessaging(account.session, options);
  return { messaging, security, keysPersist: false, notice: null, demo: null, dispose: () => void destroy().catch(() => {}) };
}
