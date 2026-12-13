import { createI18n } from '@offline/i18n';
import type { Message } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { newestIncomingId, toBubbleProps, toThreadItems, toUndecryptableProps } from '@/lib/thread';

// The UI barrel loads the safe-area module, which only parses under Metro.
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'div' }));

const at = (id: string, senderId: string, sentAt: number, extra: Partial<Message> = {}): Message => ({
  id, conversationId: 'c', senderId, body: `b-${id}`, sentAt, deliveryStatus: 'delivered', clientId: `k-${id}`, transport: 'relay', ...extra,
});
const newestFirst = [at('3', 'me', 3000), at('2', 'ana', 2000), at('1', 'ana', 1000)];

describe('toThreadItems', () => {
  it('groups in time order and returns newest first with directions', () => {
    const items = toThreadItems(newestFirst, 'me');
    expect(items.map((i) => i.message.id)).toEqual(['3', '2', '1']);
    expect(items.map((i) => i.direction)).toEqual(['outgoing', 'incoming', 'incoming']);
    expect(items.map((i) => i.position)).toEqual(['single', 'last', 'first']);
  });

  it('does not mutate its input', () => {
    const copy = [...newestFirst];
    toThreadItems(newestFirst, 'me');
    expect(newestFirst).toEqual(copy);
  });
});

describe('toBubbleProps', () => {
  it('localizes status, retry and time', () => {
    const t = createI18n({ locale: 'pt-BR' }).getFixedT(null, 'chat') as never;
    const [item] = toThreadItems([at('9', 'me', 0, { deliveryStatus: 'failed' })], 'me');
    expect(toBubbleProps(item, 'pt-BR', t)).toMatchObject({
      text: 'b-9', status: 'failed', statusLabel: 'Não enviada', failedLabel: 'Não enviada', retryLabel: 'Toque para tentar de novo',
    });
  });
});

describe('newestIncomingId', () => {
  it('finds the newest message from someone else', () => {
    expect(newestIncomingId(newestFirst, 'me')).toBe('2');
    expect(newestIncomingId([at('1', 'me', 1)], 'me')).toBeUndefined();
  });
});

describe('toUndecryptableProps', () => {
  const i18n = createI18n({ locale: 'en' });
  const t = i18n.getFixedT(null, 'security') as never;
  const item = toThreadItems([at('9', 'ana', 5000, { decryptionState: 'undecryptable' })], 'me')[0];

  it('explains the missing keys and offers the security screen only when it exists', () => {
    const withAction = toUndecryptableProps(item, 'en', t, true);
    expect(withAction).toMatchObject({ text: expect.stringContaining("can't be read"), actionLabel: 'Open security' });
    expect(toUndecryptableProps(item, 'en', t, false)).not.toHaveProperty('actionLabel');
  });
});
