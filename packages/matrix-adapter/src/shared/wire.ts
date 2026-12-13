/** What the mapping needs from a Matrix event or room. Each SDK adapter converts its own objects to these. */
type LocalEchoState = 'sending' | 'failed';

export type WireEvent = {
  eventId: string;
  roomId: string;
  sender: string;
  ts: number;
  type: string;
  msgtype: string | null;
  body: string | null;
  /** The txnId of our own send, present on the local echo and on its first sync echo. */
  txnId: string | null;
  echo: LocalEchoState | null;
  undecryptable: boolean;
};

export type WireRoom = {
  id: string;
  name: string;
  unread: number;
  /** Ids of the other joined members. */
  otherMembers: string[];
};

export type SyncStateName = 'PREPARED' | 'SYNCING' | 'CATCHUP' | 'RECONNECTING' | 'ERROR' | 'STOPPED';
