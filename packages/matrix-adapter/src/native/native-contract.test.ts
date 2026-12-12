import { Secret, type AuthSession, type MessagingEvent } from '@offline/messaging-domain';

import { describeMessagingContract, type ContractHarness } from '../shared/contract/messaging-contract';
import { eventOf, FakeNativeClient, MemoryFiles, MemorySecrets, PEER, SELF } from '../testing/fake-native';
import { createNativeMessaging } from './create-native-messaging';
import { NativeStorage } from './storage';

const ROOM = '!dm:hq.local';
const session: AuthSession = { userId: SELF, deviceId: 'DEV', serverUrl: 'https://hq.local', accessToken: Secret.of('tok'), expiresAt: null, renewal: null };

async function build(): Promise<ContractHarness> {
  const client = new FakeNativeClient();
  client.addRoom(ROOM);
  const files = new MemoryFiles();
  const secrets = new MemorySecrets();
  const storage = new NativeStorage({ files, secrets, randomHex: () => 'ab'.repeat(32), dataRoot: '/d', cacheRoot: '/c' });
  const bundle = createNativeMessaging(session.userId, {
    loadSession: async () => session,
    open: async () => client,
    storage,
    lifecycle: { onActiveChange: () => () => {} },
    renewSession: async (current) => current,
  });
  const events: MessagingEvent[] = [];
  bundle.messaging.subscribe((event) => events.push(event));
  await bundle.messaging.listConversations();
  const echoed = (clientId: string) => `$srv-${clientId}`;
  return {
    messaging: bundle.messaging,
    conversationId: ROOM,
    selfId: SELF,
    events,
    sentClientIds: () => client.sent.map((sent) => sent.clientId),
    peerSends: ({ id, body, ts }) => client.push(ROOM, eventOf({ uniqueId: id, body, ts })),
    peerSendsUndecryptable: (id, ts) => client.push(ROOM, eventOf({ uniqueId: id, kind: 'undecryptable', body: null, ts })),
    keysArrive: (id, body) => client.replace(ROOM, id, { kind: 'text', body }),
    // A stale re-sync carries no receipts: the adapter alone keeps the status from going back.
    serverAccepts: (clientId) => {
      const local = client.room(ROOM)?.events.find((event) => event.clientId === clientId);
      client.replace(ROOM, local?.uniqueId ?? '', { eventId: echoed(clientId), sendState: 'sent', readBy: [] });
      return echoed(clientId);
    },
    peerReads: (eventId) => {
      const event = client.room(ROOM)?.events.find((candidate) => candidate.eventId === eventId);
      client.replace(ROOM, event?.uniqueId ?? '', { readBy: [PEER] });
    },
    syncState: (state) => client.emit({ type: 'sync', state }),
    destroy: bundle.destroy,
    isCleanedUp: () => client.stopped > 0 && files.dirs.size === 0 && secrets.values.size === 0,
  };
}

describeMessagingContract('native (matrix-rust-sdk)', build);
