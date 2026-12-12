import { createI18n } from '@offline/i18n';
import type { Conversation, Message } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { filterConversations, toRowProps } from '@/lib/conversation-list';

const NOW = new Date('2026-03-10T15:00:00');
const t = createI18n({ locale: 'en' }).getFixedT(null, 'chat') as never;
const message = (senderId: string): Message => ({
  id: 'm1', conversationId: 'c1', senderId, body: 'hello', sentAt: NOW.getTime(), deliveryStatus: 'sent', clientId: 'k', transport: 'relay',
});
const conversation = (extra: Partial<Conversation> = {}): Conversation => ({ id: 'c1', title: 'Ana Maria', kind: 'direct', unreadCount: 0, updatedAt: NOW.getTime(), ...extra });
const context = { selfId: 'me', now: NOW, locale: 'en' as const, t };

describe('filterConversations', () => {
  const list = [conversation(), conversation({ id: 'c2', title: 'Mesh crew' })];

  it('matches titles ignoring case and padding', () => {
    expect(filterConversations(list, '  MESH ').map((c) => c.id)).toEqual(['c2']);
  });

  it('keeps everything for an empty query', () => {
    expect(filterConversations(list, '')).toHaveLength(2);
  });
});

describe('toRowProps', () => {
  it('describes an unread incoming conversation with plural label', () => {
    const row = toRowProps(conversation({ unreadCount: 2, lastMessage: message('ana') }), context);
    expect(row).toMatchObject({ preview: 'hello', deliveryStatus: undefined, deliveryLabel: undefined, timeLabel: expect.stringMatching(/\d/) });
    expect(row.accessibilityLabel).toBe('Ana Maria. 2 unread messages. hello');
  });

  it('shows delivery ticks for my own last message', () => {
    const row = toRowProps(conversation({ lastMessage: message('me') }), context);
    expect(row).toMatchObject({ deliveryStatus: 'sent', deliveryLabel: 'Sent', accessibilityLabel: 'Ana Maria. hello' });
  });

  it('handles a conversation without messages', () => {
    expect(toRowProps(conversation(), context)).toMatchObject({ preview: '', timeLabel: '', accessibilityLabel: 'Ana Maria' });
  });
});
