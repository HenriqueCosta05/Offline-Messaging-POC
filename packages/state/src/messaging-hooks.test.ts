import { MessagingFailure, type Message } from '@offline/messaging-domain';
import { FakeMessagingPort, seedMessage } from '@offline/messaging-domain/testing';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePorts } from './app-context';
import { queryKeys } from './query-keys';
import { deferred, setup } from './test/harness';
import { useConnectionStatus } from './use-connection-status';
import { useConversations } from './use-conversations';
import { useMarkRead } from './use-mark-read';
import { useMessages } from './use-messages';
import { useSendMessage } from './use-send-message';

// Spreading reads every field during render, which is how query results get tracked.
const chat = (conversationId = 'conv-ana') => ({ messages: { ...useMessages(conversationId) }, sender: useSendMessage() });
const loaded = (result: { current: ReturnType<typeof chat> }) => waitFor(() => expect(result.current.messages.isSuccess).toBe(true));
const incoming = (id: string, extra: Partial<Message> = {}) => seedMessage(id, 'conv-ana', 9_000_000_000_000, extra);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ports context', () => {
  it('throws a clear error outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => usePorts())).toThrow(/AppStateProvider is missing/);
  });
});

describe('reads', () => {
  it('lists conversations most recent first', async () => {
    const { result } = setup(() => ({ ...useConversations() }));
    await waitFor(() => expect(result.current.data?.map((c) => c.id)).toEqual(['conv-ana', 'conv-crew']));
  });

  it('pages messages with the before cursor', async () => {
    const port = new FakeMessagingPort();
    port.seedMessages('conv-ana', 45);
    const { result } = setup(chat, port);
    await loaded(result);
    expect(result.current.messages.data).toHaveLength(30);
    await act(() => result.current.messages.fetchNextPage());
    await waitFor(() => expect(result.current.messages.data).toHaveLength(45));
    expect(result.current.messages.hasNextPage).toBe(false);
  });

  it('follows the connection status', async () => {
    const { result, port } = setup(useConnectionStatus);
    expect(result.current).toBe('online');
    act(() => port.emit({ type: 'connection_changed', status: 'mesh_only' }));
    await waitFor(() => expect(result.current).toBe('mesh_only'));
  });
});

describe('useSendMessage', () => {
  it('shows a pending message at once, then reconciles it with the server message', async () => {
    const port = new FakeMessagingPort();
    const gate = deferred<void>();
    const send = port.sendMessage.bind(port);
    vi.spyOn(port, 'sendMessage').mockImplementation(async (draft) => {
      await gate.promise;
      return send(draft);
    });
    const { result } = setup(chat, port);
    await loaded(result);
    let clientId = '';
    act(() => {
      clientId = result.current.sender.send({ conversationId: 'conv-ana', body: 'hello' });
    });
    await waitFor(() => expect(result.current.messages.data?.[0]).toMatchObject({ clientId, deliveryStatus: 'pending', id: `local:${clientId}` }));
    gate.resolve();
    await waitFor(() => expect(result.current.messages.data?.[0]).toMatchObject({ clientId, deliveryStatus: 'sent', id: 'srv-1' }));
    expect(result.current.messages.data?.filter((m) => m.clientId === clientId)).toHaveLength(1);
  });

  it('marks a rejected send as failed and sends it again on retry with the same clientId', async () => {
    const { result, port } = setup(chat);
    await loaded(result);
    port.failNext = new MessagingFailure('send_rejected');
    let clientId = '';
    act(() => {
      clientId = result.current.sender.send({ conversationId: 'conv-ana', body: 'hello' });
    });
    await waitFor(() => expect(result.current.messages.data?.[0].deliveryStatus).toBe('failed'));
    let retried = false;
    act(() => {
      retried = result.current.sender.retry(clientId);
    });
    expect(retried).toBe(true);
    await waitFor(() => expect(result.current.messages.data?.[0].deliveryStatus).toBe('sent'));
    expect(result.current.messages.data).toHaveLength(1);
    expect(port.sent.map((d) => d.clientId)).toEqual([clientId, clientId]);
  });

  it('ignores a retry for a message that is not failed or unknown', async () => {
    const { result } = setup(chat);
    await loaded(result);
    expect(result.current.sender.retry('nope')).toBe(false);
  });

  it('queues while offline and flushes when the connection comes back', async () => {
    const { result, port } = setup(chat);
    await loaded(result);
    act(() => port.emit({ type: 'connection_changed', status: 'offline' }));
    act(() => {
      result.current.sender.send({ conversationId: 'conv-ana', body: 'later' });
    });
    await waitFor(() => expect(result.current.messages.data?.[0].deliveryStatus).toBe('pending'));
    expect(port.sent).toHaveLength(0);
    act(() => port.emit({ type: 'connection_changed', status: 'online' }));
    await waitFor(() => expect(result.current.messages.data?.[0].deliveryStatus).toBe('sent'));
    expect(port.sent).toHaveLength(1);
  });
});

describe('realtime sync', () => {
  it('ignores a duplicate message_received, by id and by clientId', async () => {
    const { result, port } = setup(chat);
    await loaded(result);
    act(() => port.emit({ type: 'message_received', message: incoming('x1') }));
    act(() => port.emit({ type: 'message_received', message: incoming('x1') }));
    act(() => port.emit({ type: 'message_received', message: incoming('x1-again', { clientId: 'c-x1' }) }));
    await waitFor(() => expect(result.current.messages.data?.filter((m) => m.clientId === 'c-x1')).toHaveLength(1));
  });

  it('applies a delivery_updated that arrived before its message', async () => {
    const { result, port } = setup(chat);
    await loaded(result);
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-ana', messageId: 'x1', status: 'delivered' }));
    act(() => port.emit({ type: 'message_received', message: incoming('x1', { deliveryStatus: 'sent' }) }));
    await waitFor(() => expect(result.current.messages.data?.[0]).toMatchObject({ id: 'x1', deliveryStatus: 'delivered' }));
  });

  it('never moves a status backwards', async () => {
    const { result, port } = setup(chat);
    await loaded(result);
    act(() => port.emit({ type: 'message_received', message: incoming('x1', { deliveryStatus: 'delivered' }) }));
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-ana', messageId: 'x1', status: 'sent' }));
    await waitFor(() => expect(result.current.messages.data?.[0].deliveryStatus).toBe('delivered'));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current.messages.data?.[0].deliveryStatus).toBe('delivered');
  });

  it('keeps the list in step for conversations whose messages are not loaded', async () => {
    const { result, port, client } = setup(() => ({ ...useConversations() }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const message = seedMessage('y1', 'conv-crew', 9_000_000_000_000);
    act(() => port.emit({ type: 'message_received', message }));
    act(() => port.emit({ type: 'delivery_updated', conversationId: 'conv-crew', messageId: 'y1', status: 'delivered' }));
    expect(client.getQueryData(queryKeys.messages('conv-crew'))).toBeUndefined();
    await waitFor(() => expect(result.current.data?.find((c) => c.id === 'conv-crew')?.lastMessage?.id).toBe('y1'));
  });

  it('refetches the list for a message from an unknown conversation and applies conversation_updated', async () => {
    const { result, port } = setup(() => ({ ...useConversations() }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const list = vi.spyOn(port, 'listConversations');
    act(() => port.emit({ type: 'message_received', message: seedMessage('z1', 'conv-new', 1) }));
    await waitFor(() => expect(list).toHaveBeenCalled());
    const ana = result.current.data?.find((c) => c.id === 'conv-ana');
    act(() => port.emit({ type: 'conversation_updated', conversation: { ...ana!, title: 'Ana B.' } }));
    await waitFor(() => expect(result.current.data?.find((c) => c.id === 'conv-ana')?.title).toBe('Ana B.'));
  });

  it('subscribes once, unsubscribes on unmount and re-subscribes when the port changes', () => {
    const first = new FakeMessagingPort();
    const second = new FakeMessagingPort();
    const view = setup(useConnectionStatus, first);
    expect(first.listenerCount).toBe(1);
    view.unmount();
    expect(first.listenerCount).toBe(0);
    const again = setup(useConnectionStatus, second);
    expect(second.listenerCount).toBe(1);
    again.unmount();
  });
});

describe('useMarkRead', () => {
  const list = () => ({ conversations: { ...useConversations() }, markRead: useMarkRead() });

  it('clears the badge at once', async () => {
    const { result, port } = setup(list);
    await waitFor(() => expect(result.current.conversations.data?.[0].unreadCount).toBe(2));
    act(() => result.current.markRead('conv-ana', 'm1'));
    await waitFor(() => expect(result.current.conversations.data?.[0].unreadCount).toBe(0));
    await waitFor(() => expect(port.reads).toHaveLength(1));
  });

  it('restores only that count when the port refuses', async () => {
    const { result, port } = setup(list);
    await waitFor(() => expect(result.current.conversations.data?.[0].unreadCount).toBe(2));
    port.failNext = new MessagingFailure('read_rejected');
    act(() => result.current.markRead('conv-ana', 'm1'));
    await waitFor(() => expect(result.current.conversations.data?.[0].unreadCount).toBe(2));
  });
});
