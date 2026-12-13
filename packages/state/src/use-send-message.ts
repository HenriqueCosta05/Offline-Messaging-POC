import { transportFor, type Conversation, type Message, type MessageDraft } from '@offline/messaging-domain';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { usePorts } from './app-context';
import { createClientId } from './client-id';
import { flattenPages, patchMessage, touchConversation, upsertMessage, withStatus, type MessagePages } from './messaging-cache';
import { queryKeys } from './query-keys';

export type SendInput = Pick<MessageDraft, 'conversationId' | 'body'>;

const toDraft = ({ conversationId, senderId, body, clientId }: Message): MessageDraft => ({ conversationId, senderId, body, clientId });

function writeMessage(client: QueryClient, message: Message) {
  client.setQueryData<MessagePages>(queryKeys.messages(message.conversationId), (data) => data && upsertMessage(data, message));
  client.setQueryData<Conversation[]>(queryKeys.conversations(), (list) => list && touchConversation(list, message));
}

/** Puts the draft in the cache as pending: a failed message with the same clientId is reset, not duplicated. */
function writePending(client: QueryClient, pending: Message) {
  const key = queryKeys.messages(pending.conversationId);
  const data = client.getQueryData<MessagePages>(key);
  const reset = data && patchMessage(data, pending, (message) => ({ ...message, deliveryStatus: 'pending' }));
  if (reset && reset !== data) client.setQueryData(key, reset);
  else writeMessage(client, pending);
}

function findByClientId(client: QueryClient, clientId: string) {
  return client
    .getQueriesData<MessagePages>({ queryKey: queryKeys.messagesRoot() })
    .flatMap(([, data]) => (data ? flattenPages(data) : []))
    .find((message) => message.clientId === clientId);
}

/** Optimistic send. Offline it stays pending and goes out when the connection returns. */
export function useSendMessage() {
  const { messaging } = usePorts();
  const client = useQueryClient();
  const { mutate } = useMutation<Message, Error, MessageDraft>({
    mutationFn: (draft) => messaging.sendMessage(draft),
    onMutate: (draft) => {
      const transport = transportFor(messaging.connectionStatus());
      writePending(client, { ...draft, id: `local:${draft.clientId}`, sentAt: Date.now(), deliveryStatus: 'pending', transport });
    },
    onSuccess: (message) => writeMessage(client, message),
    onError: (_error, draft) =>
      client.setQueryData<MessagePages>(queryKeys.messages(draft.conversationId), (data) =>
        data && patchMessage(data, draft, withStatus('failed')),
      ),
  });

  const send = useCallback(
    (input: SendInput) => {
      const clientId = createClientId();
      mutate({ ...input, senderId: messaging.selfId, clientId });
      return clientId;
    },
    [messaging, mutate],
  );

  const retry = useCallback(
    (clientId: string) => {
      const failed = findByClientId(client, clientId);
      if (failed?.deliveryStatus !== 'failed') return false;
      mutate(toDraft(failed));
      return true;
    },
    [client, mutate],
  );

  return { send, retry };
}
