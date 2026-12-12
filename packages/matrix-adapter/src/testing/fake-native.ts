import type { SecurityStatus } from '@offline/messaging-domain';

import type { NativeChange, NativeClient, NativeEncryption, NativeEvent, NativeRoom } from '../native/sdk';
import type { FileSystemPort, SecretStore } from '../native/storage';
import { TimelineStore } from '../native/timeline-store';

export const SELF = '@me:hq.local';
export const PEER = '@ana:hq.local';

type EventInit = Partial<NativeEvent> & { uniqueId: string };

export const eventOf = (init: EventInit): NativeEvent => ({
  eventId: init.uniqueId,
  sender: PEER,
  ts: 1000,
  kind: 'text',
  body: `body ${init.uniqueId}`,
  sendState: null,
  sessionId: null,
  clientId: null,
  readBy: [],
  ...init,
});

class FakeEncryption implements NativeEncryption {
  status_: SecurityStatus = { encryptionReady: true, deviceVerified: true, backupEnabled: true };
  recoveryKey = 'EsTc fake recovery key';
  failWith: Error | null = null;
  readonly recovered: string[] = [];

  status = async () => this.guard(() => this.status_);
  enableRecovery = async () => this.guard(() => this.recoveryKey);
  recover = async (key: string) => void this.guard(() => this.recovered.push(key));

  private guard<T>(run: () => T): T {
    if (this.failWith) throw this.failWith;
    return run();
  }
}

type FakeRoomState = { room: Omit<NativeRoom, 'events'>; store: TimelineStore };

/** A NativeClient over in-memory rooms. Timelines go through the real TimelineStore, as the wrapper's do. */
export class FakeNativeClient implements NativeClient {
  readonly encryption = new FakeEncryption();
  readonly sent: Array<{ roomId: string; body: string; clientId: string }> = [];
  readonly paginated: number[] = [];
  readonly receipts: string[] = [];
  started = 0;
  stopped = 0;
  decryptionRetries = 0;
  failSend = false;
  failReceipt = false;
  older: EventInit[] = [];
  private counter = 0;
  private readonly states = new Map<string, FakeRoomState>();
  private readonly listeners = new Set<(change: NativeChange) => void>();

  addRoom(id: string, init: Partial<Omit<NativeRoom, 'id' | 'events'>> = {}) {
    this.states.set(id, { room: { id, name: 'Ana', unread: 0, isDirect: true, joined: true, canPaginateBack: false, ...init }, store: new TimelineStore() });
    return id;
  }

  rooms = () => [...this.states.keys()].map((id) => this.room(id) as NativeRoom);
  room = (id: string) => {
    const state = this.states.get(id);
    return state ? { ...state.room, events: state.store.events() } : null;
  };

  /** Applies the same diffs the real wrapper would, then announces the room as changed. */
  push(roomId: string, item: NativeEvent) {
    this.apply(roomId, [{ kind: 'pushBack', item }]);
  }

  replace(roomId: string, uniqueId: string, change: Partial<NativeEvent>) {
    const events = this.states.get(roomId)?.store.events() ?? [];
    const index = events.findIndex((event) => event.uniqueId === uniqueId);
    this.apply(roomId, [{ kind: 'set', index, item: { ...events[index], ...change } }]);
  }

  async sendText(roomId: string, body: string, clientId: string) {
    if (this.failSend) throw new Error('boom');
    this.sent.push({ roomId, body, clientId });
    this.states.get(roomId)?.store.expectLocal(clientId);
    this.counter += 1;
    this.push(roomId, eventOf({ uniqueId: `local-${this.counter}`, eventId: null, sender: SELF, body, sendState: 'sending' }));
  }

  async sendReadReceipt(_roomId: string, eventId: string) {
    if (this.failReceipt) throw new Error('boom');
    this.receipts.push(eventId);
  }

  async paginateBack(roomId: string, count: number) {
    this.paginated.push(count);
    const state = this.states.get(roomId);
    if (!state) return;
    this.apply(roomId, this.older.splice(0).reverse().map((init) => ({ kind: 'pushFront' as const, item: eventOf(init) })));
    state.room.canPaginateBack = false;
  }

  async retryDecryption() {
    this.decryptionRetries += 1;
  }

  subscribe(listener: (change: NativeChange) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async start() {
    this.started += 1;
  }

  async stop() {
    this.stopped += 1;
  }

  emit(change: NativeChange) {
    this.listeners.forEach((listener) => listener(change));
  }

  listenerCount = () => this.listeners.size;

  private apply(roomId: string, ops: Parameters<TimelineStore['apply']>[0]) {
    this.states.get(roomId)?.store.apply(ops);
    this.emit({ type: 'room', roomId });
  }
}

export class MemoryFiles implements FileSystemPort {
  readonly dirs = new Set<string>();
  ensureDir = async (path: string) => void this.dirs.add(path);
  removeDir = async (path: string) => void this.dirs.delete(path);
}

export class MemorySecrets implements SecretStore {
  readonly values = new Map<string, string>();
  get = async (key: string) => this.values.get(key) ?? null;
  set = async (key: string, value: string) => void this.values.set(key, value);
  remove = async (key: string) => void this.values.delete(key);
}
