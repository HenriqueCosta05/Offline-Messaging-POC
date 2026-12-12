import type { Message } from '@offline/messaging-domain';
import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setup } from './test/harness';
import { useMessages } from './use-messages';
import { useSendMessage } from './use-send-message';

afterEach(cleanup);

const chat = () => ({ messages: { ...useMessages('conv-ana') }, sender: useSendMessage() });
const own = (port: FakeMessagingPort, id: string, clientId: string, extra: Partial<Message> = {}): Message => ({
  id,
  conversationId: 'conv-ana',
  senderId: port.selfId,
  body: 'hi',
  sentAt: Date.now() + 1000,
  deliveryStatus: 'pending',
  clientId,
  transport: 'relay',
  ...extra,
});

async function sendWith(sendResult: (clientId: string, port: FakeMessagingPort) => Message) {
  const port = new FakeMessagingPort();
  vi.spyOn(port, 'sendMessage').mockImplementation(async (draft) => sendResult(draft.clientId, port));
  const harness = setup(chat, port);
  await waitFor(() => expect(harness.result.current.messages.isSuccess).toBe(true));
  let clientId = '';
  act(() => {
    clientId = harness.result.current.sender.send({ conversationId: 'conv-ana', body: 'hi' });
  });
  await waitFor(() => expect(harness.result.current.messages.data?.some((m) => m.clientId === clientId)).toBe(true));
  return { ...harness, clientId };
}

const mine = (current: ReturnType<typeof chat>, clientId: string) => current.messages.data?.filter((m) => m.clientId === clientId) ?? [];

describe('own message identity across adapters', () => {
  it('native style: the send returns a local id, the synced event arrives later with the same clientId', async () => {
    const { result, port, clientId } = await sendWith((cid, p) => own(p, 'local-7', cid));
    await waitFor(() => expect(mine(result.current, clientId)[0]).toMatchObject({ id: 'local-7', deliveryStatus: 'pending' }));
    act(() => port.emit({ type: 'message_received', message: own(port, '$event1', clientId, { deliveryStatus: 'sent' }) }));
    await waitFor(() => expect(mine(result.current, clientId)).toEqual([expect.objectContaining({ id: '$event1', deliveryStatus: 'sent' })]));
  });

  it('native style: a delivery update by the event id adopts it, so later updates by that id still match', async () => {
    const { result, port, clientId } = await sendWith((cid, p) => own(p, 'local-8', cid));
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-ana', messageId: '$event2', clientId, status: 'sent' }));
    await waitFor(() => expect(mine(result.current, clientId)[0]).toMatchObject({ id: '$event2', deliveryStatus: 'sent' }));
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-ana', messageId: '$event2', status: 'delivered' }));
    await waitFor(() => expect(mine(result.current, clientId)[0].deliveryStatus).toBe('delivered'));
    expect(mine(result.current, clientId)).toHaveLength(1);
  });

  it('js style: the send already returns the event id and the echo does not duplicate it', async () => {
    const { result, port, clientId } = await sendWith((cid, p) => own(p, '$event3', cid, { deliveryStatus: 'sent' }));
    await waitFor(() => expect(mine(result.current, clientId)[0]).toMatchObject({ id: '$event3', deliveryStatus: 'sent' }));
    act(() => port.emit({ type: 'message_received', message: own(port, '$event3', clientId, { deliveryStatus: 'sent' }) }));
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-ana', messageId: '$event3', clientId, status: 'delivered' }));
    await waitFor(() => expect(mine(result.current, clientId)[0].deliveryStatus).toBe('delivered'));
    expect(mine(result.current, clientId)).toHaveLength(1);
  });

  it('never moves a delivered message back when a late pending echo arrives', async () => {
    const { result, port, clientId } = await sendWith((cid, p) => own(p, '$event4', cid, { deliveryStatus: 'delivered' }));
    act(() => port.emit({ type: 'message_received', message: own(port, 'local-9', clientId) }));
    await waitFor(() => expect(mine(result.current, clientId)).toHaveLength(1));
    expect(mine(result.current, clientId)[0].deliveryStatus).toBe('delivered');
  });
});
