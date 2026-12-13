import type { Message } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { backfill, pageBefore } from './paging';

const all = (count: number): Message[] =>
  Array.from({ length: count }, (_, i) => ({ id: `$${i + 1}`, conversationId: '!r', senderId: '@a', body: '', sentAt: i, deliveryStatus: 'sent', clientId: `$${i + 1}`, transport: 'relay' }));

describe('pageBefore', () => {
  it('returns the newest first, or those older than the cursor', () => {
    expect(pageBefore(all(5), undefined, 2).map((m) => m.id)).toEqual(['$5', '$4']);
    expect(pageBefore(all(5), '$3', 5).map((m) => m.id)).toEqual(['$2', '$1']);
  });

  it('returns nothing for an unknown cursor', () => {
    expect(pageBefore(all(2), '$nope', 5)).toEqual([]);
  });
});

describe('backfill', () => {
  it('fetches until enough older messages exist', async () => {
    let loaded = all(2);
    const fetchMore = vi.fn(async () => void (loaded = [...all(3).map((m) => ({ ...m, id: `old${m.id}` })), ...loaded]));
    await backfill({ messages: () => loaded, hasMore: () => true, fetchMore }, '$2', 3);
    expect(fetchMore).toHaveBeenCalledOnce();
  });

  it('does not fetch for a known-complete, satisfied or unknown-cursor request', async () => {
    const fetchMore = vi.fn(async () => {});
    await backfill({ messages: () => all(2), hasMore: () => false, fetchMore }, '$2', 5);
    await backfill({ messages: () => all(9), hasMore: () => true, fetchMore }, '$9', 3);
    await backfill({ messages: () => all(2), hasMore: () => true, fetchMore }, '$nope', 3);
    expect(fetchMore).not.toHaveBeenCalled();
  });

  it('gives up after the page cap', async () => {
    const fetchMore = vi.fn(async () => {});
    await backfill({ messages: () => all(1), hasMore: () => true, fetchMore }, undefined, 50);
    expect(fetchMore).toHaveBeenCalledTimes(10);
  });
});
