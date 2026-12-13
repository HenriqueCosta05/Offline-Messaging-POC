import { createMeshMessaging, globalSocketFactory } from '@offline/bridge-adapter';

import type { MessagingServices } from '@/adapters/messaging-services';

/** Opt-in: the mesh bridge is used only when `EXPO_PUBLIC_BRIDGE_URL` is set (Metro inlines the literal name). */
export const bridgeUrl = (): string | null => process.env.EXPO_PUBLIC_BRIDGE_URL || null;

/** Mesh chat over the bridge WebSocket. No keys to manage and nothing persisted: it is a live view of the mesh. */
export function createMeshServices(userId: string, url: string): MessagingServices {
  const { messaging, dispose } = createMeshMessaging({
    url,
    selfId: userId,
    createSocket: globalSocketFactory,
    onProtocolError: (code) => console.warn(`[mesh-bridge] the bridge rejected a command: ${code}`),
  });
  return { messaging, security: null, keysPersist: false, notice: null, demo: null, dispose };
}
