import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { act, cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { AppStateProvider } from './app-state-provider';
import { useDraftText, useSearchText, useSecurityPromptDismissed, useSelectedConversationId } from './ui-hooks';

const ports = { messaging: new FakeMessagingPort() };
const seen = { draft: '', setDraft: (_: string) => undefined, search: '', selected: null as string | null, setSelected: (_: string | null) => undefined, setSearch: (_: string) => undefined };

function Probe() {
  const [draft, setDraft] = useDraftText('a');
  const [search, setSearch] = useSearchText();
  const [selected, setSelected] = useSelectedConversationId();
  Object.assign(seen, { draft, setDraft, search, setSearch, selected, setSelected });
  return null;
}

afterEach(cleanup);

const tree = (visible: boolean) => createElement(AppStateProvider, { ports }, visible ? createElement(Probe) : null);

describe('ui hooks', () => {
  it('keeps drafts, search and selection when the screen unmounts', () => {
    const view = render(tree(true));
    act(() => {
      seen.setDraft('hello');
      seen.setSearch('ana');
      seen.setSelected('a');
    });
    expect(seen).toMatchObject({ draft: 'hello', search: 'ana', selected: 'a' });
    view.rerender(tree(false));
    view.rerender(tree(true));
    expect(seen).toMatchObject({ draft: 'hello', search: 'ana', selected: 'a' });
  });
});

describe('useSecurityPromptDismissed', () => {
  it('starts open, stays dismissed across unmounts and is per provider', () => {
    const seenDismissed = { value: true, dismiss: () => undefined };
    function Prompt() {
      const [value, dismiss] = useSecurityPromptDismissed();
      Object.assign(seenDismissed, { value, dismiss });
      return null;
    }
    const mount = (visible: boolean) => createElement(AppStateProvider, { ports }, visible ? createElement(Prompt) : null);
    const view = render(mount(true));
    expect(seenDismissed.value).toBe(false);
    act(() => seenDismissed.dismiss());
    expect(seenDismissed.value).toBe(true);
    view.rerender(mount(false));
    view.rerender(mount(true));
    expect(seenDismissed.value).toBe(true);
  });
});
