import type { SecurityStatus } from '@offline/messaging-domain';

import type { SyncStateName } from '../shared/wire';

/** One timeline entry. `uniqueId` survives the local echo becoming the synced event. */
export type NativeEvent = {
  uniqueId: string;
  /** Null while the event only exists locally. */
  eventId: string | null;
  sender: string;
  ts: number;
  kind: 'text' | 'undecryptable' | 'other';
  body: string | null;
  sendState: 'sending' | 'failed' | 'sent' | null;
  /** Megolm session of an undecryptable event, so decryption can be retried for just that session. */
  sessionId: string | null;
  /** The clientId we sent it with; null for events from anyone else. */
  clientId: string | null;
  /** Users whose read receipt sits on this event. */
  readBy: string[];
};

export type NativeRoom = {
  id: string;
  name: string;
  unread: number;
  isDirect: boolean;
  joined: boolean;
  /** Oldest first. */
  events: NativeEvent[];
  canPaginateBack: boolean;
};

export type NativeChange = { type: 'room'; roomId: string } | { type: 'sync'; state: SyncStateName } | { type: 'auth_error' };

export interface NativeEncryption {
  status(): Promise<SecurityStatus>;
  /** Creates backup and secret storage; resolves with the new recovery key. */
  enableRecovery(): Promise<string>;
  recover(recoveryKey: string): Promise<void>;
}

/** The slice of matrix-rust-sdk this adapter uses. The real client satisfies it (see real-client.ts); tests fake it. */
export interface NativeClient {
  readonly encryption: NativeEncryption;
  rooms(): NativeRoom[];
  room(roomId: string): NativeRoom | null;
  /** Queues the text in the room's send queue; the echo shows up as a room change carrying `clientId`. */
  sendText(roomId: string, body: string, clientId: string): Promise<void>;
  sendReadReceipt(roomId: string, eventId: string): Promise<void>;
  paginateBack(roomId: string, count: number): Promise<void>;
  retryDecryption(): Promise<void>;
  subscribe(listener: (change: NativeChange) => void): () => void;
  start(): Promise<void>;
  stop(): Promise<void>;
}
