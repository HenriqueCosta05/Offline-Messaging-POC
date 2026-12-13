import { MessagingFailure, type MessagingEvent } from '@offline/messaging-domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSockets } from './fake-socket';
import { createMeshMessaging } from './mesh-messaging';

const SELF = '@lia:hq.local';
const PEER = 'off1peeraddress1';
const OTHER = 'off1peeraddress2';

function setup() {
  const fake = fakeSockets();
  let time = 1_000;
  const onProtocolError = vi.fn();
  const mesh = createMeshMessaging({ url: 'ws://bridge', selfId: SELF, createSocket: fake.create, clock: () => time++, onProtocolError });
  const events: MessagingEvent[] = [];
  mesh.messaging.subscribe((event) => events.push(event));
  const draft = (clientId: string, body = 'oi', conversationId = PEER) => ({ conversationId, senderId: SELF, body, clientId });
  const found = (id: string, ts = 1) => fake.last().receive({ type: 'neighbor_discovered', id, transport: 'ble' }) ?? ts;
  const incoming = (id: string, ts: number, from = PEER) => fake.last().receive({ type: 'message_received', id, from, content: `b-${id}`, ts });
  return { ...mesh, ...fake, events, draft, found, incoming, onProtocolError, port: mesh.messaging };
}

const statuses = (events: MessagingEvent[], clientId: string) =>
  events.flatMap((event) => (event.type === 'delivery_updated' && event.clientId === clientId ? [event.status] : []));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('connection', () => {
  it('maps the socket to the connection status and tells the listeners', () => {
    const s = setup();
    expect(s.port.selfId).toBe(SELF);
    expect(s.port.connectionStatus()).toBe('reconnecting');
    s.last().open();
    s.last().drop();
    s.dispose();
    const changes = s.events.flatMap((event) => (event.type === 'connection_changed' ? [event.status] : []));
    expect(changes).toEqual(['mesh_only', 'reconnecting']);
    expect(s.port.connectionStatus()).toBe('offline');
  });

  it('goes silent after dispose and stops reconnecting', () => {
    const s = setup();
    s.last().open();
    const seen = s.events.length;
    s.dispose();
    s.last().receive({ type: 'neighbor_discovered', id: PEER, transport: 'ble' });
    vi.advanceTimersByTime(60_000);
    expect(s.events).toHaveLength(seen);
    expect(s.sockets).toHaveLength(1);
  });

  it('stops notifying a listener that unsubscribed', () => {
    const s = setup();
    const listener = vi.fn();
    s.port.subscribe(listener)();
    s.last().open();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('conversations', () => {
  it('shows a discovered neighbor as a direct conversation, once', async () => {
    const s = setup();
    s.last().open();
    s.found(PEER);
    s.found(PEER);
    const conversations = await s.port.listConversations();
    expect(conversations).toEqual([{ id: PEER, title: PEER, kind: 'direct', unreadCount: 0, updatedAt: expect.any(Number) }]);
    expect(s.events.filter((event) => event.type === 'conversation_updated')).toHaveLength(1);
  });

  it('keeps the conversation when the neighbor is lost', async () => {
    const s = setup();
    s.found(PEER);
    s.last().receive({ type: 'neighbor_lost', id: PEER });
    expect(await s.port.listConversations()).toHaveLength(1);
  });

  it('ignores malformed frames and the identity frame', async () => {
    const s = setup();
    s.last().receive('garbage');
    s.last().receive({ type: 'identity', address: 'off1selfaddress1' });
    expect(await s.port.listConversations()).toEqual([]);
    expect(s.events).toEqual([]);
  });

  it('lists the most recently active conversation first', async () => {
    const s = setup();
    s.found(PEER);
    s.found(OTHER);
    s.incoming('m1', 5_000, PEER);
    expect((await s.port.listConversations()).map((c) => c.id)).toEqual([PEER, OTHER]);
  });

  it('rejects an unknown conversation with a MessagingFailure', async () => {
    const s = setup();
    await expect(s.port.listMessages('off1nobody0000', { limit: 1 })).rejects.toEqual(new MessagingFailure('conversation_not_found'));
    await expect(s.port.sendMessage(s.draft('c-1', 'x', 'off1nobody0000'))).rejects.toMatchObject({ code: 'conversation_not_found' });
    await expect(s.port.markRead('off1nobody0000', 'm')).rejects.toMatchObject({ code: 'conversation_not_found' });
  });
});

describe('receiving', () => {
  it('creates the conversation for an unknown sender and delivers the message once', async () => {
    const s = setup();
    s.incoming('m1', 10);
    s.incoming('m1', 10);
    const [message] = await s.port.listMessages(PEER, { limit: 10 });
    expect(message).toEqual({ id: 'm1', conversationId: PEER, senderId: PEER, body: 'b-m1', sentAt: 10, deliveryStatus: 'delivered', clientId: 'm1', transport: 'mesh' });
    expect(s.events.filter((event) => event.type === 'message_received')).toHaveLength(1);
    expect((await s.port.listConversations())[0]).toMatchObject({ unreadCount: 1, lastMessage: { id: 'm1' }, updatedAt: 10 });
  });

  it('lists newest first and pages older messages by cursor', async () => {
    const s = setup();
    [1, 2, 3, 4].forEach((n) => s.incoming(`m${n}`, n));
    const ids = async (limit: number, before?: string) => (await s.port.listMessages(PEER, { limit, ...(before ? { before } : {}) })).map((m) => m.id);
    expect(await ids(2)).toEqual(['m4', 'm3']);
    expect(await ids(2, 'm3')).toEqual(['m2', 'm1']);
    expect(await ids(9, 'm1')).toEqual([]);
    expect(await ids(9, 'unknown')).toEqual([]);
  });

  it('orders a late message by its sent time', async () => {
    const s = setup();
    s.incoming('m2', 20);
    s.incoming('m1', 10);
    expect((await s.port.listMessages(PEER, { limit: 9 })).map((m) => m.id)).toEqual(['m2', 'm1']);
  });

  it('marks read up to a message and counts what arrived after it', async () => {
    const s = setup();
    [1, 2, 3].forEach((n) => s.incoming(`m${n}`, n));
    await s.port.markRead(PEER, 'm2');
    expect((await s.port.listConversations())[0].unreadCount).toBe(1);
    expect(s.events.at(-1)).toMatchObject({ type: 'conversation_updated', conversation: { unreadCount: 1 } });
    await expect(s.port.markRead(PEER, 'missing')).rejects.toMatchObject({ code: 'read_rejected' });
  });

  it('does not count our own messages as unread', async () => {
    const s = setup();
    s.found(PEER);
    s.incoming('m1', 1);
    await s.port.sendMessage(s.draft('c-1'));
    await s.port.markRead(PEER, 'm1');
    expect((await s.port.listConversations())[0].unreadCount).toBe(0);
  });
});

describe('sending', () => {
  it('queues while the bridge is down, then sends oldest first on connect', async () => {
    const s = setup();
    s.found(PEER);
    const sent = await s.port.sendMessage(s.draft('c-1', 'um'));
    await s.port.sendMessage(s.draft('c-2', 'dois'));
    expect(sent).toMatchObject({ id: 'c-1', clientId: 'c-1', senderId: SELF, transport: 'mesh', deliveryStatus: 'pending' });
    expect(s.last().sent).toEqual([]);
    s.last().open();
    expect(s.last().sent).toEqual([
      { type: 'send_message', id: 'c-1', to: PEER, content: 'um' },
      { type: 'send_message', id: 'c-2', to: PEER, content: 'dois' },
    ]);
    expect(statuses(s.events, 'c-1')).toEqual(['sent']);
    expect((await s.port.listMessages(PEER, { limit: 9 })).map((m) => m.deliveryStatus)).toEqual(['sent', 'sent']);
  });

  it('sends at once when the bridge is up, and returns the sent message', async () => {
    const s = setup();
    s.last().open();
    s.found(PEER);
    const sent = await s.port.sendMessage(s.draft('c-1'));
    expect(sent.deliveryStatus).toBe('sent');
    expect(s.last().sent).toHaveLength(1);
  });

  it('sends one clientId once, however often and however fast it is asked', async () => {
    const s = setup();
    s.last().open();
    s.found(PEER);
    const [first, second] = await Promise.all([s.port.sendMessage(s.draft('c-1')), s.port.sendMessage(s.draft('c-1'))]);
    const again = await s.port.sendMessage(s.draft('c-1'));
    expect(s.last().sent).toHaveLength(1);
    expect([second.id, again.id]).toEqual([first.id, first.id]);
    expect(await s.port.listMessages(PEER, { limit: 9 })).toHaveLength(1);
  });

  it('resends a message the bridge never got after a reconnect', async () => {
    const s = setup();
    s.found(PEER);
    await s.port.sendMessage(s.draft('c-1'));
    s.last().open();
    s.last().drop();
    await s.port.sendMessage(s.draft('c-2'));
    vi.advanceTimersByTime(500);
    s.last().open();
    expect(s.last().sent).toEqual([{ type: 'send_message', id: 'c-2', to: PEER, content: 'oi' }]);
  });
});

describe('delivery status', () => {
  const sentMessage = async () => {
    const s = setup();
    s.last().open();
    s.found(PEER);
    await s.port.sendMessage(s.draft('c-1'));
    return s;
  };
  const status = (s: Awaited<ReturnType<typeof sentMessage>>, value: string) => s.last().receive({ type: 'delivery_status', id: 'c-1', status: value });

  it('moves a message to delivered, and never back', async () => {
    const s = await sentMessage();
    status(s, 'delivered');
    status(s, 'pending');
    status(s, 'failed');
    status(s, 'delivered');
    expect(statuses(s.events, 'c-1')).toEqual(['sent', 'delivered']);
    expect((await s.port.listMessages(PEER, { limit: 9 }))[0].deliveryStatus).toBe('delivered');
  });

  it('marks a message failed even after it was handed to the bridge', async () => {
    const s = await sentMessage();
    status(s, 'failed');
    expect(statuses(s.events, 'c-1')).toEqual(['sent', 'failed']);
  });

  it('ignores a status for a message it does not know', async () => {
    const s = await sentMessage();
    s.last().receive({ type: 'delivery_status', id: 'ghost', status: 'delivered' });
    expect(statuses(s.events, 'ghost')).toEqual([]);
  });
});

describe('bridge errors', () => {
  const toUsername = async () => {
    const s = setup();
    s.last().open();
    s.last().receive({ type: 'message_received', id: 'm1', from: 'echo-bot', content: 'hi', ts: 1 });
    await s.port.sendMessage(s.draft('c-1', 'a', 'echo-bot'));
    await s.port.sendMessage(s.draft('c-2', 'b', 'echo-bot'));
    return s;
  };

  it('fails the oldest sent message to a non-address on invalid_recipient', async () => {
    const s = await toUsername();
    s.last().receive({ type: 'error', code: 'invalid_recipient', message: "'to' must be an off1... address" });
    expect(statuses(s.events, 'c-1')).toEqual(['sent', 'failed']);
    expect(statuses(s.events, 'c-2')).toEqual(['sent']);
    expect(s.onProtocolError).not.toHaveBeenCalled();
  });

  it('reports an error no message can be blamed for', async () => {
    const s = setup();
    s.found(PEER);
    s.last().receive({ type: 'error', code: 'invalid_recipient', message: 'nobody to blame' });
    s.last().receive({ type: 'error', code: 'send_failed', message: 'sdk down' });
    expect(s.onProtocolError.mock.calls).toEqual([
      ['invalid_recipient', 'nobody to blame'],
      ['send_failed', 'sdk down'],
    ]);
  });

  it('does not need an error handler', () => {
    const fake = fakeSockets();
    const { dispose } = createMeshMessaging({ url: 'ws://b', selfId: SELF, createSocket: fake.create });
    expect(() => fake.last().receive({ type: 'error', code: 'x', message: 'y' })).not.toThrow();
    dispose();
  });
});
