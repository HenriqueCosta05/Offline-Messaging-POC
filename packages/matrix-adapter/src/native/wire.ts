import { coveredByReceipts } from '../shared/mapping';
import type { WireEvent, WireRoom } from '../shared/wire';
import type { NativeEvent, NativeRoom } from './sdk';

const echoOf = (state: NativeEvent['sendState']): WireEvent['echo'] => (state === 'sending' || state === 'failed' ? state : null);

/** A local echo has no event id yet, so its uniqueId stands in until the sync echo arrives. */
export const idOf = (event: NativeEvent) => event.eventId ?? event.uniqueId;

export function nativeEventToWire(event: NativeEvent, roomId: string): WireEvent {
  return {
    eventId: idOf(event),
    roomId,
    sender: event.sender,
    ts: event.ts,
    type: 'm.room.message',
    msgtype: event.kind === 'text' ? 'm.text' : null,
    body: event.body,
    txnId: event.clientId,
    echo: echoOf(event.sendState),
    undecryptable: event.kind === 'undecryptable',
  };
}

export const nativeRoomToWire = (room: NativeRoom): WireRoom => ({ id: room.id, name: room.name, unread: room.unread, otherMembers: [] });

/** Event ids covered by another member's read receipt, so own messages up to there count as delivered. */
export function coveredIds(room: NativeRoom, selfId: string): Set<string> {
  const read = room.events.filter((event) => event.readBy.some((user) => user !== selfId)).map(idOf);
  return coveredByReceipts(room.events.map(idOf), read);
}
