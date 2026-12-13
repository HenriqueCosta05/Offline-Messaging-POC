import { MessagingFailure, type MessagingEvent } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { FakeClient, FakeEvent } from '../testing/fake-sdk';
import { JsMessaging } from './js-messaging';

const ME = '@me:hq.local';
const ANA = '@ana:hq.local';

function setup(options: { onTokenRejected?: () => void } = {}) {
  const client = new FakeClient();
  const room = client.addRoom('!dm', 'Ana');
  const messaging = new JsMessaging(client, ME, { ready: Promise.resolve(), now: () => 5000, ...options });
  const events: MessagingEvent[] = [];
  messaging.subscribe((event) => events.push(event));
  return { client, room, messaging, events };
}

describe('listConversations', () => {
  it('lists joined rooms, direct per m.direct, newest first', async () => {
    const { client, room, messaging } = setup();
    client.direct = { [ANA]: ['!dm'] };
    room.add({ id: '$a', sender: ANA, ts: 100 });
    room.unread = 2;
    client.addRoom('!group', 'Crew').add({ id: '$g', sender: ANA, ts: 200 });
    client.addRoom('!invite').membership = 'invite';
    const list = await messaging.listConversations();
    expect(list.map((c) => [c.id, c.kind, c.unreadCount])).toEqual([['!group', 'group', 0], ['!dm', 'direct', 2]]);
    expect(list[1].lastMessage?.body).toBe('body $a');
  });
});

describe('listMessages', () => {
  const fill = (room: ReturnType<typeof setup>['room'], count: number) => {
    for (let i = 1; i <= count; i += 1) room.add({ id: `$${i}`, sender: ANA, ts: i });
  };

  it('returns newest first, older than the cursor', async () => {
    const { room, messaging } = setup();
    fill(room, 5);
    expect((await messaging.listMessages('!dm', { limit: 2 })).map((m) => m.id)).toEqual(['$5', '$4']);
    expect((await messaging.listMessages('!dm', { limit: 2, before: '$4' })).map((m) => m.id)).toEqual(['$3', '$2']);
    expect((await messaging.listMessages('!dm', { limit: 9, before: '$2' })).map((m) => m.id)).toEqual(['$1']);
  });

  it('pages backwards through /messages when the timeline is short', async () => {
    const { client, room, messaging } = setup();
    fill(room, 2);
    room.token = 'tok';
    room.older = [{ id: '$0', sender: ANA, ts: 0 }];
    const page = await messaging.listMessages('!dm', { limit: 5, before: '$2' });
    expect(client.scrolled).toBe(1);
    expect(page.map((m) => m.id)).toEqual(['$1', '$0']);
  });

  it('does not page for an unknown cursor or a complete timeline', async () => {
    const { client, room, messaging } = setup();
    fill(room, 2);
    room.token = 'tok';
    expect(await messaging.listMessages('!dm', { limit: 5, before: '$nope' })).toEqual([]);
    expect(client.scrolled).toBe(0);
  });

  it('rejects a room that is not joined', async () => {
    const { messaging } = setup();
    await expect(messaging.listMessages('!none', { limit: 1 })).rejects.toMatchObject({ code: 'conversation_not_found' });
  });
});

describe('sendMessage', () => {
  const draft = { conversationId: '!dm', senderId: ME, body: 'oi', clientId: 'c-1' };

  it('sends with the clientId as txnId and returns a sent message', async () => {
    const { client, messaging } = setup();
    const message = await messaging.sendMessage(draft);
    expect(client.sent).toEqual([{ roomId: '!dm', body: 'oi', txnId: 'c-1' }]);
    expect(message).toMatchObject({ id: '$sent-c-1', deliveryStatus: 'sent', clientId: 'c-1', sentAt: 5000, transport: 'relay' });
  });

  it('does not send again when the event is already in the timeline', async () => {
    const { client, room, messaging } = setup();
    room.add({ id: '$known', sender: ME, txnId: 'c-1' });
    expect((await messaging.sendMessage(draft)).id).toBe('$known');
    expect(client.sent).toHaveLength(0);
  });

  it('sends again when the only copy is a pending echo', async () => {
    const { client, room, messaging } = setup();
    room.add({ id: '~echo', sender: ME, txnId: 'c-1', status: 'sending' });
    await messaging.sendMessage(draft);
    expect(client.sent).toHaveLength(1);
  });

  it('fails with send_rejected and conversation_not_found', async () => {
    const { client, messaging } = setup();
    client.failSend = true;
    await expect(messaging.sendMessage(draft)).rejects.toEqual(new MessagingFailure('send_rejected'));
    await expect(messaging.sendMessage({ ...draft, conversationId: '!x' })).rejects.toEqual(new MessagingFailure('conversation_not_found'));
  });
});

describe('markRead', () => {
  it('sends the read receipt for the event', async () => {
    const { client, room, messaging } = setup();
    room.add({ id: '$1', sender: ANA });
    await messaging.markRead('!dm', '$1');
    expect(client.receipts).toEqual(['$1']);
  });

  it('rejects an unknown event and a failed request', async () => {
    const { client, room, messaging } = setup();
    room.add({ id: '$1', sender: ANA });
    await expect(messaging.markRead('!dm', '$zz')).rejects.toMatchObject({ code: 'read_rejected' });
    client.failReceipt = true;
    await expect(messaging.markRead('!dm', '$1')).rejects.toMatchObject({ code: 'read_rejected' });
  });
});

describe('live events', () => {
  it('emits a message and its conversation for a new event, not for history', () => {
    const { room, client, events } = setup();
    const event = room.add({ id: '$1', sender: ANA });
    client.emit('Room.timeline', event, room, false);
    client.emit('Room.timeline', event, room, true);
    client.emit('Room.timeline', event, undefined, false);
    expect(events.map((e) => e.type)).toEqual(['message_received', 'conversation_updated']);
  });

  it('ignores events of rooms that are not joined and events the app does not show', () => {
    const { room, client, events } = setup();
    client.emit('Room.timeline', room.add({ id: '$s', sender: ANA, type: 'm.room.member' }), room, false);
    room.membership = 'leave';
    client.emit('Room.timeline', room.add({ id: '$1', sender: ANA }), room, false);
    expect(events).toEqual([]);
  });

  it('emits the message again as undecryptable, then readable when keys arrive', async () => {
    const { room, client, messaging, events } = setup();
    const failed = room.add({ id: '$e', sender: ANA, type: 'm.room.encrypted', failedDecrypt: true });
    client.emit('Event.decrypted', failed);
    client.emit('Event.decrypted', new FakeEvent({ id: '$ghost', sender: ANA }, '!unknown'));
    expect(events[0]).toMatchObject({ type: 'message_received', message: { id: '$e', decryptionState: 'undecryptable' } });
    await messaging.retryUndecryptable();
    expect(client.decrypted).toEqual(['$e']);
    client.emit('Event.decrypted', new FakeEvent({ id: '$e', sender: ANA, body: 'segredo' }, '!dm'));
    expect(events.at(-2)).toMatchObject({ message: { body: 'segredo' } });
  });

  it('reports delivered once, when another member reads our message', () => {
    const { room, client, events } = setup();
    room.add({ id: '$mine', sender: ME, txnId: 'c-1' });
    room.add({ id: '$theirs', sender: ANA });
    room.receipts.set(ANA, '$theirs');
    client.emit('Room.receipt', {}, room);
    client.emit('Room.receipt', {}, room);
    const delivered = events.filter((e) => e.type === 'delivery_updated');
    expect(delivered).toEqual([{ type: 'delivery_updated', conversationId: '!dm', messageId: '$mine', clientId: 'c-1', status: 'delivered' }]);
    room.membership = 'leave';
    client.emit('Room.receipt', {}, room);
    expect(events.filter((e) => e.type === 'conversation_updated')).toHaveLength(2);
  });

  it('refreshes every conversation when m.direct changes', () => {
    const { client, events } = setup();
    client.emit('accountData', { getType: () => 'm.push_rules' });
    client.emit('accountData', { getType: () => 'm.direct' });
    expect(events.map((e) => e.type)).toEqual(['conversation_updated']);
  });
});

describe('connection', () => {
  it('starts reconnecting and follows the sync state', () => {
    const { client, messaging, events } = setup();
    expect(messaging.connectionStatus()).toBe('reconnecting');
    client.emit('sync', 'SYNCING', null, undefined);
    client.emit('sync', 'SYNCING', 'SYNCING', undefined);
    client.emit('sync', 'ERROR', 'SYNCING', { error: { errcode: 'M_LIMIT_EXCEEDED' } });
    expect(events).toEqual([
      { type: 'connection_changed', status: 'online' },
      { type: 'connection_changed', status: 'offline' },
    ]);
  });

  it('asks for a new token when the server rejects it', () => {
    const onTokenRejected = vi.fn();
    const { client } = setup({ onTokenRejected });
    client.emit('sync', 'ERROR', null, { error: { errcode: 'M_UNKNOWN_TOKEN' } });
    expect(onTokenRejected).toHaveBeenCalledOnce();
  });

  it('works without a token handler and without error data', () => {
    const { client, messaging } = setup();
    client.emit('sync', 'ERROR', null, { error: { errcode: 'M_UNKNOWN_TOKEN' } });
    client.emit('sync', 'ERROR', null, undefined);
    expect(messaging.connectionStatus()).toBe('offline');
  });
});

describe('detach', () => {
  it('stops listening to the client and to subscribers', () => {
    const { client, messaging, events } = setup();
    const before = client.handlerCount();
    messaging.detach();
    client.emit('sync', 'SYNCING', null, undefined);
    expect(client.handlerCount()).toBeLessThan(before);
    expect(events).toEqual([]);
  });

  it('unsubscribes one listener', () => {
    const { client, messaging } = setup();
    const seen = vi.fn();
    messaging.subscribe(seen)();
    client.emit('sync', 'SYNCING', null, undefined);
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('ready', () => {
  it('holds every call until the client is ready', async () => {
    const client = new FakeClient();
    client.addRoom('!dm');
    let open = () => {};
    const ready = new Promise<void>((resolve) => (open = resolve));
    const messaging = new JsMessaging(client, ME, { ready });
    const pending = messaging.listConversations();
    const early = vi.fn();
    void pending.then(early);
    await Promise.resolve();
    expect(early).not.toHaveBeenCalled();
    open();
    await expect(pending).resolves.toHaveLength(1);
  });
});
