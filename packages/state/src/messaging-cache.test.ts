import type { Conversation, Message } from '@offline/messaging-domain';
import { seedMessage } from '@offline/messaging-domain/testing';
import { describe, expect, it } from 'vitest';

import {
  clearUnread,
  flattenPages,
  patchMessage,
  touchConversation,
  upsertConversation,
  upsertMessage,
  withStatus,
  type MessagePages,
} from './messaging-cache';

const msg = (id: string, sentAt: number, extra: Partial<Message> = {}) => seedMessage(id, 'c', sentAt, extra);
const pages = (...list: Message[][]): MessagePages => ({ pages: list, pageParams: list.map(() => undefined) });
const conversation = (id: string, extra: Partial<Conversation> = {}): Conversation => ({ id, title: id, kind: 'direct', unreadCount: 3, updatedAt: 10, ...extra });

describe('patchMessage', () => {
  it('patches by id or clientId and keeps the reference when nothing matches', () => {
    const data = pages([msg('a', 2, { deliveryStatus: 'pending' })]);
    expect(patchMessage(data, { id: 'zzz' }, withStatus('sent'))).toBe(data);
    expect(flattenPages(patchMessage(data, { id: 'a' }, withStatus('sent')))[0].deliveryStatus).toBe('sent');
    expect(flattenPages(patchMessage(data, { clientId: 'c-a' }, withStatus('failed')))[0].deliveryStatus).toBe('failed');
  });
});

describe('upsertMessage', () => {
  it('inserts new messages newest first into the first page', () => {
    const data = pages([msg('b', 5), msg('a', 1)], [msg('z', 0)]);
    const result = upsertMessage(data, msg('n', 3));
    expect(result.pages[0].map((m) => m.id)).toEqual(['b', 'n', 'a']);
    expect(upsertMessage(data, msg('old', 0)).pages[0].map((m) => m.id)).toEqual(['b', 'a', 'old']);
  });

  it('replaces a duplicate by clientId without regressing the status', () => {
    const data = pages([msg('local', 1, { clientId: 'k', deliveryStatus: 'delivered' })]);
    const result = upsertMessage(data, msg('srv', 2, { clientId: 'k', deliveryStatus: 'sent' }));
    expect(flattenPages(result)).toEqual([expect.objectContaining({ id: 'srv', deliveryStatus: 'delivered' })]);
  });

  it('leaves data without pages untouched', () => {
    const empty = pages();
    expect(upsertMessage(empty, msg('a', 1))).toBe(empty);
  });
});

describe('conversation helpers', () => {
  it('upserts by id, adding unknown ones first', () => {
    const list = [conversation('a'), conversation('b')];
    expect(upsertConversation(list, conversation('b', { title: 'new' }))[1].title).toBe('new');
    expect(upsertConversation(list, conversation('c')).map((c) => c.id)).toEqual(['c', 'a', 'b']);
  });

  it('touches only the matching conversation and only forward', () => {
    const list = [conversation('c', { lastMessage: msg('last', 50) }), conversation('d')];
    expect(touchConversation(list, msg('old', 40))).toEqual(list);
    const touched = touchConversation(list, msg('new', 60));
    expect(touched[0].lastMessage?.id).toBe('new');
    expect(touched[0].updatedAt).toBe(60);
    expect(touched[1]).toBe(list[1]);
  });

  it('clears unread for one conversation', () => {
    expect(clearUnread([conversation('a'), conversation('b')], 'a').map((c) => c.unreadCount)).toEqual([0, 3]);
  });
});
