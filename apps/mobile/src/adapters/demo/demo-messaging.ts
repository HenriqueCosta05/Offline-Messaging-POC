import { MessagingFailure, type Conversation, type ConnectionStatus, type Message, type MessageDraft, type MessagingPort } from '@offline/messaging-domain';
import { FakeMessagingPort, PEER_ID, seedMessage } from '@offline/messaging-domain/testing';

const REPLY_DELAY_MS = 1500;
const DELIVERED_DELAY_MS = 600;
const MINUTE_MS = 60_000;
const REPLIES = ['👍', '😄', '👌', '🙌'] as const;

export type DemoControls = { setConnection: (status: ConnectionStatus) => void; failNextSend: () => void };
export type DemoEnv = { now: () => number; schedule: (task: () => void, delayMs: number) => () => void };

const realEnv: DemoEnv = {
  now: () => Date.now(),
  schedule: (task, delayMs) => {
    const handle = setTimeout(task, delayMs);
    return () => clearTimeout(handle);
  },
};

/** Demo chat: seeded history, a peer that answers after a delay, and switches to break the network. */
class DemoMessagingPort extends FakeMessagingPort implements DemoControls {
  private readonly cancels = new Set<() => void>();
  private readonly unread = new Map([['conv-ana', 2]]);
  private readonly answered = new Set<string>();
  private failSend = false;
  private replies = 0;

  constructor(selfId: string, private readonly env: DemoEnv) {
    super(selfId);
    this.seedHistory();
  }

  setConnection = (status: ConnectionStatus) => this.emit({ type: 'connection_changed', status });
  failNextSend = () => {
    this.failSend = true;
  };
  dispose = () => {
    this.cancels.forEach((cancel) => cancel());
    this.cancels.clear();
  };

  override async listConversations() {
    const list = await super.listConversations();
    return Promise.all(list.map((conversation) => this.describe(conversation)));
  }

  override async markRead(conversationId: string, upTo: string) {
    await super.markRead(conversationId, upTo);
    this.unread.set(conversationId, 0);
  }

  override async sendMessage(draft: MessageDraft) {
    this.syncClock();
    if (this.failSend) {
      this.failSend = false;
      this.failNext = new MessagingFailure('send_rejected');
    }
    const sent = await super.sendMessage(draft);
    if (!this.answered.has(sent.clientId)) this.answerLater(sent);
    return sent;
  }

  private syncClock() {
    this.clock.advance(this.env.now() - this.clock.now());
  }

  private async describe(conversation: Conversation): Promise<Conversation> {
    const [lastMessage] = await super.listMessages(conversation.id, { limit: 1 });
    const updatedAt = lastMessage?.sentAt ?? conversation.updatedAt;
    return { ...conversation, lastMessage, updatedAt, unreadCount: this.unread.get(conversation.id) ?? 0 };
  }

  private later(delayMs: number, task: () => void) {
    const cancel = this.env.schedule(() => {
      this.cancels.delete(cancel);
      task();
    }, delayMs);
    this.cancels.add(cancel);
  }

  private answerLater(sent: Message) {
    this.answered.add(sent.clientId);
    const { conversationId, id, clientId } = sent;
    this.later(DELIVERED_DELAY_MS, () => this.emit({ type: 'delivery_updated', conversationId, messageId: id, clientId, status: 'delivered' }));
    this.later(REPLY_DELAY_MS, () => void this.receiveReply(conversationId));
  }

  private async receiveReply(conversationId: string) {
    this.syncClock();
    const number = this.replies++;
    const reply = seedMessage(`reply-${number}`, conversationId, this.clock.now(), { body: REPLIES[number % REPLIES.length] });
    this.addMessage(reply);
    this.unread.set(conversationId, (this.unread.get(conversationId) ?? 0) + 1);
    this.emit({ type: 'message_received', message: reply });
    const [conversation] = (await this.listConversations()).filter((item) => item.id === conversationId);
    if (conversation) this.emit({ type: 'conversation_updated', conversation });
  }

  private seedHistory() {
    const start = this.env.now() - 30 * MINUTE_MS;
    const mine = { senderId: this.selfId };
    const lines: [string, string, number, Partial<Message>][] = [
      ['ana-1', 'conv-ana', 0, { body: '👋' }],
      ['ana-2', 'conv-ana', 1, { ...mine, body: '👋😄' }],
      ['ana-3', 'conv-ana', 20, { body: '📍 5 min' }],
      ['ana-4', 'conv-ana', 21, { body: 'OK?' }],
      ['crew-1', 'conv-crew', 5, { senderId: '@bruno:demo.local', body: '🔥' }],
      ['crew-2', 'conv-crew', 6, { senderId: PEER_ID, body: '📡 3 nodes' }],
      ['crew-3', 'conv-crew', 7, { ...mine, body: '👍' }],
    ];
    lines.forEach(([id, conversationId, minute, extra]) => this.addMessage(seedMessage(id, conversationId, start + minute * MINUTE_MS, extra)));
  }
}

export type DemoMessaging = { messaging: MessagingPort; controls: DemoControls; dispose: () => void };

export function createDemoMessaging(selfId: string, env: DemoEnv = realEnv): DemoMessaging {
  const port = new DemoMessagingPort(selfId, env);
  return { messaging: port, controls: port, dispose: port.dispose };
}
