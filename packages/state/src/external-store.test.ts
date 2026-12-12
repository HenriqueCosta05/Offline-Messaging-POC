import { describe, expect, it, vi } from 'vitest';

import { createExternalStore } from './external-store';

describe('createExternalStore', () => {
  it('notifies subscribers and exposes the new snapshot', () => {
    const store = createExternalStore(1);
    const listener = vi.fn();
    store.subscribe(listener);
    store.set(2);
    expect(store.snapshot()).toBe(2);
    expect(listener).toHaveBeenCalledOnce();
  });

  it('stops notifying after unsubscribe', () => {
    const store = createExternalStore(1);
    const listener = vi.fn();
    store.subscribe(listener)();
    store.set(2);
    expect(listener).not.toHaveBeenCalled();
  });
});
