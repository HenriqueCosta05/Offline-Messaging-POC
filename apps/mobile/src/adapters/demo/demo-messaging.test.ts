import { MessagingFailure, type MessagingEvent } from '@offline/messaging-domain';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDemoMessaging, type DemoEnv } from '@/adapters/demo/demo-messaging';

const SELF = '@lia:hq.local';

function setup() {
  const queue: { at: number; task: () => void; live: boolean }[] = [];
  let time = 1_800_000_000_000;
  const env: DemoEnv = {
    now: () => time,
    schedule: (task, delay) => {
      const entry = { at: time + delay, task, live: true };
      queue.push(entry);
      return () => {
        entry.live = false;
      };
    },
  };
  const demo = createDemoMessaging(SELF, env);
  const events: MessagingEvent[] = [];
  demo.messaging.subscribe((event) => events.push(event));
  const advance = async (ms: number) => {
    time += ms;
    queue.filter((entry) => entry.live && entry.at <= time).forEach((entry) => {
      entry.live = false;
      entry.task();
    });
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const draft = (clientId: string) => ({ conversationId: 'conv-ana', senderId: SELF, body: 'oi', clientId });
  return { demo, events, advance, draft };
}

describe('demo messaging', () => {
  it('acts as the signed-in account and seeds conversations with previews and unread', async () => {
    const { demo } = setup();
    const list = await demo.messaging.listConversations();
    expect(demo.messaging.selfId).toBe(SELF);
    expect(list.map((c) => c.id)).toEqual(['conv-ana', 'conv-crew']);
    expect(list[0]).toMatchObject({ unreadCount: 2, lastMessage: { body: 'OK?' } });
  });

  it('forgets unread after markRead', async () => {
    const { demo } = setup();
    await demo.messaging.markRead('conv-ana', 'ana-4');
    expect((await demo.messaging.listConversations())[0].unreadCount).toBe(0);
  });

  it('delivers the sent message, then a peer reply with unread', async () => {
    const { demo, events, advance, draft } = setup();
    const sent = await demo.messaging.sendMessage(draft('k1'));
    expect(sent.deliveryStatus).toBe('sent');
    await advance(700);
    expect(events.at(-1)).toMatchObject({ type: 'delivery_updated', status: 'delivered', clientId: 'k1' });
    await advance(1000);
    expect(events.map((e) => e.type)).toContain('message_received');
    const update = events.find((e) => e.type === 'conversation_updated');
    expect(update).toMatchObject({ conversation: { unreadCount: 3 } });
  });

  it('answers once per message even when the send is repeated', async () => {
    const { demo, events, advance, draft } = setup();
    await demo.messaging.sendMessage(draft('k1'));
    await demo.messaging.sendMessage(draft('k1'));
    await advance(2000);
    expect(events.filter((e) => e.type === 'message_received')).toHaveLength(1);
  });

  it('fails only the next send when asked', async () => {
    const { demo, draft } = setup();
    demo.controls.failNextSend();
    await expect(demo.messaging.sendMessage(draft('k1'))).rejects.toBeInstanceOf(MessagingFailure);
    await expect(demo.messaging.sendMessage(draft('k1'))).resolves.toMatchObject({ clientId: 'k1' });
  });

  it('switches the connection and reports pending sends while offline', async () => {
    const { demo, draft } = setup();
    demo.controls.setConnection('offline');
    expect(demo.messaging.connectionStatus()).toBe('offline');
    expect((await demo.messaging.sendMessage(draft('k1'))).deliveryStatus).toBe('pending');
  });

  it('stops pending timers on dispose', async () => {
    const { demo, events, advance, draft } = setup();
    await demo.messaging.sendMessage(draft('k1'));
    demo.dispose();
    await advance(5000);
    expect(events).toEqual([]);
  });

  it('runs on real timers by default', async () => {
    vi.useFakeTimers();
    const demo = createDemoMessaging(SELF);
    const events: MessagingEvent[] = [];
    demo.messaging.subscribe((event) => events.push(event));
    await demo.messaging.sendMessage({ conversationId: 'conv-ana', senderId: SELF, body: 'oi', clientId: 'k1' });
    await vi.advanceTimersByTimeAsync(700);
    expect(events.at(-1)).toMatchObject({ status: 'delivered' });
    demo.dispose();
  });
});

afterEach(() => vi.useRealTimers());
