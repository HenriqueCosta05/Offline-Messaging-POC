import { useEffect, useRef } from 'react';

type Options = { conversationId: string; upTo: string | undefined; focused: boolean; markRead: (conversationId: string, upTo: string) => void };

/** Marks the newest incoming message read once per message, only while the screen is in front. */
export function useMarkReadWhenFocused({ conversationId, upTo, focused, markRead }: Options) {
  const marked = useRef<string | null>(null);
  useEffect(() => {
    if (!focused || !upTo || marked.current === upTo) return;
    marked.current = upTo;
    markRead(conversationId, upTo);
  }, [conversationId, upTo, focused, markRead]);
}
