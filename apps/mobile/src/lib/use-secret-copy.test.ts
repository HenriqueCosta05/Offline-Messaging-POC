// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/adapters/clipboard/expo-clipboard', () => ({ secretClipboard: { copy: vi.fn() } }));
const { useSecretCopy } = await import('@/lib/use-secret-copy');

describe('useSecretCopy', () => {
  it('flags the copy once the clipboard accepted the secret', async () => {
    const clipboard = { copy: vi.fn(async () => {}) };
    const { result } = renderHook(() => useSecretCopy(clipboard));
    expect(result.current.copied).toBe(false);
    act(() => result.current.copy('KEY'));
    await waitFor(() => expect(result.current.copied).toBe(true));
    expect(clipboard.copy).toHaveBeenCalledWith('KEY');
  });

  it('stays not copied when the clipboard refuses', async () => {
    const clipboard = { copy: vi.fn(async () => Promise.reject(new Error('no'))) };
    const { result } = renderHook(() => useSecretCopy(clipboard));
    act(() => result.current.copy('KEY'));
    await waitFor(() => expect(clipboard.copy).toHaveBeenCalled());
    expect(result.current.copied).toBe(false);
  });
});
