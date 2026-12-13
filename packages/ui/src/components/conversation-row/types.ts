import type { DeliveryStatus } from '../../logic/delivery';

export type ConversationRowProps = {
  id: string;
  title: string;
  preview: string;
  timeLabel: string;
  unreadCount?: number;
  muted?: boolean;
  deliveryStatus?: DeliveryStatus;
  deliveryLabel?: string;
  accessibilityLabel: string;
  onPress: () => void;
};
