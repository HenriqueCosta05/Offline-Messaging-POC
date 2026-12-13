import { Secret, type AuthSession } from '@offline/messaging-domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NativeChange } from './sdk';

const rec = vi.hoisted(() => ({ calls: [] as unknown[][], client: null as unknown }));

vi.mock('@unomed/react-native-matrix-sdk', async () => {
  const log = (name: string, ...args: unknown[]) => void rec.calls.push([name, ...args]);
  class ClientBuilder {
    homeserverUrl = (url: string) => (log('homeserverUrl', url), this);
    sqliteStore = (store: unknown) => (log('sqliteStore', store), this);
    slidingSyncVersionBuilder = (version: number) => (log('slidingSyncVersionBuilder', version), this);
    autoEnableCrossSigning = (on: boolean) => (log('autoEnableCrossSigning', on), this);
    autoEnableBackups = (on: boolean) => (log('autoEnableBackups', on), this);
    disableAutomaticTokenRefresh = () => (log('disableAutomaticTokenRefresh'), this);
    build = async () => rec.client;
  }
  class SqliteStoreBuilder {
    constructor(readonly data: string, readonly cache: string) {}
    passphrase = (value: string) => (log('passphrase', value), this);
  }
  const { sdkConstants } = await import('../testing/sdk-stand-in');
  return {
    ...sdkConstants(),
    ClientBuilder,
    SqliteStoreBuilder,
    MessageType: { Text: class { constructor(readonly inner: unknown) {} } },
    messageEventContentNew: (type: unknown) => ({ type }),
    RoomListEntriesDynamicFilterKind: { NonLeft: class {} },
  };
});

const { openNativeClient, RustClient } = await import('./real-client');

const session: AuthSession = { userId: '@me:hq', deviceId: 'DEV', serverUrl: 'https://hq.local', accessToken: Secret.of('tok'), expiresAt: null, renewal: { token: Secret.of('refresh'), endpoint: 'https://hq.local/t', clientId: null } };

const handle = () => ({ cancel: vi.fn(), isFinished: () => false });
const sdkItem = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    uniqueId: () => ({ id }),
    asEvent: () => ({
      eventOrTransactionId: { tag: 'EventId', inner: { eventId: `$${id}` } },
      sender: '@ana:hq',
      timestamp: 5n,
      content: { tag: 'MsgLike', inner: { content: { kind: { tag: 'Message', inner: { content: { msgType: { tag: 'Text' }, body: id } } } } } },
      readReceipts: new Map(),
      ...extra,
    }),
  }) as never;

function build() {
  const timeline = {
    addListener: vi.fn(async (listener: unknown) => ((timeline as { listener?: unknown }).listener = listener, handle())),
    send: vi.fn(async () => ({})),
    sendReadReceipt: vi.fn(async () => {}),
    paginateBackwards: vi.fn(async () => true),
    retryDecryption: vi.fn(),
    listener: undefined as undefined | { onUpdate: (diffs: unknown[]) => void },
  };
  const info = { displayName: 'Ana', notificationCount: 2n, isDirect: true, membership: 2 };
  const room = {
    id: () => '!dm',
    roomInfo: async () => info,
    subscribeToRoomInfoUpdates: vi.fn((listener: unknown) => ((room as { infoListener?: unknown }).infoListener = listener, handle())),
    timeline: async () => timeline,
    infoListener: undefined as undefined | { call: (info: unknown) => void },
  };
  const controller = { setFilter: vi.fn(), addOnePage: vi.fn() };
  const roomList: { listener?: { onUpdate: () => void } } = {};
  const sync = {
    start: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    state: vi.fn((observer: unknown) => ((sync as { observer?: unknown }).observer = observer, handle())),
    roomListService: () => ({
      allRooms: async () => ({ entriesWithDynamicAdapters: (_size: number, listener: { onUpdate: () => void }) => ((roomList.listener = listener), { controller: () => controller, entriesStream: handle }) }),
    }),
    observer: undefined as undefined | { onUpdate: (state: number) => void },
  };
  const encryption = { verificationState: () => 2, backupState: () => 2, enableRecovery: vi.fn(async () => 'RECOVERY'), recover: vi.fn(async () => {}) };
  const delegate: { value?: { didReceiveAuthError: (soft: boolean) => void } } = {};
  const sdk = {
    restoreSession: vi.fn(async () => {}),
    encryption: () => encryption,
    syncService: () => ({ finish: async () => sync }),
    rooms: () => [room],
    setDelegate: vi.fn((value: never) => ((delegate.value = value), handle())),
  };
  return { sdk, sync, timeline, room, roomList, controller, encryption, delegate };
}

async function started() {
  const parts = build();
  const client = new RustClient(parts.sdk as never);
  const changes: NativeChange[] = [];
  client.subscribe((change) => changes.push(change));
  await client.start();
  parts.roomList.listener?.onUpdate();
  await vi.waitFor(() => expect(parts.timeline.listener).toBeDefined());
  return { ...parts, client, changes };
}

beforeEach(() => void (rec.calls = []));

describe('openNativeClient', () => {
  it('builds on the account store with sliding sync discovered, restores the session, and gives the SDK no refresh token', async () => {
    const parts = build();
    rec.client = parts.sdk;
    const opened = await openNativeClient(session, { dataPath: '/d', cachePath: '/c', passphrase: Secret.of('store-key') });
    expect(opened).toBeInstanceOf(RustClient);
    expect(rec.calls.map((call) => call[0])).toEqual(['passphrase', 'homeserverUrl', 'sqliteStore', 'slidingSyncVersionBuilder', 'autoEnableCrossSigning', 'autoEnableBackups', 'disableAutomaticTokenRefresh']);
    expect(rec.calls[0]).toEqual(['passphrase', 'store-key']);
    expect(rec.calls[3]).toEqual(['slidingSyncVersionBuilder', 3]);
    expect(parts.sdk.restoreSession).toHaveBeenCalledWith({
      accessToken: 'tok', refreshToken: undefined, userId: '@me:hq', deviceId: 'DEV', homeserverUrl: 'https://hq.local', oauthData: undefined, slidingSyncVersion: 2,
    });
  });
});

describe('RustClient', () => {
  it('starts the sync service once, tracks the rooms it announces, and reports sync states', async () => {
    const { client, sync, changes, controller } = await started();
    await client.start();
    expect(sync.start).toHaveBeenCalledTimes(2);
    expect(controller.addOnePage).toHaveBeenCalledOnce();
    sync.observer?.onUpdate(2);
    expect(changes).toContainEqual({ type: 'sync', state: 'SYNCING' });
    expect(client.rooms().map((room) => [room.id, room.name, room.unread, room.isDirect, room.joined, room.canPaginateBack])).toEqual([['!dm', 'Ana', 2, true, true, true]]);
    expect(client.room('!none')).toBeNull();
  });

  it('turns timeline diffs into room events and announces the room', async () => {
    const { client, timeline, changes } = await started();
    timeline.listener?.onUpdate([{ tag: 'Append', inner: { values: [sdkItem('a'), sdkItem('b')] } }]);
    expect(client.room('!dm')?.events.map((event) => event.uniqueId)).toEqual(['a', 'b']);
    expect(changes).toContainEqual({ type: 'room', roomId: '!dm' });
  });

  it('refreshes the room fields when the room info changes', async () => {
    const { client, room, changes } = await started();
    room.infoListener?.call({ displayName: undefined, notificationCount: 0n, isDirect: false, membership: 3 });
    expect(client.room('!dm')).toMatchObject({ name: '!dm', unread: 0, isDirect: false, joined: false });
    expect(changes.filter((change) => change.type === 'room')).toHaveLength(1);
  });

  it('queues a text, and the local echo that follows carries the clientId', async () => {
    const { client, timeline } = await started();
    await client.sendText('!dm', 'oi', 'c-1');
    expect(timeline.send).toHaveBeenCalledWith({ type: { inner: { content: { body: 'oi', formatted: undefined } } } });
    const echo = sdkItem('local', { eventOrTransactionId: { tag: 'TransactionId', inner: { transactionId: 't' } }, localSendState: { tag: 'NotSentYet' } });
    timeline.listener?.onUpdate([{ tag: 'PushBack', inner: { value: echo } }]);
    expect(client.room('!dm')?.events[0]).toMatchObject({ clientId: 'c-1', sendState: 'sending', eventId: null });
  });

  it('gives up a send that failed and does not let it claim a later echo', async () => {
    const { client, timeline } = await started();
    timeline.send.mockRejectedValueOnce(new Error('boom'));
    await expect(client.sendText('!dm', 'oi', 'c-1')).rejects.toThrow('boom');
    timeline.listener?.onUpdate([{ tag: 'PushBack', inner: { value: sdkItem('local', { eventOrTransactionId: { tag: 'TransactionId', inner: { transactionId: 't' } } }) } }]);
    expect(client.room('!dm')?.events[0].clientId).toBeNull();
    await expect(client.sendText('!none', 'x', 'c-2')).rejects.toThrow('room_not_ready');
  });

  it('sends read receipts and pages back, remembering when the start of the room was reached', async () => {
    const { client, timeline } = await started();
    await client.sendReadReceipt('!dm', '$1');
    await client.sendReadReceipt('!none', '$1');
    expect(timeline.sendReadReceipt).toHaveBeenCalledWith(1, '$1');
    await client.paginateBack('!dm', 20);
    await client.paginateBack('!none', 20);
    expect(timeline.paginateBackwards).toHaveBeenCalledWith(20);
    expect(client.room('!dm')?.canPaginateBack).toBe(false);
  });

  it('retries decryption only for the sessions of undecryptable events', async () => {
    const { client, timeline } = await started();
    await client.retryDecryption();
    expect(timeline.retryDecryption).not.toHaveBeenCalled();
    const utd = (id: string, sessionId: string) =>
      sdkItem(id, { content: { tag: 'MsgLike', inner: { content: { kind: { tag: 'UnableToDecrypt', inner: { msg: { tag: 'MegolmV1AesSha2', inner: { sessionId } } } } } } } });
    timeline.listener?.onUpdate([{ tag: 'Append', inner: { values: [utd('a', 'S1'), utd('b', 'S1'), utd('c', 'S2')] } }]);
    await client.retryDecryption();
    expect(timeline.retryDecryption).toHaveBeenCalledWith(['S1', 'S2']);
  });

  it('exposes recovery and the security status', async () => {
    const { client, encryption } = await started();
    expect(await client.encryption.status()).toEqual({ encryptionReady: true, deviceVerified: true, backupEnabled: true });
    expect(await client.encryption.enableRecovery()).toBe('RECOVERY');
    await client.encryption.recover('typed');
    expect(encryption.recover).toHaveBeenCalledWith('typed');
  });

  it('reports an auth error from the SDK, stops sync, and drops listeners', async () => {
    const { client, delegate, sync, changes } = await started();
    delegate.value?.didReceiveAuthError(true);
    expect(changes).toContainEqual({ type: 'auth_error' });
    await client.stop();
    expect(sync.stop).toHaveBeenCalledOnce();
    const unsubscribe = client.subscribe(() => {});
    unsubscribe();
  });

  it('stops safely before it ever started', async () => {
    const parts = build();
    await expect(new RustClient(parts.sdk as never).stop()).resolves.toBeUndefined();
  });
});
