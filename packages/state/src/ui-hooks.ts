import type { ConversationId } from '@offline/messaging-domain';
import { useCallback, useSyncExternalStore } from 'react';

import { useUiStore } from './app-context';
import { withDraft, type UiState } from './ui-store';

function useUiValue<T>(select: (state: UiState) => T): T {
  const store = useUiStore();
  return useSyncExternalStore(store.subscribe, () => select(store.snapshot()));
}

export function useSelectedConversationId() {
  const store = useUiStore();
  const selected = useUiValue((state) => state.selectedConversationId);
  const select = useCallback((id: ConversationId | null) => store.set({ ...store.snapshot(), selectedConversationId: id }), [store]);
  return [selected, select] as const;
}

/** Draft text lives in the app store, so it survives the screen unmounting. */
export function useDraftText(conversationId: ConversationId) {
  const store = useUiStore();
  const text = useUiValue((state) => state.drafts[conversationId] ?? '');
  const setText = useCallback((next: string) => store.set(withDraft(store.snapshot(), conversationId, next)), [store, conversationId]);
  return [text, setText] as const;
}

export function useSearchText() {
  const store = useUiStore();
  const text = useUiValue((state) => state.searchText);
  const setText = useCallback((next: string) => store.set({ ...store.snapshot(), searchText: next }), [store]);
  return [text, setText] as const;
}

export function useSecurityPromptDismissed() {
  const store = useUiStore();
  const dismissed = useUiValue((state) => state.securityPromptDismissed);
  const dismiss = useCallback(() => store.set({ ...store.snapshot(), securityPromptDismissed: true }), [store]);
  return [dismissed, dismiss] as const;
}
