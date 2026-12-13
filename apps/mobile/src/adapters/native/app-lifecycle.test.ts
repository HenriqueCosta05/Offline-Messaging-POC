import { describe, expect, it, vi } from 'vitest';

const rn = vi.hoisted(() => ({ handler: null as null | ((state: string) => void), remove: vi.fn() }));
vi.mock('react-native', () => ({
  AppState: { addEventListener: (_event: string, handler: (state: string) => void) => ((rn.handler = handler), { remove: rn.remove }) },
}));

const { appLifecycle } = await import('@/adapters/native/app-lifecycle');

describe('appLifecycle', () => {
  it('reports active only in the foreground, and stops listening on cleanup', () => {
    const seen: boolean[] = [];
    const stop = appLifecycle.onActiveChange((active) => seen.push(active));
    ['active', 'inactive', 'background', 'active'].forEach((state) => rn.handler?.(state));
    expect(seen).toEqual([true, false, false, true]);
    stop();
    expect(rn.remove).toHaveBeenCalledOnce();
  });
});
