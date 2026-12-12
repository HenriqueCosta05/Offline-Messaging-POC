import type { SdkClient, SdkCrypto, SdkEvent, SdkEventName, SdkHandler, SdkRoom } from '../js/sdk';

export type EventInit = {
  id: string;
  sender: string;
  ts?: number;
  type?: string;
  body?: string;
  msgtype?: string;
  txnId?: string;
  status?: string | null;
  failedDecrypt?: boolean;
};

export class FakeEvent implements SdkEvent {
  status: string | null;
  constructor(
    private readonly init: EventInit,
    private readonly roomId: string,
  ) {
    this.status = init.status ?? null;
  }
  getId: SdkEvent['getId'] = () => this.init.id;
  getRoomId: SdkEvent['getRoomId'] = () => this.roomId;
  getSender: SdkEvent['getSender'] = () => this.init.sender;
  getTs = () => this.init.ts ?? 1000;
  getType = () => this.init.type ?? 'm.room.message';
  getContent: SdkEvent['getContent'] = () => ({ msgtype: this.init.msgtype ?? 'm.text', body: this.init.body ?? `body ${this.init.id}` });
  getTxnId = () => this.init.txnId;
  isDecryptionFailure = () => this.init.failedDecrypt ?? false;
  /** The keys arrived: the same event now reads as plain text. */
  decryptTo(body: string) {
    this.init.failedDecrypt = false;
    this.init.body = body;
  }
}

export class FakeRoom implements SdkRoom {
  readonly events: FakeEvent[] = [];
  readonly receipts = new Map<string, string>();
  token: string | null = null;
  older: EventInit[] = [];
  unread = 0;
  membership = 'join';
  members = ['@me:hq.local', '@ana:hq.local'];

  constructor(
    readonly roomId: string,
    public name = 'Ana',
  ) {}

  add(init: EventInit) {
    const event = new FakeEvent(init, this.roomId);
    this.events.push(event);
    return event;
  }

  getMyMembership = () => this.membership;
  getLiveTimeline = () => ({ getEvents: () => this.events, getPaginationToken: () => this.token });
  getJoinedMembers = () => this.members.map((userId) => ({ userId }));
  getLastUnthreadedReceiptFor = (userId: string) => {
    const eventId = this.receipts.get(userId);
    return eventId ? { eventId } : undefined;
  };
  getUnreadNotificationCount = () => this.unread;
}

class FakeCrypto implements SdkCrypto {
  crossSigning = true;
  verified: boolean | null = true;
  backup: string | null = 'v1';
  recoveryKey: string | undefined = 'EsTc fake recovery key';
  failWith: Error | null = null;
  readonly calls: string[] = [];
  stopped = false;

  private async step(name: string) {
    this.calls.push(name);
    if (this.failWith) throw this.failWith;
  }
  isCrossSigningReady = async () => this.crossSigning;
  getDeviceVerificationStatus = async () => (this.verified === null ? null : { crossSigningVerified: this.verified });
  getActiveSessionBackupVersion = async () => this.backup;
  bootstrapCrossSigning: SdkCrypto['bootstrapCrossSigning'] = async (options) => {
    await this.step('crossSigning');
    await options.authUploadDeviceSigningKeys?.(async () => {});
  };
  bootstrapSecretStorage: SdkCrypto['bootstrapSecretStorage'] = async (options) => {
    await this.step('secretStorage');
    await options.createSecretStorageKey?.();
  };
  createRecoveryKeyFromPassphrase = async () => ({ encodedPrivateKey: this.recoveryKey });
  loadSessionBackupPrivateKeyFromSecretStorage = () => this.step('loadBackupKey');
  restoreKeyBackup = async () => {
    await this.step('restoreBackup');
  };
  stop() {
    this.stopped = true;
  }
}

export class FakeClient implements SdkClient {
  readonly rooms = new Map<string, FakeRoom>();
  readonly sent: Array<{ roomId: string; body: string; txnId: string }> = [];
  readonly receipts: string[] = [];
  readonly decrypted: string[] = [];
  readonly tokens: string[] = [];
  readonly crypto = new FakeCrypto();
  direct: Record<string, unknown> | undefined;
  failSend = false;
  failReceipt = false;
  scrolled = 0;
  stopped = false;
  cleared = false;
  private readonly handlers = new Map<string, Set<SdkHandler>>();

  getDeviceId: SdkClient['getDeviceId'] = () => 'DEVICE';
  getRooms = () => [...this.rooms.values()];
  getRoom = (roomId: string) => this.rooms.get(roomId) ?? null;
  getAccountData = (type: string) => (type === 'm.direct' && this.direct ? { getContent: () => this.direct as Record<string, unknown> } : undefined);
  getCrypto: SdkClient['getCrypto'] = () => this.crypto;
  setAccessToken = (token: string) => void this.tokens.push(token);
  stopClient = () => {
    this.stopped = true;
  };
  clearStores = async () => {
    this.cleared = true;
  };

  addRoom(roomId: string, name?: string) {
    const room = new FakeRoom(roomId, name);
    this.rooms.set(roomId, room);
    return room;
  }

  async sendEvent(roomId: string, _type: 'm.room.message', content: { msgtype: 'm.text'; body: string }, txnId: string) {
    if (this.failSend) throw new Error('boom');
    this.sent.push({ roomId, body: content.body, txnId });
    return { event_id: `$sent-${txnId}` };
  }

  async sendReadReceipt(event: SdkEvent) {
    if (this.failReceipt) throw new Error('boom');
    this.receipts.push(event.getId() ?? '');
  }

  async scrollback(room: SdkRoom) {
    this.scrolled += 1;
    const fake = room as FakeRoom;
    fake.older.splice(0).forEach((init) => fake.events.unshift(new FakeEvent(init, fake.roomId)));
    fake.token = null;
  }

  async decryptEventIfNeeded(event: SdkEvent) {
    this.decrypted.push(event.getId() ?? '');
  }

  on(event: SdkEventName, handler: SdkHandler) {
    this.handlers.set(event, (this.handlers.get(event) ?? new Set()).add(handler));
  }

  off(event: SdkEventName, handler: SdkHandler) {
    this.handlers.get(event)?.delete(handler);
  }

  handlerCount = () => [...this.handlers.values()].reduce((sum, set) => sum + set.size, 0);

  emit(event: SdkEventName, ...args: unknown[]) {
    this.handlers.get(event)?.forEach((handler) => (handler as (...values: unknown[]) => void)(...args));
  }
}
