import {
  advanceDeliveryStatus,
  MessagingFailure,
  type Conversation,
  type ConversationId,
  type DeliveryStatus,
  type Message,
  type MessageDraft,
  type MessagePage,
  type MessagingListener,
  type MessagingPort,
} from '@offline/messaging-domain';

import { EventHub } from '../shared/event-hub';
import { connectionFor, toConversation, toMessage } from '../shared/mapping';
import { backfill, pageBefore } from '../shared/paging';
import type { NativeChange, NativeClient, NativeRoom } from './sdk';
import { coveredIds, nativeEventToWire, nativeRoomToWire } from './wire';

export type NativeMessagingOptions = {
  now?: () => number;
  /** Called when the server rejects the access token. */
  onAuthError?: () => void;
};

/** MessagingPort over matrix-rust-sdk: sliding sync, read receipts, encrypted rooms. */
export class NativeMessaging implements MessagingPort {
  private readonly hub = new EventHub();
  private readonly inflight = new Map<string, Promise<Message>>();
  private readonly lastStatus = new Map<string, DeliveryStatus>();
  private readonly lastSeen = new Map<string, string>();
  private readonly now: () => number;
  private ready: Promise<NativeClient>;
  private client: NativeClient | null = null;
  private unsubscribe: (() => void) | null = null;
  private generation = 0;

  constructor(
    readonly selfId: string,
    source: Promise<NativeClient>,
    private readonly options: NativeMessagingOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.ready = this.bind(source);
  }

  connectionStatus = () => this.hub.connectionStatus();

  subscribe = (listener: MessagingListener) => this.hub.subscribe(listener);

  /** Moves the port onto a new client (after the session was renewed); listeners and history of reports stay. */
  use(source: Promise<NativeClient>) {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.client = null;
    this.ready = this.bind(source);
  }

  detach() {
    this.generation += 1;
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.hub.clear();
  }

  async listConversations(): Promise<Conversation[]> {
    const client = await this.ready;
    return client.rooms().filter((room) => room.joined).map((room) => this.conversationOf(room)).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listMessages(conversationId: ConversationId, { before, limit }: MessagePage): Promise<Message[]> {
    const client = await this.ready;
    this.roomOrFail(client, conversationId);
    await backfill(
      {
        messages: () => this.messagesOf(this.roomOrFail(client, conversationId)),
        hasMore: () => this.roomOrFail(client, conversationId).canPaginateBack,
        fetchMore: () => client.paginateBack(conversationId, limit),
      },
      before,
      limit,
    );
    return pageBefore(this.messagesOf(this.roomOrFail(client, conversationId)), before, limit);
  }

  sendMessage(draft: MessageDraft): Promise<Message> {
    const running = this.inflight.get(draft.clientId) ?? this.send(draft);
    this.inflight.set(draft.clientId, running);
    const clear = () => void this.inflight.delete(draft.clientId);
    running.then(clear, clear);
    return running;
  }

  async markRead(conversationId: ConversationId, upTo: string): Promise<void> {
    const client = await this.ready;
    const event = this.roomOrFail(client, conversationId).events.find((candidate) => candidate.eventId === upTo);
    if (!event?.eventId) throw new MessagingFailure('read_rejected');
    await client.sendReadReceipt(conversationId, event.eventId).catch(() => {
      throw new MessagingFailure('read_rejected');
    });
  }

  /** Asks the SDK to decrypt again, after keys arrived (for example from a key backup). */
  async retryUndecryptable(): Promise<void> {
    await (await this.ready).retryDecryption();
  }

  private bind(source: Promise<NativeClient>): Promise<NativeClient> {
    const generation = (this.generation += 1);
    const bound = source.then((client) => {
      if (generation !== this.generation) return client;
      this.client = client;
      this.unsubscribe = client.subscribe(this.onChange);
      return client;
    });
    bound.catch(() => {}); // each port call re-throws it; this only stops an unhandled rejection
    return bound;
  }

  private async send(draft: MessageDraft): Promise<Message> {
    const client = await this.ready;
    const room = this.roomOrFail(client, draft.conversationId);
    const known = this.messagesOf(room).find((message) => message.clientId === draft.clientId && message.deliveryStatus !== 'failed');
    if (known) return known;
    await client.sendText(room.id, draft.body, draft.clientId).catch(() => {
      throw new MessagingFailure('send_rejected');
    });
    const echoed = this.messagesOf(this.roomOrFail(client, draft.conversationId)).find((message) => message.clientId === draft.clientId);
    return echoed ?? { ...draft, id: draft.clientId, sentAt: this.now(), deliveryStatus: 'pending', transport: 'relay' };
  }

  private readonly onChange = (change: NativeChange) => {
    if (change.type === 'sync') return this.hub.setStatus(connectionFor(change.state));
    if (change.type === 'auth_error') return this.options.onAuthError?.();
    const room = this.client?.room(change.roomId);
    if (room?.joined) this.publish(room);
  };

  private publish(room: NativeRoom) {
    const covered = coveredIds(room, this.selfId);
    for (const message of this.messagesOf(room)) {
      this.emitIfChanged(message);
      this.hub.reportDelivered(message, this.selfId, covered);
    }
    this.hub.emit({ type: 'conversation_updated', conversation: this.conversationOf(room) });
  }

  /** A message is announced again only when it changed; `messagesOf` already keeps its status from moving backwards. */
  private emitIfChanged(message: Message) {
    this.lastStatus.set(message.clientId, message.deliveryStatus);
    const signature = [message.id, message.deliveryStatus, message.body, message.decryptionState ?? ''].join('|');
    if (this.lastSeen.get(message.clientId) === signature) return;
    this.lastSeen.set(message.clientId, signature);
    this.hub.emit({ type: 'message_received', message });
  }

  private roomOrFail(client: NativeClient, id: ConversationId): NativeRoom {
    const room = client.room(id);
    if (!room?.joined) throw new MessagingFailure('conversation_not_found');
    return room;
  }

  /** Oldest first. */
  private messagesOf(room: NativeRoom): Message[] {
    const delivery = { selfId: this.selfId, covered: coveredIds(room, this.selfId) };
    const mapped = room.events.map((event) => toMessage(nativeEventToWire(event, room.id), delivery));
    return mapped.filter((message): message is Message => message !== null).map((message) => this.advanced(message));
  }

  private advanced(message: Message): Message {
    const status = advanceDeliveryStatus(this.lastStatus.get(message.clientId) ?? 'pending', message.deliveryStatus);
    return status === message.deliveryStatus ? message : { ...message, deliveryStatus: status };
  }

  private conversationOf(room: NativeRoom): Conversation {
    const direct = new Set(room.isDirect ? [room.id] : []);
    return toConversation(nativeRoomToWire(room), direct, this.messagesOf(room).at(-1), this.now());
  }
}
