import { formatConversationDate, type Locale, type TypedTranslate } from '@offline/i18n';
import type { Conversation } from '@offline/messaging-domain';
import type { ConversationRowProps } from '@offline/ui';

export type RowContext = { selfId: string; now: Date; locale: Locale; t: TypedTranslate<'chat'> };

export function filterConversations(list: readonly Conversation[], query: string): Conversation[] {
  const needle = query.trim().toLocaleLowerCase();
  return list.filter((conversation) => conversation.title.toLocaleLowerCase().includes(needle));
}

const accessibleName = (parts: (string | null)[]) => parts.filter(Boolean).join('. ');

export function toRowProps(conversation: Conversation, { selfId, now, locale, t }: RowContext): Omit<ConversationRowProps, 'onPress'> {
  const { id, title, unreadCount, lastMessage, updatedAt } = conversation;
  const preview = lastMessage?.body ?? '';
  const status = lastMessage?.senderId === selfId ? lastMessage.deliveryStatus : undefined;
  const unread = unreadCount > 0 ? t('unread', { count: unreadCount }) : null;
  return {
    id,
    title,
    preview,
    unreadCount,
    timeLabel: lastMessage ? formatConversationDate(new Date(updatedAt), now, { locale }) : '',
    deliveryStatus: status,
    deliveryLabel: status ? t(`delivery.${status}`) : undefined,
    accessibilityLabel: accessibleName([title, unread, preview]),
  };
}
