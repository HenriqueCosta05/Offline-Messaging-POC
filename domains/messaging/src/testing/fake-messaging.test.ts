import { describe, expect, it, vi } from 'vitest';

import { FakeClock, FakeMessagingPort, PEER_ID, SELF_ID } from './fake-messaging';

const draft = (clientId: string) => ({ conversationId: 'conv-ana', senderId: SELF_ID, body: 'hi', clientId });

describe('FakeMessagingPort', () => {
  it('acts as the given account, defaulting to the fixture user', () => {
    expect(new FakeMessagingPort().selfId).toBe(SELF_ID);
    expect(new FakeMessagingPort('@lia:hq.local').selfId).toBe('@lia:hq.local');
  });

  it('lists seeded conversations', async () => {
    const port = new FakeMessagingPort();
    expect((await port.listConversations()).map((c) => c.id)).toEqual(['conv-ana', 'conv-crew']);
  });

  it('pages messages newest first with a before cursor', async () => {
    const port = new FakeMessagingPort();
    port.seedMessages('conv-ana', 5);
    const first = await port.listMessages('conv-ana', { limit: 2 });
    const second = await port.listMessages('conv-ana', { limit: 2, before: first[1].id });
    expect(first.map((m) => m.id)).toEqual(['conv-ana-5', 'conv-ana-4']);
    expect(second.map((m) => m.id)).toEqual(['conv-ana-3', 'conv-ana-2']);
    expect(first[0].senderId).toBe(PEER_ID);
  });

  it('sends once per clientId and uses the clock', async () => {
    const port = new FakeMessagingPort();
    port.clock.advance(5);
    const one = await port.sendMessage(draft('k1'));
    const again = await port.sendMessage(draft('k1'));
    expect(again).toBe(one);
    expect(one).toMatchObject({ deliveryStatus: 'sent', transport: 'relay', sentAt: port.clock.now() });
    expect(port.sent).toHaveLength(2);
  });

  it('marks sends pending and on the mesh transport by connection status', async () => {
    const port = new FakeMessagingPort();
    port.emit({ type: 'connection_changed', status: 'offline' });
    expect((await port.sendMessage(draft('k1'))).deliveryStatus).toBe('pending');
    port.emit({ type: 'connection_changed', status: 'mesh_only' });
    expect(await port.sendMessage(draft('k2'))).toMatchObject({ deliveryStatus: 'sent', transport: 'mesh' });
    expect(port.connectionStatus()).toBe('mesh_only');
  });

  it('fails the armed call once', async () => {
    const port = new FakeMessagingPort();
    port.failNext = new Error('boom');
    await expect(port.listConversations()).rejects.toThrow('boom');
    await expect(port.listConversations()).resolves.toHaveLength(2);
  });

  it('records reads and delivers events until unsubscribed', async () => {
    const port = new FakeMessagingPort();
    const listener = vi.fn();
    const off = port.subscribe(listener);
    port.emit({ type: 'connection_changed', status: 'online' });
    off();
    port.emit({ type: 'connection_changed', status: 'offline' });
    await port.markRead('conv-ana', 'm1');
    expect(listener).toHaveBeenCalledOnce();
    expect(port.listenerCount).toBe(0);
    expect(port.reads).toEqual([{ conversationId: 'conv-ana', upTo: 'm1' }]);
  });

  it('advances its clock', () => {
    const clock = new FakeClock(10);
    clock.advance(5);
    expect(clock.now()).toBe(15);
  });
});
