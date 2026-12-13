import { describe, expect, it } from 'vitest';

import { clientIdOf, connectionFor, conversationKind, coveredByReceipts, deliveryStatusOf, directRoomIds, toConversation, toMessage } from './mapping';
import type { WireEvent, WireRoom } from './wire';

const ME = '@me:hq.local';
const event = (extra: Partial<WireEvent> = {}): WireEvent => ({
  eventId: '$1',
  roomId: '!r:hq.local',
  sender: ME,
  ts: 10,
  type: 'm.room.message',
  msgtype: 'm.text',
  body: 'oi',
  txnId: null,
  echo: null,
  undecryptable: false,
  ...extra,
});
const none = new Set<string>();

describe('directRoomIds / conversationKind', () => {
  it('reads m.direct and ignores malformed entries', () => {
    const direct = directRoomIds({ '@ana:hq.local': ['!a', 7], '@bia:hq.local': 'bad' });
    expect([...direct]).toEqual(['!a']);
    expect(directRoomIds(undefined).size).toBe(0);
  });
  it('is direct only when listed', () => {
    expect(conversationKind('!a', new Set(['!a']))).toBe('direct');
    expect(conversationKind('!b', new Set(['!a']))).toBe('group');
  });
});

describe('clientIdOf', () => {
  it('uses the txnId of our own send, else the event id', () => {
    expect(clientIdOf({ txnId: 'c-1', eventId: '$1' })).toBe('c-1');
    expect(clientIdOf({ txnId: null, eventId: '$1' })).toBe('$1');
  });
});

describe('coveredByReceipts', () => {
  it('covers everything up to the furthest receipt', () => {
    expect([...coveredByReceipts(['a', 'b', 'c', 'd'], ['b', 'c'])]).toEqual(['a', 'b', 'c']);
  });
  it('covers nothing without a known receipt', () => {
    expect(coveredByReceipts(['a'], [null, 'zzz']).size).toBe(0);
    expect(coveredByReceipts(['a'], []).size).toBe(0);
  });
});

describe('deliveryStatusOf', () => {
  it('maps the local echo to pending or failed', () => {
    expect(deliveryStatusOf(event({ echo: 'sending' }), { selfId: ME, covered: none })).toBe('pending');
    expect(deliveryStatusOf(event({ echo: 'failed' }), { selfId: ME, covered: none })).toBe('failed');
  });
  it('is sent once the server gave an event id, never delivered without a read receipt', () => {
    expect(deliveryStatusOf(event(), { selfId: ME, covered: none })).toBe('sent');
  });
  it('is delivered when another member read up to it', () => {
    expect(deliveryStatusOf(event(), { selfId: ME, covered: new Set(['$1']) })).toBe('delivered');
  });
  it('is delivered for messages from others', () => {
    expect(deliveryStatusOf(event({ sender: '@ana:hq.local' }), { selfId: ME, covered: none })).toBe('delivered');
  });
});

describe('toMessage', () => {
  const delivery = { selfId: ME, covered: none };
  it('maps a text event, keeping the txnId as clientId', () => {
    expect(toMessage(event({ txnId: 'c-9' }), delivery)).toEqual({
      id: '$1',
      conversationId: '!r:hq.local',
      senderId: ME,
      body: 'oi',
      sentAt: 10,
      deliveryStatus: 'sent',
      clientId: 'c-9',
      transport: 'relay',
    });
  });
  it('shows notices and emotes as text', () => {
    expect(toMessage(event({ msgtype: 'm.notice' }), delivery)?.body).toBe('oi');
    expect(toMessage(event({ msgtype: 'm.emote', body: null }), delivery)?.body).toBe('');
  });
  it('skips what the app does not show', () => {
    expect(toMessage(event({ type: 'm.room.member', msgtype: null }), delivery)).toBeNull();
    expect(toMessage(event({ msgtype: 'm.image' }), delivery)).toBeNull();
    expect(toMessage(event({ type: 'm.room.encrypted', msgtype: null }), delivery)).toBeNull();
  });
  it('marks an event that cannot be decrypted, without a body', () => {
    const message = toMessage(event({ type: 'm.room.encrypted', msgtype: null, body: null, undecryptable: true }), delivery);
    expect(message).toMatchObject({ body: '', decryptionState: 'undecryptable' });
  });
});

describe('toConversation', () => {
  const room: WireRoom = { id: '!r', name: 'Ana', unread: 3, otherMembers: ['@ana:hq.local'] };
  it('uses the last message time, or now without messages', () => {
    const last = toMessage(event(), { selfId: ME, covered: none }) ?? undefined;
    expect(toConversation(room, new Set(['!r']), last, 99)).toMatchObject({ kind: 'direct', unreadCount: 3, updatedAt: 10, lastMessage: last });
    expect(toConversation(room, none, undefined, 99)).toMatchObject({ kind: 'group', updatedAt: 99 });
  });
});

describe('connectionFor', () => {
  it.each([
    ['SYNCING', 'online'],
    ['PREPARED', 'online'],
    ['CATCHUP', 'reconnecting'],
    ['RECONNECTING', 'reconnecting'],
    ['ERROR', 'offline'],
    ['STOPPED', 'offline'],
    ['SOMETHING_NEW', 'offline'],
    [null, 'offline'],
  ] as const)('%s is %s', (state, expected) => {
    expect(connectionFor(state)).toBe(expected);
  });
});
