import {
  ClientBuilder,
  messageEventContentNew,
  Membership,
  MessageType,
  ReceiptType,
  RoomListEntriesDynamicFilterKind,
  SlidingSyncVersion,
  SlidingSyncVersionBuilder,
  SqliteStoreBuilder,
  type ClientLike,
  type RoomLike,
  type SyncServiceLike,
  type TaskHandleLike,
  type TimelineLike,
} from '@unomed/react-native-matrix-sdk';

import { securityStatusOf, syncStateOf, toOp } from './convert';
import type { OpenNativeClient } from './create-native-messaging';
import type { NativeChange, NativeClient, NativeEncryption, NativeRoom } from './sdk';
import { TimelineStore } from './timeline-store';

const ROOM_PAGE = 50;

type Tracked = { room: RoomLike; store: TimelineStore; meta: Omit<NativeRoom, 'events'>; timeline: TimelineLike | null };

/** Opens the Rust client on the account's store and restores the session; sliding sync (MSC4186) is discovered from the server. */
export const openNativeClient: OpenNativeClient = async (session, { dataPath, cachePath, passphrase }) => {
  const store = new SqliteStoreBuilder(dataPath, cachePath).passphrase(passphrase.reveal());
  const sdk = await new ClientBuilder()
    .homeserverUrl(session.serverUrl)
    .sqliteStore(store)
    .slidingSyncVersionBuilder(SlidingSyncVersionBuilder.DiscoverNative)
    .autoEnableCrossSigning(true)
    .autoEnableBackups(true)
    .disableAutomaticTokenRefresh()
    .build();
  await sdk.restoreSession({
    accessToken: session.accessToken.reveal(),
    refreshToken: undefined,
    userId: session.userId,
    deviceId: session.deviceId,
    homeserverUrl: session.serverUrl,
    oauthData: undefined,
    slidingSyncVersion: SlidingSyncVersion.Native,
  });
  return new RustClient(sdk);
};

/** NativeClient over the uniffi bindings. Device-only code: unit tests drive it through a mocked module. */
export class RustClient implements NativeClient {
  readonly encryption: NativeEncryption;
  private sync: SyncServiceLike | null = null;
  private readonly tracked = new Map<string, Tracked>();
  private readonly listeners = new Set<(change: NativeChange) => void>();
  private readonly handles: TaskHandleLike[] = []; // dropping a handle cancels its task

  constructor(private readonly sdk: ClientLike) {
    const enc = sdk.encryption();
    this.encryption = {
      status: async () => securityStatusOf(enc.verificationState(), enc.backupState()),
      enableRecovery: () => enc.enableRecovery(true, undefined, { onUpdate: () => {} }),
      recover: (key) => enc.recover(key),
    };
    const delegate = sdk.setDelegate({ didReceiveAuthError: () => this.emit({ type: 'auth_error' }), onBackgroundTaskErrorReport: () => {} });
    if (delegate) this.handles.push(delegate);
  }

  rooms = () => [...this.tracked.keys()].map((id) => this.room(id) as NativeRoom);

  room(roomId: string): NativeRoom | null {
    const entry = this.tracked.get(roomId);
    return entry ? { ...entry.meta, events: entry.store.events() } : null;
  }

  async sendText(roomId: string, body: string, clientId: string) {
    const entry = this.tracked.get(roomId);
    if (!entry?.timeline) throw new Error('room_not_ready');
    entry.store.expectLocal(clientId);
    const content = messageEventContentNew(new MessageType.Text({ content: { body, formatted: undefined } }));
    await entry.timeline.send(content).catch((error: unknown) => {
      entry.store.cancelExpect(clientId);
      throw error;
    });
  }

  async sendReadReceipt(roomId: string, eventId: string) {
    await this.tracked.get(roomId)?.timeline?.sendReadReceipt(ReceiptType.Read, eventId);
  }

  async paginateBack(roomId: string, count: number) {
    const entry = this.tracked.get(roomId);
    if (!entry?.timeline) return;
    const hitStart = await entry.timeline.paginateBackwards(count);
    entry.meta.canPaginateBack = !hitStart;
  }

  async retryDecryption() {
    for (const { store, timeline } of this.tracked.values()) {
      const sessions = store.events().flatMap((event) => (event.kind === 'undecryptable' && event.sessionId ? [event.sessionId] : []));
      if (sessions.length > 0) timeline?.retryDecryption([...new Set(sessions)]);
    }
  }

  subscribe(listener: (change: NativeChange) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async start() {
    if (!this.sync) await this.openSync();
    await this.sync?.start();
  }

  async stop() {
    await this.sync?.stop();
  }

  private emit(change: NativeChange) {
    this.listeners.forEach((listener) => listener(change));
  }

  private async openSync() {
    const sync = await this.sdk.syncService().finish();
    this.sync = sync;
    this.handles.push(sync.state({ onUpdate: (state) => this.emit({ type: 'sync', state: syncStateOf(state) }) }));
    const list = await sync.roomListService().allRooms();
    const entries = list.entriesWithDynamicAdapters(ROOM_PAGE, { onUpdate: () => this.discover() });
    entries.controller().setFilter(new RoomListEntriesDynamicFilterKind.NonLeft());
    entries.controller().addOnePage();
    this.handles.push(entries.entriesStream());
  }

  /** The room list only tells us something changed; the client knows which rooms exist. */
  private discover() {
    for (const room of this.sdk.rooms()) if (!this.tracked.has(room.id())) void this.track(room);
  }

  private async track(room: RoomLike) {
    const info = await room.roomInfo();
    const entry: Tracked = { room, store: new TimelineStore(), timeline: null, meta: this.metaOf(room.id(), info) };
    this.tracked.set(room.id(), entry);
    this.handles.push(room.subscribeToRoomInfoUpdates({ call: (next) => this.updateMeta(entry, next) }));
    entry.timeline = await room.timeline();
    this.handles.push(
      await entry.timeline.addListener({
        onUpdate: (diffs) => {
          entry.store.apply(diffs.map(toOp));
          this.emit({ type: 'room', roomId: room.id() });
        },
      }),
    );
  }

  private metaOf(id: string, info: Awaited<ReturnType<RoomLike['roomInfo']>>): Tracked['meta'] {
    return { id, name: info.displayName ?? id, unread: Number(info.notificationCount), isDirect: info.isDirect, joined: info.membership === Membership.Joined, canPaginateBack: true };
  }

  private updateMeta(entry: Tracked, info: Awaited<ReturnType<RoomLike['roomInfo']>>) {
    entry.meta = { ...this.metaOf(entry.meta.id, info), canPaginateBack: entry.meta.canPaginateBack };
    this.emit({ type: 'room', roomId: entry.meta.id });
  }
}
