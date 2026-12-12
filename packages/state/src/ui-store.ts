import type { ConversationId } from '@offline/messaging-domain';

import { createExternalStore, type ExternalStore } from './external-store';

export type UiState = {
  selectedConversationId: ConversationId | null;
  drafts: Readonly<Record<ConversationId, string>>;
  searchText: string;
  /** The backup prompt was dismissed in this session; it asks again on the next launch. */
  securityPromptDismissed: boolean;
};

export type UiStore = ExternalStore<UiState>;

export const createUiStore = (): UiStore => createExternalStore<UiState>({ selectedConversationId: null, drafts: {}, searchText: '', securityPromptDismissed: false });

export function withDraft(state: UiState, conversationId: ConversationId, text: string): UiState {
  const { [conversationId]: _previous, ...others } = state.drafts;
  return { ...state, drafts: text ? { ...others, [conversationId]: text } : others };
}
