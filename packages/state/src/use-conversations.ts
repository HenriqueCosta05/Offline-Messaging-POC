import type { Conversation } from '@offline/messaging-domain';
import { useQuery } from '@tanstack/react-query';

import { usePorts } from './app-context';
import { queryKeys } from './query-keys';

const mostRecentFirst = (list: Conversation[]) => [...list].sort((a, b) => b.updatedAt - a.updatedAt);

export function useConversations() {
  const { messaging } = usePorts();
  return useQuery({ queryKey: queryKeys.conversations(), queryFn: () => messaging.listConversations(), select: mostRecentFirst });
}
