import type { AuthSession } from '@offline/messaging-domain';
import { initAsync } from '@matrix-org/matrix-sdk-crypto-wasm';
import { createClient } from 'matrix-js-sdk';
import { decodeRecoveryKey } from 'matrix-js-sdk/lib/crypto-api/recovery-key';

import { KeyHolder, type RecoveryKeyDecoder } from './js-security';
import type { SdkClient } from './sdk';

type OpenedClient = { client: SdkClient; start: () => Promise<void>; decode: RecoveryKeyDecoder };
export type OpenClient = (session: AuthSession, holder: KeyHolder) => OpenedClient;

const INITIAL_SYNC_LIMIT = 20;

export type ClientStorage = {
  /** IndexedDB crypto store (true) or memory (false). */
  persistent: boolean;
  /** Where the browser fetches the crypto .wasm; omit where the package finds it itself (Node). */
  wasmUrl?: string;
};

/** One client per account; no refresh token is passed because we renew tokens ourselves. */
export const openSdkClient = ({ persistent, wasmUrl }: ClientStorage): OpenClient => (session, holder) => {
  const client = createClient({
    baseUrl: session.serverUrl,
    accessToken: session.accessToken.reveal(),
    userId: session.userId,
    deviceId: session.deviceId,
    cryptoCallbacks: { getSecretStorageKey: holder.provide },
  });
  const start = async () => {
    if (wasmUrl) await initAsync(wasmUrl);
    await client.initRustCrypto({ useIndexedDB: persistent, cryptoDatabasePrefix: `offline:${session.userId}:${session.deviceId}` });
    await client.startClient({ lazyLoadMembers: true, initialSyncLimit: INITIAL_SYNC_LIMIT });
  };
  return { client: client as unknown as SdkClient, start, decode: decodeRecoveryKey };
};
