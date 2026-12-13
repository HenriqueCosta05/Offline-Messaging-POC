import { advanceDeliveryStatus, type Conversation, type DeliveryStatus, type Message } from '@offline/messaging-domain';
import type { InfiniteData } from '@tanstack/react-query';

export type MessagePages = InfiniteData<Message[], string | undefined>;
export type MessageRef = { id?: string; clientId?: string };

const isSame = (message: Message, ref: MessageRef) => message.id === ref.id || message.clientId === ref.clientId;

function mapMessages(data: MessagePages, change: (message: Message) => Message): MessagePages {
  return { ...data, pages: data.pages.map((page) => page.map(change)) };
}

/** Returns the same object when nothing matches, so callers can tell "not found". */
export function patchMessage(data: MessagePages, ref: MessageRef, patch: (message: Message) => Message): MessagePages {
  if (!data.pages.some((page) => page.some((message) => isSame(message, ref)))) return data;
  return mapMessages(data, (message) => (isSame(message, ref) ? patch(message) : message));
}

export function withStatus(status: DeliveryStatus) {
  return (message: Message): Message => ({ ...message, deliveryStatus: advanceDeliveryStatus(message.deliveryStatus, status) });
}

const insertNewestFirst = (page: Message[], message: Message) => {
  const at = page.findIndex((existing) => existing.sentAt < message.sentAt);
  return at === -1 ? [...page, message] : [...page.slice(0, at), message, ...page.slice(at)];
};

/** Replaces the message matching by id or clientId, otherwise inserts it into the newest page. */
export function upsertMessage(data: MessagePages, message: Message): MessagePages {
  const merged = patchMessage(data, message, (existing) => ({
    ...message,
    deliveryStatus: advanceDeliveryStatus(existing.deliveryStatus, message.deliveryStatus),
  }));
  if (merged !== data || data.pages.length === 0) return merged;
  const [newest, ...older] = data.pages;
  return { ...data, pages: [insertNewestFirst(newest, message), ...older] };
}

export function upsertConversation(list: Conversation[], conversation: Conversation): Conversation[] {
  const known = list.some((item) => item.id === conversation.id);
  return known ? list.map((item) => (item.id === conversation.id ? conversation : item)) : [conversation, ...list];
}

/** Moves a conversation's preview forward to `message` when it is newer than the current one. */
export function touchConversation(list: Conversation[], message: Message): Conversation[] {
  return list.map((item) => {
    const current = item.lastMessage?.sentAt ?? 0;
    if (item.id !== message.conversationId || current > message.sentAt) return item;
    return { ...item, lastMessage: message, updatedAt: Math.max(item.updatedAt, message.sentAt) };
  });
}

export function clearUnread(list: Conversation[], conversationId: string): Conversation[] {
  return list.map((item) => (item.id === conversationId ? { ...item, unreadCount: 0 } : item));
}

export const flattenPages = (data: MessagePages): Message[] => data.pages.flat();
