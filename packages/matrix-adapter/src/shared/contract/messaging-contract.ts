import { advanceDeliveryStatus, type DeliveryStatus, type MessageDraft, type MessagingEvent, type MessagingPort } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

/** What each adapter's test setup gives the shared scenarios: a port plus levers that act as the server and the peer. */
export type ContractHarness = {
  messaging: MessagingPort;
  conversationId: string;
  selfId: string;
  /** Everything the port emitted since it was built. */
  events: MessagingEvent[];
  /** The clientIds that reached the SDK, one entry per send call. */
  sentClientIds: () => string[];
  peerSends: (init: { id: string; body: string; ts: number }) => void;
  peerSendsUndecryptable: (id: string, ts: number) => void;
  keysArrive: (id: string, body: string) => void;
  /** The server echoes our send back; returns the event id it got. Calling it again is a stale re-sync. */
  serverAccepts: (clientId: string) => string;
  peerReads: (eventId: string) => void;
  syncState: (state: 'SYNCING' | 'ERROR') => void;
  destroy: () => Promise<void>;
  /** Sync stopped and the local store wiped. */
  isCleanedUp: () => boolean;
};

type Create = () => ContractHarness | Promise<ContractHarness>;

const page = (limit: number, before?: string) => ({ limit, ...(before ? { before } : {}) });

const draftOf = (harness: ContractHarness, clientId: string, body = 'oi'): MessageDraft => ({ conversationId: harness.conversationId, senderId: harness.selfId, body, clientId });

const statusesOf = (events: MessagingEvent[], clientId: string): DeliveryStatus[] =>
  events.flatMap((event) => {
    if (event.type === 'message_received' && event.message.clientId === clientId) return [event.message.deliveryStatus];
    if (event.type === 'delivery_updated' && event.clientId === clientId) return [event.status];
    return [];
  });

const neverGoesBack = (statuses: DeliveryStatus[]) => statuses.every((status, index) => index === 0 || advanceDeliveryStatus(statuses[index - 1], status) === status);

const sending = (create: Create) => {
  it('sends with the clientId and shows the synced echo as that same message, once', async () => {
    const h = await create();
    const sent = await h.messaging.sendMessage(draftOf(h, 'c-1'));
    expect(sent).toMatchObject({ clientId: 'c-1', body: 'oi', senderId: h.selfId });
    expect(['pending', 'sent']).toContain(sent.deliveryStatus);
    const eventId = h.serverAccepts('c-1');
    const list = await h.messaging.listMessages(h.conversationId, page(10));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: eventId, clientId: 'c-1', deliveryStatus: 'sent' });
  });

  it('sends one clientId once, however often and however fast it is asked', async () => {
    const h = await create();
    await Promise.all([h.messaging.sendMessage(draftOf(h, 'c-1')), h.messaging.sendMessage(draftOf(h, 'c-1'))]);
    const eventId = h.serverAccepts('c-1');
    const sends = h.sentClientIds().length;
    const again = await h.messaging.sendMessage(draftOf(h, 'c-1'));
    expect(new Set(h.sentClientIds())).toEqual(new Set(['c-1']));
    expect(h.sentClientIds()).toHaveLength(sends);
    expect(again.id).toBe(eventId);
  });

  it('rejects an unknown conversation with a MessagingFailure', async () => {
    const h = await create();
    await expect(h.messaging.listMessages('!nope', page(1))).rejects.toMatchObject({ code: 'conversation_not_found' });
    await expect(h.messaging.sendMessage({ ...draftOf(h, 'c-9'), conversationId: '!nope' })).rejects.toMatchObject({ code: 'conversation_not_found' });
  });
};

const reading = (create: Create) => {
  it('lists newest first and pages older messages by cursor', async () => {
    const h = await create();
    [1, 2, 3, 4].forEach((n) => h.peerSends({ id: `m${n}`, body: `b${n}`, ts: n }));
    const ids = async (limit: number, before?: string) => (await h.messaging.listMessages(h.conversationId, page(limit, before))).map((message) => message.id);
    expect(await ids(2)).toEqual(['m4', 'm3']);
    expect(await ids(2, 'm3')).toEqual(['m2', 'm1']);
    expect(await ids(9, 'm1')).toEqual([]);
    const [conversation] = await h.messaging.listConversations();
    expect(conversation.lastMessage?.id).toBe('m4');
  });

  it('shows a duplicated event once', async () => {
    const h = await create();
    h.peerSends({ id: 'm1', body: 'hi', ts: 1 });
    h.peerSends({ id: 'm1', body: 'hi', ts: 1 });
    expect(await h.messaging.listMessages(h.conversationId, page(10))).toHaveLength(1);
  });

  it('shows an undecryptable event as such, then as text once the keys arrive', async () => {
    const h = await create();
    h.peerSendsUndecryptable('u1', 5);
    const [locked] = await h.messaging.listMessages(h.conversationId, page(10));
    expect(locked).toMatchObject({ id: 'u1', body: '', decryptionState: 'undecryptable' });
    h.keysArrive('u1', 'secret');
    const [opened] = await h.messaging.listMessages(h.conversationId, page(10));
    expect(opened).toMatchObject({ id: 'u1', body: 'secret' });
    expect(opened).not.toHaveProperty('decryptionState');
    expect(h.events.filter((event) => event.type === 'message_received').at(-1)).toMatchObject({ message: { id: 'u1', body: 'secret' } });
  });
};

const delivery = (create: Create) => {
  it('never moves a delivery status backwards, even on a stale echo', async () => {
    const h = await create();
    await h.messaging.sendMessage(draftOf(h, 'c-1'));
    const eventId = h.serverAccepts('c-1');
    h.peerReads(eventId);
    h.serverAccepts('c-1');
    const statuses = statusesOf(h.events, 'c-1');
    expect(statuses.at(-1)).toBe('delivered');
    expect(neverGoesBack(statuses)).toBe(true);
    expect((await h.messaging.listMessages(h.conversationId, page(10)))[0].deliveryStatus).toBe('delivered');
  });

  it('reports delivered once, when the peer read the message', async () => {
    const h = await create();
    await h.messaging.sendMessage(draftOf(h, 'c-1'));
    const eventId = h.serverAccepts('c-1');
    h.peerReads(eventId);
    h.peerReads(eventId);
    const reports = h.events.filter((event) => event.type === 'delivery_updated');
    expect(reports).toEqual([{ type: 'delivery_updated', conversationId: h.conversationId, messageId: eventId, clientId: 'c-1', status: 'delivered' }]);
  });
};

const lifecycle = (create: Create) => {
  it('maps the sync state to the connection status', async () => {
    const h = await create();
    h.syncState('SYNCING');
    expect(h.messaging.connectionStatus()).toBe('online');
    h.syncState('ERROR');
    expect(h.messaging.connectionStatus()).toBe('offline');
    const changes = h.events.flatMap((event) => (event.type === 'connection_changed' ? [event.status] : []));
    expect(changes).toEqual(['online', 'offline']);
  });

  it('stops sync, wipes the store and goes silent on destroy', async () => {
    const h = await create();
    await h.messaging.listConversations();
    await h.destroy();
    expect(h.isCleanedUp()).toBe(true);
    const before = h.events.length;
    h.peerSends({ id: 'late', body: 'x', ts: 9 });
    h.syncState('SYNCING');
    expect(h.events).toHaveLength(before);
  });
};

/** The behaviour every MessagingPort adapter must show against its own fake SDK. */
export function describeMessagingContract(name: string, create: Create) {
  describe(`messaging contract: ${name}`, () => {
    sending(create);
    reading(create);
    delivery(create);
    lifecycle(create);
  });
}
