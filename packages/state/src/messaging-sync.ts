import { canDeliver, type Conversation, type MessagingEvent, type MessagingPort } from '@offline/messaging-domain';
import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { EarlyStatuses } from './early-statuses';
import { patchMessage, touchConversation, upsertConversation, upsertMessage, withStatus, type MessagePages } from './messaging-cache';
import { queryKeys } from './query-keys';

type Event<T extends MessagingEvent['type']> = Extract<MessagingEvent, { type: T }>;

function receive(client: QueryClient, { message: incoming }: Event<'message_received'>, early: EarlyStatuses) {
  const message = early.apply(incoming);
  client.setQueryData<MessagePages>(queryKeys.messages(message.conversationId), (data) => data && upsertMessage(data, message));
  const list = client.getQueryData<Conversation[]>(queryKeys.conversations());
  if (list?.some((item) => item.id === message.conversationId)) {
    client.setQueryData(queryKeys.conversations(), touchConversation(list, message));
  } else {
    void client.invalidateQueries({ queryKey: queryKeys.conversations() });
  }
}

function updateDelivery(client: QueryClient, event: Event<'delivery_updated'>, early: EarlyStatuses) {
  const key = queryKeys.messages(event.conversationId);
  const data = client.getQueryData<MessagePages>(key);
  if (!data) return;
  const ref = { id: event.messageId, clientId: event.clientId };
  const patched = patchMessage(data, ref, (message) => ({ ...withStatus(event.status)(message), id: event.messageId }));
  if (patched === data) early.remember([event.messageId, event.clientId], event.status);
  else client.setQueryData(key, patched);
}

function changeConnection(client: QueryClient, status: Event<'connection_changed'>['status']) {
  const wasDeliverable = canDeliver(client.getQueryData(queryKeys.connection()) ?? 'offline');
  client.setQueryData(queryKeys.connection(), status);
  onlineManager.setOnline(canDeliver(status));
  if (!wasDeliverable && canDeliver(status)) void client.invalidateQueries({ queryKey: queryKeys.conversations() });
}

/** Writes one port event into the query cache; safe to repeat and to receive out of order. */
function applyMessagingEvent(client: QueryClient, event: MessagingEvent, early: EarlyStatuses) {
  if (event.type === 'message_received') return receive(client, event, early);
  if (event.type === 'delivery_updated') return updateDelivery(client, event, early);
  if (event.type === 'connection_changed') return changeConnection(client, event.status);
  client.setQueryData<Conversation[]>(queryKeys.conversations(), (list) => list && upsertConversation(list, event.conversation));
}

/** The single realtime subscription: mounted once by the provider, re-created when the port changes. */
export function useMessagingSync(messaging: MessagingPort, client: QueryClient) {
  const mounted = useRef(false);
  useEffect(() => {
    const early = new EarlyStatuses();
    const unsubscribe = messaging.subscribe((event) => applyMessagingEvent(client, event, early));
    applyMessagingEvent(client, { type: 'connection_changed', status: messaging.connectionStatus() }, early);
    if (mounted.current) void client.invalidateQueries({ queryKey: ['messaging'] });
    mounted.current = true;
    return () => {
      unsubscribe();
      onlineManager.setOnline(true);
    };
  }, [messaging, client]);
}
