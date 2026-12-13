import { Secret, type AuthSession, type MessagingEvent } from '@offline/messaging-domain';

import { describeMessagingContract, type ContractHarness } from '../shared/contract/messaging-contract';
import { FakeClient, type FakeEvent } from '../testing/fake-sdk';
import { createMatrixMessaging } from './create-matrix-messaging';

const ME = '@me:hq.local';
const ANA = '@ana:hq.local';
const ROOM = '!dm:hq.local';
const session: AuthSession = { userId: ME, deviceId: 'DEV', serverUrl: 'https://hq.local', accessToken: Secret.of('tok'), expiresAt: null, renewal: null };

function build(): ContractHarness {
  const client = new FakeClient();
  const room = client.addRoom(ROOM, 'Ana');
  const matrix = createMatrixMessaging(session, {
    renewSession: async (current) => current,
    open: () => ({ client, start: async () => {}, decode: () => new Uint8Array(1) }),
  });
  const events: MessagingEvent[] = [];
  matrix.messaging.subscribe((event) => events.push(event));
  /** The SDK keeps one event per id; the fake does the same. */
  const deliver = (init: Parameters<typeof room.add>[0]): FakeEvent => {
    const event = room.events.find((candidate) => candidate.getId() === init.id) ?? room.add(init);
    client.emit('Room.timeline', event, room, false);
    return event;
  };
  return {
    messaging: matrix.messaging,
    conversationId: ROOM,
    selfId: ME,
    events,
    sentClientIds: () => client.sent.map((sent) => sent.txnId),
    peerSends: ({ id, body, ts }) => void deliver({ id, sender: ANA, body, ts }),
    peerSendsUndecryptable: (id, ts) => void deliver({ id, sender: ANA, ts, failedDecrypt: true }),
    keysArrive: (id, body) => {
      const event = deliver({ id, sender: ANA });
      event.decryptTo(body);
      client.emit('Event.decrypted', event);
    },
    serverAccepts: (clientId) => {
      const id = `$sent-${clientId}`;
      void deliver({ id, sender: ME, txnId: clientId, body: client.sent.find((sent) => sent.txnId === clientId)?.body });
      return id;
    },
    peerReads: (eventId) => {
      room.receipts.set(ANA, eventId);
      client.emit('Room.receipt', room.events.find((event) => event.getId() === eventId), room);
    },
    syncState: (state) => client.emit('sync', state, null, undefined),
    destroy: matrix.destroy,
    isCleanedUp: () => client.stopped && client.cleared,
  };
}

describeMessagingContract('js (matrix-js-sdk)', build);
