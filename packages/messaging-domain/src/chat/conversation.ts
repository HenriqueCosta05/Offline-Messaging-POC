export type ConversationId = string;
export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed';
export type Transport = 'mesh' | 'relay';
export type ConversationKind = 'direct' | 'group';
/** Absent means readable; `undecryptable` means the keys have not arrived yet. */
export type DecryptionState = 'undecryptable';

export type Message = {
  id: string;
  conversationId: ConversationId;
  senderId: string;
  body: string;
  sentAt: number;
  deliveryStatus: DeliveryStatus;
  clientId: string;
  transport: Transport;
  decryptionState?: DecryptionState;
};

export type Conversation = {
  id: ConversationId;
  title: string;
  kind: ConversationKind;
  lastMessage?: Message;
  unreadCount: number;
  updatedAt: number;
};

/** What a peer asks the port to send; `clientId` is the idempotency key. */
export type MessageDraft = Pick<Message, 'conversationId' | 'senderId' | 'body' | 'clientId'>;

export type MessagingErrorCode = 'send_rejected' | 'conversation_not_found' | 'read_rejected';

export class MessagingFailure extends Error {
  constructor(readonly code: MessagingErrorCode) {
    super(code);
  }
}

// A delivery status only moves forward: delivered never goes back to sent, sent never to failed.
const STATUS_RANK: Record<DeliveryStatus, number> = { pending: 0, failed: 1, sent: 2, delivered: 3 };

export function advanceDeliveryStatus(current: DeliveryStatus, next: DeliveryStatus): DeliveryStatus {
  return STATUS_RANK[next] > STATUS_RANK[current] ? next : current;
}
