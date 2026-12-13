import type { DeliveryStatus } from '../../logic/delivery';
import type { Direction, GroupPosition } from '../../logic/bubble';

export type MessageBubbleProps = {
  direction: Direction;
  position?: GroupPosition;
  text: string;
  timeLabel: string;
  status?: DeliveryStatus;
  statusLabel?: string;
  failedLabel?: string;
  retryLabel?: string;
  onRetry?: () => void;
};
