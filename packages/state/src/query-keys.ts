import type { ConversationId } from '@offline/messaging-domain';

/** The single source of cache keys; every read and write goes through these. */
export const queryKeys = {
  conversations: () => ['messaging', 'conversations'] as const,
  messagesRoot: () => ['messaging', 'messages'] as const,
  messages: (conversationId: ConversationId) => ['messaging', 'messages', conversationId] as const,
  securityStatus: () => ['security', 'status'] as const,
  connection: () => ['messaging', 'connection'] as const,
};
