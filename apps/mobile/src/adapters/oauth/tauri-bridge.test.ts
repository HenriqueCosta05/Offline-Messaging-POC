import { describe, expect, it, vi } from 'vitest';

import { detectTauri } from '@/adapters/oauth/tauri-bridge';

describe('detectTauri', () => {
  it('is null in a plain browser or when the global is incomplete', () => {
    expect(detectTauri({})).toBeNull();
    expect(detectTauri({ __TAURI__: {} })).toBeNull();
    expect(detectTauri({ __TAURI__: { core: { invoke: vi.fn() } } })).toBeNull();
  });

  it('opens URLs through the open_external command', async () => {
    const invoke = vi.fn(async () => undefined);
    const bridge = detectTauri({ __TAURI__: { core: { invoke }, event: { listen: vi.fn() } } })!;
    await bridge.openExternal('https://account.matrix.org/authorize');
    expect(invoke).toHaveBeenCalledWith('open_external', { url: 'https://account.matrix.org/authorize' });
  });

  it('passes only string payloads of oauth-redirect events to the handler', async () => {
    const unlisten = () => undefined;
    const listen = vi.fn(async (_name: string, _handler: (event: { payload: unknown }) => void) => unlisten);
    const bridge = detectTauri({ __TAURI__: { core: { invoke: vi.fn() }, event: { listen } } })!;
    const handler = vi.fn();
    expect(await bridge.onRedirect(handler)).toBe(unlisten);
    const emit = listen.mock.calls[0]![1];
    expect(listen.mock.calls[0]![0]).toBe('oauth-redirect');
    emit({ payload: 'scheme:/cb' });
    emit({ payload: 42 });
    expect(handler.mock.calls).toEqual([['scheme:/cb']]);
  });

  it('defaults to the global scope', () => {
    expect(detectTauri()).toBeNull();
  });
});
