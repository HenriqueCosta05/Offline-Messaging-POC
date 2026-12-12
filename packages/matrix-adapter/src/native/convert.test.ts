import { describe, expect, it, vi } from 'vitest';

vi.mock('@unomed/react-native-matrix-sdk', async () => (await import('../testing/sdk-stand-in')).sdkConstants());

const { securityStatusOf, syncStateOf, toNativeEvent, toOp } = await import('./convert');

type Content = Record<string, unknown>;

const text = (tag: string, body = 'hi'): Content => ({ tag: 'MsgLike', inner: { content: { kind: { tag: 'Message', inner: { content: { msgType: { tag }, body } } } } } });

const item = (content: Content, extra: Record<string, unknown> = {}) =>
  ({
    uniqueId: () => ({ id: 'u1' }),
    asEvent: () => ({
      eventOrTransactionId: { tag: 'EventId', inner: { eventId: '$e' } },
      sender: '@ana:hq',
      timestamp: 1234n,
      content,
      readReceipts: new Map([['@me:hq', {}]]),
      ...extra,
    }),
  }) as never;

describe('toNativeEvent', () => {
  it('maps a text message', () => {
    expect(toNativeEvent(item(text('Text')))).toEqual({
      uniqueId: 'u1', eventId: '$e', sender: '@ana:hq', ts: 1234, kind: 'text', body: 'hi', sessionId: null, sendState: null, clientId: null, readBy: ['@me:hq'],
    });
  });

  it('reads notices and emotes as text, other message types as other', () => {
    expect(toNativeEvent(item(text('Notice')))?.kind).toBe('text');
    expect(toNativeEvent(item(text('Emote')))?.kind).toBe('text');
    expect(toNativeEvent(item(text('Image')))).toMatchObject({ kind: 'other', body: null });
  });

  it('maps an undecryptable event with its megolm session', () => {
    const utd = (msg: Content) => ({ tag: 'MsgLike', inner: { content: { kind: { tag: 'UnableToDecrypt', inner: { msg } } } } });
    expect(toNativeEvent(item(utd({ tag: 'MegolmV1AesSha2', inner: { sessionId: 'S1' } })))).toMatchObject({ kind: 'undecryptable', body: null, sessionId: 'S1' });
    expect(toNativeEvent(item(utd({ tag: 'Unknown' })))).toMatchObject({ kind: 'undecryptable', sessionId: null });
  });

  it('maps state events and redactions to other', () => {
    expect(toNativeEvent(item({ tag: 'State' }))?.kind).toBe('other');
    expect(toNativeEvent(item({ tag: 'MsgLike', inner: { content: { kind: { tag: 'Redacted' } } } }))?.kind).toBe('other');
  });

  it('has no event id for a local echo, and maps the send state', () => {
    const local = { eventOrTransactionId: { tag: 'TransactionId', inner: { transactionId: 't' } } };
    expect(toNativeEvent(item(text('Text'), { ...local, localSendState: { tag: 'NotSentYet' } }))).toMatchObject({ eventId: null, sendState: 'sending' });
    expect(toNativeEvent(item(text('Text'), { localSendState: { tag: 'SendingFailed' } }))?.sendState).toBe('failed');
    expect(toNativeEvent(item(text('Text'), { localSendState: { tag: 'Sent' } }))?.sendState).toBe('sent');
  });

  it('returns null for a virtual item', () => {
    expect(toNativeEvent({ uniqueId: () => ({ id: 'v' }), asEvent: () => undefined } as never)).toBeNull();
  });
});

describe('toOp', () => {
  const diff = (tag: string, inner?: Record<string, unknown>) => ({ tag, inner }) as never;
  const one = item(text('Text'));

  it('maps list diffs with their items', () => {
    expect(toOp(diff('Append', { values: [one] }))).toMatchObject({ kind: 'append', items: [{ uniqueId: 'u1' }] });
    expect(toOp(diff('Reset', { values: [] }))).toEqual({ kind: 'reset', items: [] });
    expect(toOp(diff('PushFront', { value: one }))).toMatchObject({ kind: 'pushFront', item: { uniqueId: 'u1' } });
    expect(toOp(diff('PushBack', { value: one }))).toMatchObject({ kind: 'pushBack' });
  });

  it('maps indexed diffs', () => {
    expect(toOp(diff('Insert', { index: 2, value: one }))).toMatchObject({ kind: 'insert', index: 2 });
    expect(toOp(diff('Set', { index: 1, value: one }))).toMatchObject({ kind: 'set', index: 1 });
    expect(toOp(diff('Remove', { index: 3 }))).toEqual({ kind: 'remove', index: 3 });
    expect(toOp(diff('Truncate', { length: 4 }))).toEqual({ kind: 'truncate', length: 4 });
  });

  it('maps the diffs without payload', () => {
    expect(['PopFront', 'PopBack', 'Clear'].map((tag) => toOp(diff(tag)).kind)).toEqual(['popFront', 'popBack', 'clear']);
  });
});

describe('states', () => {
  it('maps the sync service state to the sync state names', () => {
    expect([1, 2, 3, 4, 5].map((state) => syncStateOf(state))).toEqual(['STOPPED', 'SYNCING', 'STOPPED', 'ERROR', 'RECONNECTING']);
  });

  it('maps verification and backup to the security status', () => {
    expect(securityStatusOf(2 as never, 2 as never)).toEqual({ encryptionReady: true, deviceVerified: true, backupEnabled: true });
    expect(securityStatusOf(1 as never, 3 as never)).toEqual({ encryptionReady: false, deviceVerified: false, backupEnabled: false });
    expect(securityStatusOf(3 as never, 2 as never)).toEqual({ encryptionReady: true, deviceVerified: false, backupEnabled: true });
  });
});
