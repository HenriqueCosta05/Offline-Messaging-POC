import { canDeliver, transportFor, type ConnectionStatus } from '../chat/connection';
import type { Conversation, ConversationId, Message, MessageDraft } from '../chat/conversation';
import type { MessagePage, MessagingEvent, MessagingListener, MessagingPort } from '../ports/messaging-port';

export const SELF_ID = '@marina:fake.local';
export const PEER_ID = '@ana:fake.local';
const START = 1_700_000_000_000;

export class FakeClock {
  constructor(private time = START) {}
  now = () => this.time;
  advance(ms: number) {
    this.time += ms;
  }
}

export function seedMessage(id: string, conversationId: ConversationId, sentAt: number, extra: Partial<Message> = {}): Message {
  return { id, conversationId, senderId: PEER_ID, body: `body ${id}`, sentAt, deliveryStatus: 'delivered', clientId: `c-${id}`, transport: 'relay', ...extra };
}

function seedConversations(): Conversation[] {
  const direct: Conversation = { id: 'conv-ana', title: 'Ana', kind: 'direct', unreadCount: 2, updatedAt: START };
  const group: Conversation = { id: 'conv-crew', title: 'Mesh crew', kind: 'group', unreadCount: 0, updatedAt: START - 1000 };
  return [direct, group];
}

/** In-memory MessagingPort: zero latency, controllable clock, `emit()` for incoming events. */
export class FakeMessagingPort implements MessagingPort {
  readonly clock = new FakeClock();
  readonly sent: MessageDraft[] = [];
  readonly reads: Array<{ conversationId: ConversationId; upTo: string }> = [];
  failNext: Error | null = null;
  private status: ConnectionStatus = 'online';
  private nextId = 1;
  private readonly conversations = new Map(seedConversations().map((c) => [c.id, c]));
  private readonly messages: Message[] = [];
  private readonly listeners = new Set<MessagingListener>();

  constructor(readonly selfId: string = SELF_ID) {}

  get listenerCount() {
    return this.listeners.size;
  }

  connectionStatus = () => this.status;

  addMessage(message: Message) {
    this.messages.push(message);
  }

  /** Adds `count` messages, one per second, oldest first. */
  seedMessages(conversationId: ConversationId, count: number) {
    for (let index = 1; index <= count; index += 1) {
      this.addMessage(seedMessage(`${conversationId}-${index}`, conversationId, START + index * 1000));
    }
  }

  emit(event: MessagingEvent) {
    if (event.type === 'connection_changed') this.status = event.status;
    this.listeners.forEach((listener) => listener(event));
  }

  async listConversations() {
    this.throwIfArmed();
    return [...this.conversations.values()];
  }

  async listMessages(conversationId: ConversationId, { before, limit }: MessagePage) {
    this.throwIfArmed();
    const newestFirst = this.messages.filter((m) => m.conversationId === conversationId).sort((a, b) => b.sentAt - a.sentAt);
    const start = before ? newestFirst.findIndex((m) => m.id === before) + 1 : 0;
    return newestFirst.slice(start, start + limit);
  }

  async sendMessage(draft: MessageDraft) {
    this.sent.push(draft);
    this.throwIfArmed();
    const known = this.messages.find((m) => m.clientId === draft.clientId);
    if (known) return known;
    const message: Message = {
      ...draft,
      id: `srv-${this.nextId++}`,
      sentAt: this.clock.now(),
      deliveryStatus: canDeliver(this.status) ? 'sent' : 'pending',
      transport: transportFor(this.status),
    };
    this.messages.push(message);
    return message;
  }

  async markRead(conversationId: ConversationId, upTo: string) {
    this.throwIfArmed();
    this.reads.push({ conversationId, upTo });
  }

  subscribe(listener: MessagingListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private throwIfArmed() {
    if (!this.failNext) return;
    const failure = this.failNext;
    this.failNext = null;
    throw failure;
  }
}
