import type { ConversationId } from '@offline/messaging-domain';
import { useInfiniteQuery } from '@tanstack/react-query';

import { usePorts } from './app-context';
import { flattenPages } from './messaging-cache';
import { queryKeys } from './query-keys';

const MESSAGE_PAGE_SIZE = 30;

/** Messages newest first; `fetchNextPage` loads older ones with the `before` cursor. */
export function useMessages(conversationId: ConversationId) {
  const { messaging } = usePorts();
  return useInfiniteQuery({
    queryKey: queryKeys.messages(conversationId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => messaging.listMessages(conversationId, { before: pageParam, limit: MESSAGE_PAGE_SIZE }),
    getNextPageParam: (lastPage) => (lastPage.length < MESSAGE_PAGE_SIZE ? undefined : lastPage[lastPage.length - 1].id),
    select: flattenPages,
  });
}
