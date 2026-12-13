import { MatrixAuth } from '@offline/matrix-adapter';
import type { AuthSession, CredentialStore } from '@offline/messaging-domain';

import { SecureCredentialStore } from '@/adapters/credentials/secure-credential-store';
import { bridgeUrl, createMeshServices } from '@/adapters/create-mesh-messaging';
import { createDemoMessaging } from '@/adapters/demo/demo-messaging';
import type { MessagingServices } from '@/adapters/messaging-services';
import { appLifecycle } from '@/adapters/native/app-lifecycle';
import { expoStorageDeps } from '@/adapters/native/expo-storage';

export type { MessagingServices } from '@/adapters/messaging-services';

type NativeModule = typeof import('@offline/matrix-adapter/native');

/** Loaded on demand: a device without the native library (x86_64 emulator) must not crash at startup. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would load the library at startup
export const loadNativeModule = (): NativeModule => require('@offline/matrix-adapter/native');

/** Renews through the auth layer and keeps the rotated tokens and the onboarded flag in the secure store. */
async function renewStored(current: AuthSession, store: CredentialStore): Promise<AuthSession> {
  const next = await new MatrixAuth().restore(current);
  await store.save({ session: next, onboarded: (await store.load())?.onboarded ?? false });
  return next;
}

let reported = false;

/** Logs why the native adapter is missing, once per launch; the reason is an error name and message only. */
function reportOnce(error: unknown) {
  if (reported) return;
  reported = true;
  const reason = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown';
  console.warn(`[encrypted-chat] native adapter unavailable, using the demo chat. ${reason}`);
}

function fallbackToDemo(userId: string, error: unknown): MessagingServices {
  reportOnce(error);
  const { messaging, controls, dispose } = createDemoMessaging(userId);
  return { messaging, security: null, keysPersist: false, notice: 'encrypted_unavailable', demo: controls, dispose };
}

function nativeServices(userId: string, store: CredentialStore, native: NativeModule): MessagingServices {
  const { createNativeMessaging, NativeStorage, openNativeClient } = native;
  const { messaging, security, stop, destroy } = createNativeMessaging(userId, {
    open: openNativeClient,
    storage: new NativeStorage(expoStorageDeps()),
    lifecycle: appLifecycle,
    loadSession: async () => (await store.load())?.session ?? null,
    renewSession: (current) => renewStored(current, store),
  });
  // Signed out (no stored session for this account) wipes the SDK store; any other disposal keeps the keys.
  const dispose = async () => ((await store.load())?.session.userId === userId ? stop() : destroy());
  return { messaging, security, keysPersist: true, notice: null, demo: null, dispose: () => void dispose().catch(() => {}) };
}

/** iOS and Android chat over matrix-rust-sdk; falls back to the demo chat, with a notice, if the library cannot load. */
export function createMessagingServices(
  userId: string,
  store: CredentialStore = new SecureCredentialStore(),
  load: () => NativeModule = loadNativeModule,
): MessagingServices {
  const mesh = bridgeUrl();
  if (mesh) return createMeshServices(userId, mesh);
  try {
    return nativeServices(userId, store, load());
  } catch (error) {
    return fallbackToDemo(userId, error);
  }
}

export const resetFallbackReport = () => void (reported = false);
