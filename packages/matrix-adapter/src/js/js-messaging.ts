import {
  MessagingFailure,
  type ConnectionStatus,
  type Conversation,
  type ConversationId,
  type Message,
  type MessageDraft,
  type MessagePage,
  type MessagingEvent,
  type MessagingListener,
  type MessagingPort,
} from '@offline/messaging-domain';

import { connectionFor, directRoomIds, toConversation, toMessage } from '../shared/mapping';
import type { SdkClient, SdkEvent, SdkRoom } from './sdk';
import { coveredIds, eventToWire, roomToWire } from './wire';

const MAX_PAGES = 10;
const UNKNOWN_TOKEN = 'M_UNKNOWN_TOKEN';

export type JsMessagingOptions = {
  /** Resolves once the crypto store is open and sync has started. */
  ready: Promise<void>;
  now?: () => number;
  /** Called when the server rejects the access token. */
  onTokenRejected?: () => void;
};

type SyncData = { error?: { errcode?: string } } | undefined;

/** MessagingPort over matrix-js-sdk: classic `/sync`, `m.read` receipts, encrypted rooms. */
export class JsMessaging implements MessagingPort {
  private status: ConnectionStatus = 'reconnecting';
  private readonly listeners = new Set<MessagingListener>();
  private readonly reportedDelivered = new Set<string>();
  private readonly now: () => number;

  constructor(
    private readonly client: SdkClient,
    readonly selfId: string,
    private readonly options: JsMessagingOptions,
  ) {
    this.now = options.now ?? Date.now;
    client.on('sync', this.onSync);
    client.on('Room.timeline', this.onTimeline);
    client.on('Room.receipt', this.onReceipt);
    client.on('Event.decrypted', this.onDecrypted);
    client.on('accountData', this.onAccountData);
  }

  connectionStatus = () => this.status;

  subscribe(listener: MessagingListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  detach() {
    this.client.off('sync', this.onSync);
    this.client.off('Room.timeline', this.onTimeline);
    this.client.off('Room.receipt', this.onReceipt);
    this.client.off('Event.decrypted', this.onDecrypted);
    this.client.off('accountData', this.onAccountData);
    this.listeners.clear();
  }

  async listConversations(): Promise<Conversation[]> {
    await this.options.ready;
    const direct = this.directIds();
    return this.joinedRooms().map((room) => this.conversationOf(room, direct)).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listMessages(conversationId: ConversationId, { before, limit }: MessagePage): Promise<Message[]> {
    await this.options.ready;
    const room = this.roomOrFail(conversationId);
    await this.loadOlder(room, before, limit);
    const all = this.messagesOf(room);
    const end = before ? all.findIndex((message) => message.id === before) : all.length;
    if (end < 0) return [];
    return all.slice(Math.max(0, end - limit), end).reverse();
  }

  async sendMessage(draft: MessageDraft): Promise<Message> {
    await this.options.ready;
    const room = this.roomOrFail(draft.conversationId);
    const known = this.messagesOf(room).find((message) => message.clientId === draft.clientId && message.deliveryStatus !== 'pending');
    if (known) return known;
    try {
      const sent = await this.client.sendEvent(room.roomId, 'm.room.message', { msgtype: 'm.text', body: draft.body }, draft.clientId);
      return { ...draft, id: sent.event_id, sentAt: this.now(), deliveryStatus: 'sent', transport: 'relay' };
    } catch {
      throw new MessagingFailure('send_rejected');
    }
  }

  async markRead(conversationId: ConversationId, upTo: string): Promise<void> {
    await this.options.ready;
    const room = this.roomOrFail(conversationId);
    const event = room.getLiveTimeline().getEvents().find((candidate) => candidate.getId() === upTo);
    if (!event) throw new MessagingFailure('read_rejected');
    await this.client.sendReadReceipt(event).catch(() => {
      throw new MessagingFailure('read_rejected');
    });
  }

  /** Asks the SDK to decrypt again, after keys arrived (for example from a key backup). */
  async retryUndecryptable(): Promise<void> {
    const failed = this.joinedRooms().flatMap((room) => room.getLiveTimeline().getEvents()).filter((event) => event.isDecryptionFailure());
    await Promise.all(failed.map((event) => this.client.decryptEventIfNeeded(event)));
  }

  private emit(event: MessagingEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  private setStatus(status: ConnectionStatus) {
    if (status === this.status) return;
    this.status = status;
    this.emit({ type: 'connection_changed', status });
  }

  private readonly onSync = (state: string, _previous: unknown, data: SyncData) => {
    this.setStatus(connectionFor(state));
    if (state === 'ERROR' && data?.error?.errcode === UNKNOWN_TOKEN) this.options.onTokenRejected?.();
  };

  private readonly onTimeline = (event: SdkEvent, room: SdkRoom | undefined, toStart?: boolean) => {
    if (toStart || !room) return;
    this.publish(event, room);
  };

  private readonly onDecrypted = (event: SdkEvent) => {
    const room = this.client.getRoom(event.getRoomId() ?? '');
    if (room) this.publish(event, room);
  };

  private readonly onReceipt = (_event: SdkEvent, room: SdkRoom) => {
    if (room.getMyMembership() !== 'join') return;
    const covered = coveredIds(room, this.selfId);
    for (const message of this.messagesOf(room)) this.reportDelivered(message, covered);
    this.emit({ type: 'conversation_updated', conversation: this.conversationOf(room, this.directIds()) });
  };

  private readonly onAccountData = (event: { getType(): string }) => {
    if (event.getType() !== 'm.direct') return;
    const direct = this.directIds();
    this.joinedRooms().forEach((room) => this.emit({ type: 'conversation_updated', conversation: this.conversationOf(room, direct) }));
  };

  private reportDelivered(message: Message, covered: Set<string>) {
    if (message.senderId !== this.selfId || !covered.has(message.id) || this.reportedDelivered.has(message.id)) return;
    this.reportedDelivered.add(message.id);
    this.emit({ type: 'delivery_updated', conversationId: message.conversationId, messageId: message.id, clientId: message.clientId, status: 'delivered' });
  }

  private publish(event: SdkEvent, room: SdkRoom) {
    if (room.getMyMembership() !== 'join') return;
    const message = toMessage(eventToWire(event), { selfId: this.selfId, covered: coveredIds(room, this.selfId) });
    if (!message) return;
    this.emit({ type: 'message_received', message });
    this.emit({ type: 'conversation_updated', conversation: this.conversationOf(room, this.directIds()) });
  }

  private roomOrFail(id: ConversationId): SdkRoom {
    const room = this.client.getRoom(id);
    if (!room || room.getMyMembership() !== 'join') throw new MessagingFailure('conversation_not_found');
    return room;
  }

  private joinedRooms() {
    return this.client.getRooms().filter((room) => room.getMyMembership() === 'join');
  }

  private directIds() {
    return directRoomIds(this.client.getAccountData('m.direct')?.getContent());
  }

  /** Oldest first. */
  private messagesOf(room: SdkRoom): Message[] {
    const delivery = { selfId: this.selfId, covered: coveredIds(room, this.selfId) };
    const mapped = room.getLiveTimeline().getEvents().map((event) => toMessage(eventToWire(event), delivery));
    return mapped.filter((message): message is Message => message !== null);
  }

  private conversationOf(room: SdkRoom, direct: Set<string>): Conversation {
    const last = this.messagesOf(room).at(-1);
    return toConversation(roomToWire(room, this.selfId), direct, last, this.now());
  }

  /** Pages backwards (`/messages`) until `limit` messages older than `before` are in the timeline. */
  private async loadOlder(room: SdkRoom, before: string | undefined, limit: number) {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const all = this.messagesOf(room);
      const end = before ? all.findIndex((message) => message.id === before) : all.length;
      const hasMore = room.getLiveTimeline().getPaginationToken('b') !== null;
      if (end < 0 || end >= limit || !hasMore) return;
      await this.client.scrollback(room, limit);
    }
  }
}
