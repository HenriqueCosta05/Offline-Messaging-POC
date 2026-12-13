import * as Clipboard from 'expo-clipboard';

import { createSecretClipboard } from '@/adapters/clipboard/secret-clipboard';

export const secretClipboard = createSecretClipboard({ write: (text) => Clipboard.setStringAsync(text).then(() => undefined), read: () => Clipboard.getStringAsync() });
