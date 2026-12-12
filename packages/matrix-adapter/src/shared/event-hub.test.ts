import type { Message, MessagingEvent } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { EventHub } from './event-hub';

const message: Message = { id: '$1', conversationId: '!r', senderId: '@me', body: 'x', sentAt: 1, deliveryStatus: 'sent', clientId: 'c', transport: 'relay' };

function setup() {
  const hub = new EventHub();
  const events: MessagingEvent[] = [];
  const unsubscribe = hub.subscribe((event) => events.push(event));
  return { hub, events, unsubscribe };
}

describe('EventHub', () => {
  it('announces a connection status only when it changes', () => {
    const { hub, events } = setup();
    expect(hub.connectionStatus()).toBe('reconnecting');
    hub.setStatus('online');
    hub.setStatus('online');
    expect(events).toEqual([{ type: 'connection_changed', status: 'online' }]);
  });

  it('stops delivering after unsubscribe or clear', () => {
    const { hub, events, unsubscribe } = setup();
    unsubscribe();
    hub.emit({ type: 'connection_changed', status: 'offline' });
    hub.subscribe((event) => events.push(event));
    hub.clear();
    hub.emit({ type: 'connection_changed', status: 'offline' });
    expect(events).toEqual([]);
  });

  it('reports an own, covered message as delivered once', () => {
    const { hub, events } = setup();
    hub.reportDelivered(message, '@me', new Set(['$1']));
    hub.reportDelivered(message, '@me', new Set(['$1']));
    expect(events).toEqual([{ type: 'delivery_updated', conversationId: '!r', messageId: '$1', clientId: 'c', status: 'delivered' }]);
  });

  it('stays silent for messages from others or not yet covered', () => {
    const { hub, events } = setup();
    hub.reportDelivered({ ...message, senderId: '@ana' }, '@me', new Set(['$1']));
    hub.reportDelivered(message, '@me', new Set());
    expect(events).toEqual([]);
  });
});
