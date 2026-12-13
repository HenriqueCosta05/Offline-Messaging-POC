import type { Conversation, ConversationId, Message, MessagePage } from '@offline/messaging-domain';

/** In-memory conversations and messages; a conversation is keyed by the peer's mesh address. */
export class MeshBook {
  private readonly conversations = new Map<ConversationId, Conversation>();
  private readonly threads = new Map<ConversationId, Message[]>();
  private readonly unread = new Map<ConversationId, number>();

  constructor(private readonly selfId: string) {}

  has(id: ConversationId) {
    return this.conversations.has(id);
  }

  /** Returns the conversation, and whether this call created it. */
  open(id: ConversationId, now: number): { conversation: Conversation; created: boolean } {
    const known = this.conversations.get(id);
    if (known) return { conversation: this.view(known), created: false };
    const conversation: Conversation = { id, title: id, kind: 'direct', unreadCount: 0, updatedAt: now };
    this.conversations.set(id, conversation);
    this.threads.set(id, []);
    return { conversation, created: true };
  }

  get(id: ConversationId): Conversation | undefined {
    const known = this.conversations.get(id);
    return known && this.view(known);
  }

  list(): Conversation[] {
    return [...this.conversations.values()].map((c) => this.view(c)).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  find(messageId: string): Message | undefined {
    for (const thread of this.threads.values()) {
      const found = thread.find((message) => message.id === messageId);
      if (found) return found;
    }
    return undefined;
  }

  /** Adds a message in sent-time order. Returns false for a duplicate id. */
  add(message: Message): boolean {
    const thread = this.threads.get(message.conversationId);
    if (!thread || this.find(message.id)) return false;
    const after = thread.findLastIndex((other) => other.sentAt <= message.sentAt);
    thread.splice(after + 1, 0, message);
    if (message.senderId !== this.selfId) this.unread.set(message.conversationId, this.unreadOf(message.conversationId) + 1);
    return true;
  }

  replace(message: Message) {
    const thread = this.threads.get(message.conversationId);
    const index = thread?.findIndex((other) => other.id === message.id) ?? -1;
    if (thread && index >= 0) thread[index] = message;
  }

  /** Newest first, older than the `before` message. An unknown cursor yields no page. */
  page(id: ConversationId, { before, limit }: MessagePage): Message[] {
    const newestFirst = [...(this.threads.get(id) ?? [])].reverse();
    const start = before === undefined ? 0 : newestFirst.findIndex((message) => message.id === before) + 1;
    return before !== undefined && start === 0 ? [] : newestFirst.slice(start, start + limit);
  }

  /** Marks everything up to `upTo` read. Returns false when `upTo` is not in the conversation. */
  markRead(id: ConversationId, upTo: string): boolean {
    const thread = this.threads.get(id) ?? [];
    const index = thread.findIndex((message) => message.id === upTo);
    if (index < 0) return false;
    this.unread.set(id, thread.slice(index + 1).filter((message) => message.senderId !== this.selfId).length);
    return true;
  }

  /** Messages still waiting for the bridge, oldest first. */
  outbox(): Message[] {
    return [...this.threads.values()].flat().filter((message) => message.deliveryStatus === 'pending').sort((a, b) => a.sentAt - b.sentAt);
  }

  private unreadOf(id: ConversationId) {
    return this.unread.get(id) ?? 0;
  }

  private view(conversation: Conversation): Conversation {
    const thread = this.threads.get(conversation.id) ?? [];
    const lastMessage = thread.at(-1);
    return {
      ...conversation,
      unreadCount: this.unreadOf(conversation.id),
      updatedAt: lastMessage?.sentAt ?? conversation.updatedAt,
      ...(lastMessage ? { lastMessage } : {}),
    };
  }
}
