import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, expect, it } from 'vitest';

import { AppStateProvider } from './app-state-provider';

afterEach(cleanup);

it('moves its subscription to the new port and drops it on unmount', () => {
  const first = new FakeMessagingPort();
  const second = new FakeMessagingPort();
  const tree = (port: FakeMessagingPort) => createElement(AppStateProvider, { ports: { messaging: port } });
  const view = render(tree(first));
  expect([first.listenerCount, second.listenerCount]).toEqual([1, 0]);
  view.rerender(tree(second));
  expect([first.listenerCount, second.listenerCount]).toEqual([0, 1]);
  view.unmount();
  expect(second.listenerCount).toBe(0);
});
