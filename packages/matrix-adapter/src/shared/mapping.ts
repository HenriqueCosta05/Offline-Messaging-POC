import type { ConnectionStatus, Conversation, DeliveryStatus, Message } from '@offline/messaging-domain';

import type { SyncStateName, WireEvent, WireRoom } from './wire';

const TEXT_TYPES = new Set(['m.text', 'm.notice', 'm.emote']);
const EMPTY = '';

/** Spec: `m.direct` account data maps a user id to the rooms that are DMs with that user. */
export function directRoomIds(mDirect: Record<string, unknown> | undefined): Set<string> {
  const ids = Object.values(mDirect ?? {}).flatMap((rooms) => (Array.isArray(rooms) ? rooms : []));
  return new Set(ids.filter((id): id is string => typeof id === 'string'));
}

/** A room is a direct Conversation when `m.direct` lists it; otherwise a group. */
export const conversationKind = (roomId: string, direct: Set<string>) => (direct.has(roomId) ? 'direct' : 'group');

/** The clientId is the txnId we chose; events from other senders or devices fall back to the event id. */
export const clientIdOf = ({ txnId, eventId }: Pick<WireEvent, 'txnId' | 'eventId'>) => txnId ?? eventId;

/** Everything at or before the furthest receipt, as event ids. `ordered` is oldest first. */
export function coveredByReceipts(ordered: string[], receiptEventIds: Array<string | null>): Set<string> {
  const furthest = Math.max(-1, ...receiptEventIds.map((id) => (id ? ordered.indexOf(id) : -1)));
  return new Set(ordered.slice(0, furthest + 1));
}

type Delivery = { selfId: string; covered: Set<string> };

/** No Matrix delivery receipt exists: own events go pending, sent, then delivered once another member's `m.read` covers them. */
export function deliveryStatusOf(event: WireEvent, { selfId, covered }: Delivery): DeliveryStatus {
  if (event.sender !== selfId) return 'delivered';
  if (event.echo === 'failed') return 'failed';
  if (event.echo === 'sending') return 'pending';
  return covered.has(event.eventId) ? 'delivered' : 'sent';
}

/** Null for events the app does not show (state events, media, reactions, ...). */
export function toMessage(event: WireEvent, delivery: Delivery): Message | null {
  const readable = event.type === 'm.room.message' && event.msgtype !== null && TEXT_TYPES.has(event.msgtype);
  if (!readable && !event.undecryptable) return null;
  return {
    id: event.eventId,
    conversationId: event.roomId,
    senderId: event.sender,
    body: event.undecryptable ? EMPTY : (event.body ?? EMPTY),
    sentAt: event.ts,
    deliveryStatus: deliveryStatusOf(event, delivery),
    clientId: clientIdOf(event),
    transport: 'relay',
    ...(event.undecryptable ? { decryptionState: 'undecryptable' as const } : {}),
  };
}

export function toConversation(room: WireRoom, direct: Set<string>, last: Message | undefined, now: number): Conversation {
  return {
    id: room.id,
    title: room.name,
    kind: conversationKind(room.id, direct),
    ...(last ? { lastMessage: last } : {}),
    unreadCount: room.unread,
    updatedAt: last?.sentAt ?? now,
  };
}

const CONNECTION: Record<SyncStateName, ConnectionStatus> = {
  PREPARED: 'online',
  SYNCING: 'online',
  CATCHUP: 'reconnecting',
  RECONNECTING: 'reconnecting',
  ERROR: 'offline',
  STOPPED: 'offline',
};

/** Classic `/sync` states to the domain status; an unknown state counts as offline. */
export const connectionFor = (state: string | null): ConnectionStatus => CONNECTION[state as SyncStateName] ?? 'offline';
