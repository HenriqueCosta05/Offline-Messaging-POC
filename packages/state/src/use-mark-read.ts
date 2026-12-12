import type { Conversation, ConversationId } from '@offline/messaging-domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { usePorts } from './app-context';
import { clearUnread } from './messaging-cache';
import { queryKeys } from './query-keys';

type MarkRead = { conversationId: ConversationId; upTo: string };

const unreadOf = (list: Conversation[] | undefined, id: ConversationId) => list?.find((item) => item.id === id)?.unreadCount;

/** Zeroes the badge at once and puts back only that conversation's count if the port refuses. */
export function useMarkRead() {
  const { messaging } = usePorts();
  const client = useQueryClient();
  const { mutate } = useMutation<void, Error, MarkRead, { previous?: number }>({
    mutationFn: ({ conversationId, upTo }) => messaging.markRead(conversationId, upTo),
    onMutate: ({ conversationId }) => {
      const previous = unreadOf(client.getQueryData<Conversation[]>(queryKeys.conversations()), conversationId);
      client.setQueryData<Conversation[]>(queryKeys.conversations(), (list) => list && clearUnread(list, conversationId));
      return { previous };
    },
    onError: (_error, { conversationId }, context) => {
      const restore = context?.previous ?? 0;
      client.setQueryData<Conversation[]>(queryKeys.conversations(), (list) =>
        list?.map((item) => (item.id === conversationId ? { ...item, unreadCount: restore } : item)),
      );
    },
  });
  return useCallback((conversationId: ConversationId, upTo: string) => mutate({ conversationId, upTo }), [mutate]);
}
