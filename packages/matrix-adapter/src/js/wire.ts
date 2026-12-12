import { coveredByReceipts } from '../shared/mapping';
import type { WireEvent, WireRoom } from '../shared/wire';
import type { SdkEvent, SdkRoom } from './sdk';

const FAILED = new Set(['not_sent', 'cancelled']);

const echoOf = (status: string | null): WireEvent['echo'] => {
  if (status === null || status === 'sent') return null;
  return FAILED.has(status) ? 'failed' : 'sending';
};

const text = (value: unknown) => (typeof value === 'string' ? value : null);

export function eventToWire(event: SdkEvent): WireEvent {
  const content = event.getContent();
  return {
    eventId: event.getId() ?? '',
    roomId: event.getRoomId() ?? '',
    sender: event.getSender() ?? '',
    ts: event.getTs(),
    type: event.getType(),
    msgtype: text(content.msgtype),
    body: text(content.body),
    txnId: event.getTxnId() ?? null,
    echo: echoOf(event.status),
    undecryptable: event.isDecryptionFailure(),
  };
}

export function roomToWire(room: SdkRoom, selfId: string): WireRoom {
  const others = room.getJoinedMembers().map((member) => member.userId).filter((id) => id !== selfId);
  return { id: room.roomId, name: room.name, unread: room.getUnreadNotificationCount(), otherMembers: others };
}

/** Event ids covered by another member's `m.read`, so own messages up to there count as delivered. */
export function coveredIds(room: SdkRoom, selfId: string): Set<string> {
  const ordered = room.getLiveTimeline().getEvents().map((event) => event.getId() ?? '');
  const others = roomToWire(room, selfId).otherMembers;
  return coveredByReceipts(ordered, others.map((id) => room.getLastUnthreadedReceiptFor(id)?.eventId ?? null));
}
