import {
  BackupState,
  EncryptedMessage_Tags,
  EventOrTransactionId_Tags,
  EventSendState_Tags,
  MessageType_Tags,
  MsgLikeKind_Tags,
  SyncServiceState,
  TimelineDiff_Tags,
  TimelineItemContent_Tags,
  VerificationState,
  type EventTimelineItem,
  type TimelineDiff,
  type TimelineItemLike,
} from '@unomed/react-native-matrix-sdk';
import type { SecurityStatus } from '@offline/messaging-domain';

import type { SyncStateName } from '../shared/wire';
import type { NativeEvent } from './sdk';
import type { TimelineOp } from './timeline-store';

type Body = Pick<NativeEvent, 'kind' | 'body' | 'sessionId'>;

const TEXTUAL = new Set<string>([MessageType_Tags.Text, MessageType_Tags.Notice, MessageType_Tags.Emote]);
const OTHER: Body = { kind: 'other', body: null, sessionId: null };

function bodyOf(event: EventTimelineItem): Body {
  const { content } = event;
  if (content.tag !== TimelineItemContent_Tags.MsgLike) return OTHER;
  const { kind } = content.inner.content;
  if (kind.tag === MsgLikeKind_Tags.UnableToDecrypt) {
    const { msg } = kind.inner;
    return { kind: 'undecryptable', body: null, sessionId: msg.tag === EncryptedMessage_Tags.MegolmV1AesSha2 ? msg.inner.sessionId : null };
  }
  if (kind.tag !== MsgLikeKind_Tags.Message) return OTHER;
  const message = kind.inner.content;
  return TEXTUAL.has(message.msgType.tag) ? { kind: 'text', body: message.body, sessionId: null } : OTHER;
}

const eventIdOf = ({ eventOrTransactionId: id }: EventTimelineItem) => (id.tag === EventOrTransactionId_Tags.EventId ? id.inner.eventId : null);

function sendStateOf({ localSendState: state }: EventTimelineItem): NativeEvent['sendState'] {
  if (!state) return null;
  if (state.tag === EventSendState_Tags.SendingFailed) return 'failed';
  return state.tag === EventSendState_Tags.Sent ? 'sent' : 'sending';
}

/** Null for virtual items (day dividers, read marker): they hold an index but are no message. */
export function toNativeEvent(item: TimelineItemLike): NativeEvent | null {
  const event = item.asEvent();
  if (!event) return null;
  return {
    uniqueId: item.uniqueId().id,
    eventId: eventIdOf(event),
    sender: event.sender,
    ts: Number(event.timestamp),
    sendState: sendStateOf(event),
    clientId: null,
    readBy: [...event.readReceipts.keys()],
    ...bodyOf(event),
  };
}

const items = (values: TimelineItemLike[]) => values.map(toNativeEvent);

type Diffs = { [K in TimelineDiff_Tags]: (diff: Extract<TimelineDiff, { tag: K }>) => TimelineOp };

const DIFFS: Diffs = {
  [TimelineDiff_Tags.Append]: ({ inner }) => ({ kind: 'append', items: items(inner.values) }),
  [TimelineDiff_Tags.Reset]: ({ inner }) => ({ kind: 'reset', items: items(inner.values) }),
  [TimelineDiff_Tags.PushFront]: ({ inner }) => ({ kind: 'pushFront', item: toNativeEvent(inner.value) }),
  [TimelineDiff_Tags.PushBack]: ({ inner }) => ({ kind: 'pushBack', item: toNativeEvent(inner.value) }),
  [TimelineDiff_Tags.Insert]: ({ inner }) => ({ kind: 'insert', index: inner.index, item: toNativeEvent(inner.value) }),
  [TimelineDiff_Tags.Set]: ({ inner }) => ({ kind: 'set', index: inner.index, item: toNativeEvent(inner.value) }),
  [TimelineDiff_Tags.Remove]: ({ inner }) => ({ kind: 'remove', index: inner.index }),
  [TimelineDiff_Tags.Truncate]: ({ inner }) => ({ kind: 'truncate', length: inner.length }),
  [TimelineDiff_Tags.PopFront]: () => ({ kind: 'popFront' }),
  [TimelineDiff_Tags.PopBack]: () => ({ kind: 'popBack' }),
  [TimelineDiff_Tags.Clear]: () => ({ kind: 'clear' }),
};

export const toOp = (diff: TimelineDiff): TimelineOp => (DIFFS[diff.tag] as (value: TimelineDiff) => TimelineOp)(diff);

const SYNC: Record<SyncServiceState, SyncStateName> = {
  [SyncServiceState.Idle]: 'STOPPED',
  [SyncServiceState.Running]: 'SYNCING',
  [SyncServiceState.Terminated]: 'STOPPED',
  [SyncServiceState.Error]: 'ERROR',
  [SyncServiceState.Offline]: 'RECONNECTING',
};

export const syncStateOf = (state: SyncServiceState): SyncStateName => SYNC[state];

export const securityStatusOf = (verification: VerificationState, backup: BackupState): SecurityStatus => ({
  encryptionReady: verification !== VerificationState.Unknown,
  deviceVerified: verification === VerificationState.Verified,
  backupEnabled: backup === BackupState.Enabled,
});
