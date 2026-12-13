import { afterEach, describe, expect, it, vi } from 'vitest';

import { CLEAR_AFTER_MS } from '@/adapters/clipboard/secret-clipboard';

const expo = vi.hoisted(() => ({ setStringAsync: vi.fn(async () => true), getStringAsync: vi.fn(async () => 'KEY') }));
vi.mock('expo-clipboard', () => expo);

const { secretClipboard } = await import('@/adapters/clipboard/expo-clipboard');

afterEach(() => vi.useRealTimers());

describe('secretClipboard (expo-clipboard)', () => {
  it('writes the secret, then reads and clears it after the delay', async () => {
    vi.useFakeTimers();
    await secretClipboard.copy('KEY');
    expect(expo.setStringAsync).toHaveBeenLastCalledWith('KEY');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS);
    expect(expo.getStringAsync).toHaveBeenCalledOnce();
    expect(expo.setStringAsync).toHaveBeenLastCalledWith('');
  });
});
