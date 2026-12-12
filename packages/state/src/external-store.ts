export type ExternalStore<T> = {
  snapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  set: (next: T) => void;
};

/** Minimal store shaped for React's useSyncExternalStore. */
export function createExternalStore<T>(initial: T): ExternalStore<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    snapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
}
