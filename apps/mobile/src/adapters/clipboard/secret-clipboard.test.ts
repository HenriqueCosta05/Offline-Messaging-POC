import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CLEAR_AFTER_MS, createSecretClipboard } from '@/adapters/clipboard/secret-clipboard';

const fakeBoard = (initial = '') => {
  const board = { text: initial, writes: [] as string[] };
  const deps = {
    write: async (text: string) => void ((board.text = text), board.writes.push(text)),
    read: async () => board.text,
  };
  return { board, deps };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createSecretClipboard', () => {
  it('copies at once and clears after 60 seconds while the secret is still there', async () => {
    const { board, deps } = fakeBoard();
    await createSecretClipboard(deps).copy('KEY');
    expect(board.text).toBe('KEY');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS - 1);
    expect(board.text).toBe('KEY');
    await vi.advanceTimersByTimeAsync(1);
    expect(board.text).toBe('');
  });

  it('leaves the clipboard alone when the user copied something else meanwhile', async () => {
    const { board, deps } = fakeBoard();
    await createSecretClipboard(deps).copy('KEY');
    board.text = 'something else';
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS);
    expect(board.text).toBe('something else');
    expect(board.writes).toEqual(['KEY']);
  });

  it('restarts the countdown on a second copy', async () => {
    const { board, deps } = fakeBoard();
    const clipboard = createSecretClipboard(deps);
    await clipboard.copy('KEY');
    await vi.advanceTimersByTimeAsync(40_000);
    await clipboard.copy('KEY');
    await vi.advanceTimersByTimeAsync(40_000);
    expect(board.text).toBe('KEY');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(board.text).toBe('');
  });

  it('swallows a clipboard that cannot be read (the browser may deny it)', async () => {
    const { board, deps } = fakeBoard();
    const clipboard = createSecretClipboard({ ...deps, read: async () => Promise.reject(new Error('denied')) });
    await clipboard.copy('KEY');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS);
    expect(board.text).toBe('KEY');
  });

  it('does not copy when the write fails, so nothing is scheduled', async () => {
    const { deps } = fakeBoard();
    const write = vi.fn(async () => Promise.reject(new Error('no')));
    await expect(createSecretClipboard({ ...deps, write }).copy('KEY')).rejects.toThrow('no');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS);
    expect(write).toHaveBeenCalledOnce();
  });
});
