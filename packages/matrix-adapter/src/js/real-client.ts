import type { AuthSession } from '@offline/messaging-domain';
import { createClient } from 'matrix-js-sdk';
import { decodeRecoveryKey } from 'matrix-js-sdk/lib/crypto-api/recovery-key';

import { KeyHolder, type RecoveryKeyDecoder } from './js-security';
import type { SdkClient } from './sdk';

type OpenedClient = { client: SdkClient; start: () => Promise<void>; decode: RecoveryKeyDecoder };
export type OpenClient = (session: AuthSession, holder: KeyHolder) => OpenedClient;

const INITIAL_SYNC_LIMIT = 20;

/** One client per account, no refresh token (we renew), crypto store in IndexedDB unless `persistent` is false. */
export const openSdkClient = (persistent: boolean): OpenClient => (session, holder) => {
  const client = createClient({
    baseUrl: session.serverUrl,
    accessToken: session.accessToken.reveal(),
    userId: session.userId,
    deviceId: session.deviceId,
    cryptoCallbacks: { getSecretStorageKey: holder.provide },
  });
  const start = async () => {
    await client.initRustCrypto({ useIndexedDB: persistent, cryptoDatabasePrefix: `offline:${session.userId}:${session.deviceId}` });
    await client.startClient({ lazyLoadMembers: true, initialSyncLimit: INITIAL_SYNC_LIMIT });
  };
  return { client: client as unknown as SdkClient, start, decode: decodeRecoveryKey };
};
