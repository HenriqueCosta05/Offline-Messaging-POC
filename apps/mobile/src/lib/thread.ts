import { formatMessageTime, type Locale, type TypedTranslate } from '@offline/i18n';
import type { Message } from '@offline/messaging-domain';
import { groupMessages, type Direction, type GroupPosition, type MessageBubbleProps } from '@offline/ui';

export type ThreadItem = { message: Message; direction: Direction; position: GroupPosition };

/** Takes messages newest first and returns items newest first, the order an inverted list draws. */
export function toThreadItems(newestFirst: readonly Message[], selfId: string): ThreadItem[] {
  const chronological = [...newestFirst].reverse();
  return groupMessages(chronological)
    .map(({ message, position }) => ({ message, position, direction: message.senderId === selfId ? ('outgoing' as const) : ('incoming' as const) }))
    .reverse();
}

export function toBubbleProps({ message, direction, position }: ThreadItem, locale: Locale, t: TypedTranslate<'chat'>): Omit<MessageBubbleProps, 'onRetry'> {
  return {
    direction,
    position,
    text: message.body,
    timeLabel: formatMessageTime(new Date(message.sentAt), { locale }),
    status: message.deliveryStatus,
    statusLabel: t(`delivery.${message.deliveryStatus}`),
    failedLabel: t('delivery.failed'),
    retryLabel: t('delivery.retry'),
  };
}

export const newestIncomingId = (newestFirst: readonly Message[], selfId: string) =>
  newestFirst.find((message) => message.senderId !== selfId)?.id;

type SecurityT = TypedTranslate<'security'>;

/** Text for a message whose keys have not arrived; the action opens the security screen when there is one. */
export function toUndecryptableProps({ message }: ThreadItem, locale: Locale, t: SecurityT, canOpenSecurity: boolean) {
  return {
    text: t('undecryptable.text'),
    hint: t('undecryptable.hint'),
    timeLabel: formatMessageTime(new Date(message.sentAt), { locale }),
    ...(canOpenSecurity ? { actionLabel: t('undecryptable.action') } : {}),
  };
}
