import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { connectBridge, globalSocketFactory, type BridgeHandlers } from './bridge-socket';
import { fakeSockets } from './fake-socket';

const backoff = { baseMs: 100, maxMs: 350 };

function setup() {
  const fake = fakeSockets();
  const handlers: BridgeHandlers = { onOpen: vi.fn(), onClose: vi.fn(), onMessage: vi.fn() };
  const client = connectBridge('ws://bridge', fake.create, backoff, handlers);
  return { ...fake, handlers, client };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('connectBridge', () => {
  it('reports open and messages, and sends JSON only while open', () => {
    const { last, handlers, client } = setup();
    expect(client.send({ type: 'get_peers' })).toBe(false);
    last().open();
    last().receive('hello');
    expect(handlers.onOpen).toHaveBeenCalledOnce();
    expect(handlers.onMessage).toHaveBeenCalledWith('hello');
    expect(client.send({ type: 'get_peers' })).toBe(true);
    expect(last().sent).toEqual([{ type: 'get_peers' }]);
  });

  it('reconnects with doubling delays capped at the maximum', () => {
    const { sockets, last } = setup();
    const delays: number[] = [];
    for (const expected of [100, 200, 350, 350]) {
      last().drop();
      const before = sockets.length;
      vi.advanceTimersByTime(expected - 1);
      expect(sockets).toHaveLength(before);
      vi.advanceTimersByTime(1);
      expect(sockets).toHaveLength(before + 1);
      delays.push(expected);
    }
    expect(delays).toHaveLength(4);
  });

  it('starts the backoff over once a connection opens', () => {
    const { sockets, last } = setup();
    last().drop();
    vi.advanceTimersByTime(100);
    last().drop();
    vi.advanceTimersByTime(200);
    last().open();
    last().drop();
    vi.advanceTimersByTime(100);
    expect(sockets).toHaveLength(4);
  });

  it('closes a socket that errors, which triggers the reconnect', () => {
    const { sockets, last, handlers } = setup();
    last().onerror?.();
    expect(handlers.onClose).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(100);
    expect(sockets).toHaveLength(2);
  });

  it('stops reconnecting after close, and drops a pending retry', () => {
    const { sockets, last, client } = setup();
    last().drop();
    client.close();
    vi.advanceTimersByTime(10_000);
    expect(sockets).toHaveLength(1);
    const open = setup();
    open.client.close();
    open.last().drop();
    vi.advanceTimersByTime(10_000);
    expect(open.sockets).toHaveLength(1);
  });

  it('ignores the late close of a socket that was already replaced', () => {
    const { sockets, last, client } = setup();
    const first = last();
    first.drop();
    vi.advanceTimersByTime(100);
    first.drop();
    vi.advanceTimersByTime(10_000);
    expect(sockets).toHaveLength(2);
    expect(client.send({ type: 'get_peers' })).toBe(false);
  });
});

describe('globalSocketFactory', () => {
  it('opens the global WebSocket for the url', () => {
    const created: string[] = [];
    vi.stubGlobal('WebSocket', class { constructor(readonly url: string) { created.push(url); } });
    expect(globalSocketFactory('ws://bridge')).toMatchObject({ url: 'ws://bridge' });
    expect(created).toEqual(['ws://bridge']);
    vi.unstubAllGlobals();
  });
});
