import { advanceDeliveryStatus, type DeliveryStatus, type Message } from '@offline/messaging-domain';

const MAX_REMEMBERED = 200;

/** Holds delivery updates that arrived before their message, bounded so it cannot grow forever. */
export class EarlyStatuses {
  private readonly statuses = new Map<string, DeliveryStatus>();

  remember(keys: Array<string | undefined>, status: DeliveryStatus) {
    keys.forEach((key) => {
      if (!key) return;
      this.statuses.set(key, advanceDeliveryStatus(this.statuses.get(key) ?? 'pending', status));
    });
    this.evictOldest();
  }

  /** The message with any remembered status applied; the memory of it is dropped. */
  apply(message: Message): Message {
    const status = [message.id, message.clientId].reduce<DeliveryStatus>(
      (current, key) => advanceDeliveryStatus(current, this.statuses.get(key) ?? 'pending'),
      message.deliveryStatus,
    );
    this.statuses.delete(message.id);
    this.statuses.delete(message.clientId);
    return { ...message, deliveryStatus: status };
  }

  private evictOldest() {
    while (this.statuses.size > MAX_REMEMBERED) {
      this.statuses.delete(this.statuses.keys().next().value as string);
    }
  }
}
