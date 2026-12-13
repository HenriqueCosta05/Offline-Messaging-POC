export const CLEAR_AFTER_MS = 60_000;

export type ClipboardDeps = { write: (text: string) => Promise<void>; read: () => Promise<string> };
export type SecretClipboard = { copy: (secret: string) => Promise<void> };

/** Copies on request and, best effort, empties the clipboard after 60 s if it still holds the same secret. */
export function createSecretClipboard({ write, read }: ClipboardDeps): SecretClipboard {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clearIfUnchanged = async (secret: string) => {
    if ((await read()) === secret) await write('');
  };
  return {
    copy: async (secret) => {
      await write(secret);
      clearTimeout(timer);
      timer = setTimeout(() => void clearIfUnchanged(secret).catch(() => {}), CLEAR_AFTER_MS);
    },
  };
}
