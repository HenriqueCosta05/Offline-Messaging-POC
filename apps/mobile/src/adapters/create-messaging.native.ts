import { MatrixAuth } from '@offline/matrix-adapter';
import { createNativeMessaging, NativeStorage, openNativeClient } from '@offline/matrix-adapter/native';
import type { AuthSession, CredentialStore } from '@offline/messaging-domain';

import { SecureCredentialStore } from '@/adapters/credentials/secure-credential-store';
import type { MessagingServices } from '@/adapters/messaging-services';
import { appLifecycle } from '@/adapters/native/app-lifecycle';
import { expoStorageDeps } from '@/adapters/native/expo-storage';

export type { MessagingServices } from '@/adapters/messaging-services';

/** Renews through the auth layer and keeps the rotated tokens and the onboarded flag in the secure store. */
async function renewStored(current: AuthSession, store: CredentialStore): Promise<AuthSession> {
  const next = await new MatrixAuth().restore(current);
  await store.save({ session: next, onboarded: (await store.load())?.onboarded ?? false });
  return next;
}

/** iOS and Android chat over matrix-rust-sdk; Metro picks `.native.ts` over `create-messaging.ts` there. */
export function createMessagingServices(userId: string, store: CredentialStore = new SecureCredentialStore()): MessagingServices {
  const { messaging, stop, destroy } = createNativeMessaging(userId, {
    open: openNativeClient,
    storage: new NativeStorage(expoStorageDeps()),
    lifecycle: appLifecycle,
    loadSession: async () => (await store.load())?.session ?? null,
    renewSession: (current) => renewStored(current, store),
  });
  // Signed out (no stored session for this account) wipes the SDK store; any other disposal keeps the keys.
  const dispose = async () => ((await store.load())?.session.userId === userId ? stop() : destroy());
  return { messaging, demo: null, dispose: () => void dispose().catch(() => {}) };
}
