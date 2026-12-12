import { useCallback, useState } from 'react';

import { secretClipboard } from '@/adapters/clipboard/expo-clipboard';

/** Copies on an explicit call only; `copied` stays false when the clipboard refuses. */
export function useSecretCopy(clipboard = secretClipboard) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(
    (secret: string) => {
      clipboard.copy(secret).then(
        () => setCopied(true),
        () => setCopied(false),
      );
    },
    [clipboard],
  );
  return { copied, copy };
}
