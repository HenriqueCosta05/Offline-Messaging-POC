import type { Message } from '@offline/messaging-domain';

const MAX_PAGES = 10;

const endOf = (all: Message[], before: string | undefined) => (before ? all.findIndex((message) => message.id === before) : all.length);

/** `all` is oldest first; returns up to `limit` messages older than `before`, newest first. */
export function pageBefore(all: Message[], before: string | undefined, limit: number): Message[] {
  const end = endOf(all, before);
  if (end < 0) return [];
  return all.slice(Math.max(0, end - limit), end).reverse();
}

export type Backfill = { messages: () => Message[]; hasMore: () => boolean; fetchMore: () => Promise<void> };

/** Fetches older history until `limit` messages precede `before`, the history ends, or the page cap is hit. */
export async function backfill({ messages, hasMore, fetchMore }: Backfill, before: string | undefined, limit: number) {
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const end = endOf(messages(), before);
    if (end < 0 || end >= limit || !hasMore()) return;
    await fetchMore();
  }
}
