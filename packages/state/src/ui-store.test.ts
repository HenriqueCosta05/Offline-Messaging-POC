import { describe, expect, it } from 'vitest';

import { createUiStore, withDraft } from './ui-store';

describe('ui store', () => {
  it('starts empty', () => {
    expect(createUiStore().snapshot()).toEqual({ selectedConversationId: null, drafts: {}, searchText: '', securityPromptDismissed: false });
  });

  it('sets and clears drafts per conversation', () => {
    const state = createUiStore().snapshot();
    const typed = withDraft(withDraft(state, 'a', 'hi'), 'b', 'yo');
    expect(typed.drafts).toEqual({ a: 'hi', b: 'yo' });
    expect(withDraft(typed, 'a', '').drafts).toEqual({ b: 'yo' });
  });
});
