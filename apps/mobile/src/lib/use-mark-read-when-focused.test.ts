// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useMarkReadWhenFocused } from '@/lib/use-mark-read-when-focused';

const setup = (initial: { upTo?: string; focused: boolean }) => {
  const markRead = vi.fn();
  const hook = renderHook((props) => useMarkReadWhenFocused({ conversationId: 'c', markRead, ...props }), { initialProps: { upTo: initial.upTo, focused: initial.focused } });
  return { markRead, ...hook };
};

it('marks the newest incoming message once it is focused', () => {
  const { markRead, rerender } = setup({ upTo: 'm1', focused: false });
  expect(markRead).not.toHaveBeenCalled();
  rerender({ upTo: 'm1', focused: true });
  rerender({ upTo: 'm1', focused: true });
  expect(markRead).toHaveBeenCalledExactlyOnceWith('c', 'm1');
});

it('marks again for a newer message and ignores empty threads', () => {
  const { markRead, rerender } = setup({ upTo: undefined, focused: true });
  expect(markRead).not.toHaveBeenCalled();
  rerender({ upTo: 'm2', focused: true });
  expect(markRead).toHaveBeenCalledWith('c', 'm2');
});
