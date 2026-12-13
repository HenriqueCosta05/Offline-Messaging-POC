import type { SecurityPort } from '@offline/messaging-domain';
import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { AppStateProvider } from '../app-state-provider';
import { createAppQueryClient } from '../query-client';

export function setup<T>(useHook: () => T, port = new FakeMessagingPort(), security: SecurityPort | null = null) {
  const client = createAppQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => createElement(AppStateProvider, { ports: { messaging: port, security }, queryClient: client }, children);
  return { port, client, ...renderHook(useHook, { wrapper }) };
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
