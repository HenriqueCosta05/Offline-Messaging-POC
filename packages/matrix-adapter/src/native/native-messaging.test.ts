import type { MessagingEvent } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { eventOf, FakeNativeClient, PEER, SELF } from '../testing/fake-native';
import { NativeMessaging } from './native-messaging';

const ROOM = '!dm';

async function setup(options: { onAuthError?: () => void } = {}, room: Parameters<FakeNativeClient['addRoom']>[1] = {}) {
  const client = new FakeNativeClient();
  client.addRoom(ROOM, room);
  const messaging = new NativeMessaging(SELF, Promise.resolve(client), { now: () => 5000, ...options });
  const events: MessagingEvent[] = [];
  messaging.subscribe((event) => events.push(event));
  await messaging.listConversations();
  return { client, messaging, events };
}

const draft = { conversationId: ROOM, senderId: SELF, body: 'oi', clientId: 'c-1' };

describe('listConversations', () => {
  it('lists joined rooms newest first, direct per room, with the last message', async () => {
    const { client, messaging } = await setup();
    client.push(ROOM, eventOf({ uniqueId: 'a', ts: 100 }));
    client.addRoom('!group', { name: 'Crew', isDirect: false, unread: 2 });
    client.push('!group', eventOf({ uniqueId: 'g', ts: 200 }));
    client.addRoom('!invite', { joined: false });
    const list = await messaging.listConversations();
    expect(list.map((c) => [c.id, c.kind, c.unreadCount])).toEqual([['!group', 'group', 2], [ROOM, 'direct', 0]]);
    expect(list[1].lastMessage?.body).toBe('body a');
  });
});

describe('listMessages', () => {
  it('pages backwards when the timeline is short', async () => {
    const { client, messaging } = await setup({}, { canPaginateBack: true });
    client.push(ROOM, eventOf({ uniqueId: '$2', ts: 2 }));
    client.older = [{ uniqueId: '$1', ts: 1 }];
    const page = await messaging.listMessages(ROOM, { limit: 5, before: '$2' });
    expect(client.paginated).toEqual([5]);
    expect(page.map((m) => m.id)).toEqual(['$1']);
  });

  it('does not page a room that is not joined or does not exist', async () => {
    const { client, messaging } = await setup();
    client.addRoom('!left', { joined: false });
    await expect(messaging.listMessages('!left', { limit: 1 })).rejects.toMatchObject({ code: 'conversation_not_found' });
    await expect(messaging.listMessages('!none', { limit: 1 })).rejects.toMatchObject({ code: 'conversation_not_found' });
  });
});

describe('sendMessage', () => {
  it('queues the text with the clientId and returns the pending echo', async () => {
    const { client, messaging } = await setup();
    const message = await messaging.sendMessage(draft);
    expect(client.sent).toEqual([{ roomId: ROOM, body: 'oi', clientId: 'c-1' }]);
    expect(message).toMatchObject({ clientId: 'c-1', deliveryStatus: 'pending', senderId: SELF });
  });

  it('answers from the draft when the echo is not in the timeline yet', async () => {
    const { client, messaging } = await setup();
    client.sendText = async () => {};
    expect(await messaging.sendMessage(draft)).toEqual({ ...draft, id: 'c-1', sentAt: 5000, deliveryStatus: 'pending', transport: 'relay' });
  });

  it('turns an SDK failure into send_rejected and forgets the in-flight send', async () => {
    const { client, messaging } = await setup();
    client.failSend = true;
    await expect(messaging.sendMessage(draft)).rejects.toMatchObject({ code: 'send_rejected' });
    client.failSend = false;
    await expect(messaging.sendMessage(draft)).resolves.toMatchObject({ clientId: 'c-1' });
  });

  it('sends again when the earlier attempt failed', async () => {
    const { client, messaging } = await setup();
    await messaging.sendMessage(draft);
    client.replace(ROOM, client.room(ROOM)?.events[0].uniqueId ?? '', { sendState: 'failed' });
    await messaging.sendMessage(draft);
    expect(client.sent).toHaveLength(2);
  });
});

describe('markRead', () => {
  it('sends a read receipt for a synced message', async () => {
    const { client, messaging } = await setup();
    client.push(ROOM, eventOf({ uniqueId: 'u1', eventId: '$1' }));
    await messaging.markRead(ROOM, '$1');
    expect(client.receipts).toEqual(['$1']);
  });

  it('rejects an unknown or unsynced message and an SDK failure', async () => {
    const { client, messaging } = await setup();
    client.push(ROOM, eventOf({ uniqueId: 'u1', eventId: '$1' }));
    await expect(messaging.markRead(ROOM, '$nope')).rejects.toMatchObject({ code: 'read_rejected' });
    client.failReceipt = true;
    await expect(messaging.markRead(ROOM, '$1')).rejects.toMatchObject({ code: 'read_rejected' });
  });
});

describe('changes', () => {
  it('announces a new message and its conversation, and a changed one again, but not an unchanged one', async () => {
    const { client, events } = await setup();
    client.push(ROOM, eventOf({ uniqueId: 'a' }));
    client.emit({ type: 'room', roomId: ROOM });
    expect(events.map((event) => event.type)).toEqual(['message_received', 'conversation_updated', 'conversation_updated']);
    client.replace(ROOM, 'a', { body: 'edited' });
    expect(events.filter((event) => event.type === 'message_received')).toHaveLength(2);
  });

  it('ignores rooms that are not joined or unknown', async () => {
    const { client, events } = await setup();
    client.addRoom('!left', { joined: false });
    client.push('!left', eventOf({ uniqueId: 'a' }));
    client.emit({ type: 'room', roomId: '!unknown' });
    expect(events).toEqual([]);
  });

  it('reports a rejected token through the callback', async () => {
    const onAuthError = vi.fn();
    const { client } = await setup({ onAuthError });
    client.emit({ type: 'auth_error' });
    expect(onAuthError).toHaveBeenCalledOnce();
  });

  it('retries decryption through the client', async () => {
    const { client, messaging } = await setup();
    await messaging.retryUndecryptable();
    expect(client.decryptionRetries).toBe(1);
  });
});

describe('use and detach', () => {
  it('moves to a new client, dropping the old subscription and keeping listeners', async () => {
    const { client, messaging, events } = await setup();
    await messaging.listConversations();
    const next = new FakeNativeClient();
    next.addRoom(ROOM);
    messaging.use(Promise.resolve(next));
    await messaging.listConversations();
    expect(client.listenerCount()).toBe(0);
    next.push(ROOM, eventOf({ uniqueId: 'n', sender: PEER }));
    expect(events.some((event) => event.type === 'message_received')).toBe(true);
  });

  it('ignores a client that resolves after it was replaced', async () => {
    const { messaging } = await setup();
    let late: (client: FakeNativeClient) => void = () => {};
    const slow = new FakeNativeClient();
    messaging.use(new Promise((resolve) => (late = resolve)));
    messaging.use(Promise.resolve(new FakeNativeClient()));
    late(slow);
    await Promise.resolve();
    expect(slow.listenerCount()).toBe(0);
  });

  it('fails port calls, not the process, when the client cannot open', async () => {
    const messaging = new NativeMessaging(SELF, Promise.reject(new Error('no store')));
    await expect(messaging.listConversations()).rejects.toThrow('no store');
  });

  it('detach drops the subscription and every listener', async () => {
    const { client, messaging, events } = await setup();
    await messaging.listConversations();
    messaging.detach();
    client.push(ROOM, eventOf({ uniqueId: 'late' }));
    expect(client.listenerCount()).toBe(0);
    expect(events).toEqual([]);
  });
});
