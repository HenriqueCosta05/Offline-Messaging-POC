import type { ConnectionStatus, Message, MessagingEvent, MessagingListener } from '@offline/messaging-domain';

/** Listeners, connection status and the one-time "delivered" report, shared by both Matrix adapters. */
export class EventHub {
  private status: ConnectionStatus = 'reconnecting';
  private readonly listeners = new Set<MessagingListener>();
  private readonly reported = new Set<string>();

  connectionStatus = () => this.status;

  subscribe(listener: MessagingListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: MessagingEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  setStatus(status: ConnectionStatus) {
    if (status === this.status) return;
    this.status = status;
    this.emit({ type: 'connection_changed', status });
  }

  /** Reports an own message as delivered once; later receipts for it stay silent. */
  reportDelivered(message: Message, selfId: string, covered: Set<string>) {
    if (message.senderId !== selfId || !covered.has(message.id) || this.reported.has(message.id)) return;
    this.reported.add(message.id);
    this.emit({ type: 'delivery_updated', conversationId: message.conversationId, messageId: message.id, clientId: message.clientId, status: 'delivered' });
  }

  clear() {
    this.listeners.clear();
  }
}
