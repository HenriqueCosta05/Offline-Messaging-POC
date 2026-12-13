import {
  advanceDeliveryStatus,
  MessagingFailure,
  type ConnectionStatus,
  type Conversation,
  type ConversationId,
  type DeliveryStatus,
  type Message,
  type MessageDraft,
  type MessagePage,
  type MessagingEvent,
  type MessagingListener,
  type MessagingPort,
} from '@offline/messaging-domain';

import { connectBridge, DEFAULT_BACKOFF, type Backoff, type BridgeClient, type SocketFactory } from './bridge-socket';
import { isMeshAddress, parseFrame, type ServerFrame } from './frames';
import { MeshBook } from './mesh-book';

export type MeshMessagingOptions = {
  url: string;
  /** The account id; it tells our messages from the peers'. */
  selfId: string;
  createSocket: SocketFactory;
  backoff?: Backoff;
  clock?: () => number;
  /** Bridge errors no message can be blamed for (see `handleError`). */
  onProtocolError?: (code: string, message: string) => void;
};

export type MeshMessaging = { messaging: MessagingPort; dispose: () => void };

/** A failure the bridge reports is final unless the peer already confirmed delivery. */
const settle = (current: DeliveryStatus, next: DeliveryStatus): DeliveryStatus =>
  next === 'failed' && current !== 'delivered' ? 'failed' : advanceDeliveryStatus(current, next);

class MeshMessagingPort implements MessagingPort {
  private readonly book: MeshBook;
  private readonly listeners = new Set<MessagingListener>();
  private readonly client: BridgeClient;
  private readonly now: () => number;
  private status: ConnectionStatus = 'reconnecting';
  private disposed = false;

  constructor(private readonly options: MeshMessagingOptions) {
    this.book = new MeshBook(options.selfId);
    this.now = options.clock ?? Date.now;
    this.client = connectBridge(options.url, options.createSocket, options.backoff ?? DEFAULT_BACKOFF, {
      onOpen: () => this.onOpen(),
      onClose: () => this.setStatus(this.disposed ? 'offline' : 'reconnecting'),
      onMessage: (data) => this.onFrame(parseFrame(data)),
    });
  }

  get selfId() {
    return this.options.selfId;
  }

  connectionStatus() {
    return this.status;
  }

  async listConversations(): Promise<Conversation[]> {
    return this.book.list();
  }

  async listMessages(conversationId: ConversationId, page: MessagePage): Promise<Message[]> {
    this.require(conversationId);
    return this.book.page(conversationId, page);
  }

  async sendMessage(draft: MessageDraft): Promise<Message> {
    this.require(draft.conversationId);
    const known = this.book.find(draft.clientId);
    if (known) return known;
    this.queue(draft);
    this.flush();
    return this.book.find(draft.clientId) as Message;
  }

  async markRead(conversationId: ConversationId, upTo: string): Promise<void> {
    this.require(conversationId);
    if (!this.book.markRead(conversationId, upTo)) throw new MessagingFailure('read_rejected');
    this.emitConversation(conversationId);
  }

  subscribe(listener: MessagingListener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  dispose() {
    this.disposed = true;
    this.listeners.clear();
    this.client.close();
    this.status = 'offline';
  }

  private require(id: ConversationId) {
    if (!this.book.has(id)) throw new MessagingFailure('conversation_not_found');
  }

  private emit(event: MessagingEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  private setStatus(status: ConnectionStatus) {
    if (status === this.status) return;
    this.status = status;
    this.emit({ type: 'connection_changed', status });
  }

  private onOpen() {
    this.setStatus('mesh_only');
    this.flush();
  }

  private emitConversation(id: ConversationId) {
    const conversation = this.book.get(id);
    if (conversation) this.emit({ type: 'conversation_updated', conversation });
  }

  private queue(draft: MessageDraft) {
    const message: Message = {
      id: draft.clientId,
      conversationId: draft.conversationId,
      senderId: draft.senderId,
      body: draft.body,
      sentAt: this.now(),
      deliveryStatus: 'pending',
      clientId: draft.clientId,
      transport: 'mesh',
    };
    this.book.add(message);
    this.emit({ type: 'message_received', message });
    this.emitConversation(message.conversationId);
  }

  /** Sends the pending messages oldest first; stops at the first one the socket refuses. */
  private flush() {
    for (const message of this.book.outbox()) {
      const command = { type: 'send_message', id: message.id, to: message.conversationId, content: message.body } as const;
      if (!this.client.send(command)) return;
      this.updateStatus(message.id, 'sent');
    }
  }

  private updateStatus(messageId: string, next: DeliveryStatus) {
    const message = this.book.find(messageId);
    if (!message) return;
    const status = settle(message.deliveryStatus, next);
    if (status === message.deliveryStatus) return;
    this.book.replace({ ...message, deliveryStatus: status });
    this.emit({ type: 'delivery_updated', conversationId: message.conversationId, messageId, clientId: message.clientId, status });
  }

  private onFrame(frame: ServerFrame | null) {
    if (!frame) return;
    if (frame.type === 'message_received') this.receive(frame);
    else if (frame.type === 'neighbor_discovered') this.discover(frame.id);
    else if (frame.type === 'delivery_status') this.updateStatus(frame.id, frame.status);
    else if (frame.type === 'error') this.handleError(frame.code, frame.message);
  }

  private discover(peerId: string) {
    const { conversation, created } = this.book.open(peerId, this.now());
    if (created) this.emit({ type: 'conversation_updated', conversation });
  }

  private receive(frame: Extract<ServerFrame, { type: 'message_received' }>) {
    this.book.open(frame.from, this.now());
    const message: Message = {
      id: frame.id,
      conversationId: frame.from,
      senderId: frame.from,
      body: frame.content,
      sentAt: frame.ts,
      deliveryStatus: 'delivered',
      clientId: frame.id,
      transport: 'mesh',
    };
    if (!this.book.add(message)) return;
    this.emit({ type: 'message_received', message });
    this.emitConversation(message.conversationId);
  }

  /** An invalid_recipient error names no message: the oldest sent one to a non-address is the culprit. */
  private handleError(code: string, message: string) {
    const culprit = code === 'invalid_recipient' ? this.oldestSentToNonAddress() : undefined;
    if (culprit) this.updateStatus(culprit.id, 'failed');
    else this.options.onProtocolError?.(code, message);
  }

  private oldestSentToNonAddress(): Message | undefined {
    return this.book
      .list()
      .filter((conversation) => !isMeshAddress(conversation.id))
      .flatMap((conversation) => this.book.page(conversation.id, { limit: Number.MAX_SAFE_INTEGER }))
      .filter((message) => message.deliveryStatus === 'sent')
      .sort((a, b) => a.sentAt - b.sentAt)[0];
  }
}

/** A MessagingPort over the bridge WebSocket: peers are neighbors, messages are mesh frames. */
export function createMeshMessaging(options: MeshMessagingOptions): MeshMessaging {
  const port = new MeshMessagingPort(options);
  return { messaging: port, dispose: () => port.dispose() };
}
