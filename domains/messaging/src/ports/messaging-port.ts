import type { ConnectionStatus } from '../chat/connection';
import type { Conversation, ConversationId, DeliveryStatus, Message, MessageDraft } from '../chat/conversation';

export type MessagingEvent =
  | { type: 'message_received'; message: Message }
  | { type: 'delivery_updated'; conversationId: ConversationId; messageId: string; clientId?: string; status: DeliveryStatus }
  | { type: 'conversation_updated'; conversation: Conversation }
  | { type: 'connection_changed'; status: ConnectionStatus };

export type MessagingListener = (event: MessagingEvent) => void;
export type MessagePage = { before?: string; limit: number };

/** Chat access for one peer. `listMessages` returns newest first, older than the `before` message id. */
export interface MessagingPort {
  readonly selfId: string;
  connectionStatus(): ConnectionStatus;
  listConversations(): Promise<Conversation[]>;
  listMessages(conversationId: ConversationId, page: MessagePage): Promise<Message[]>;
  sendMessage(draft: MessageDraft): Promise<Message>;
  markRead(conversationId: ConversationId, upTo: string): Promise<void>;
  subscribe(listener: MessagingListener): () => void;
}
