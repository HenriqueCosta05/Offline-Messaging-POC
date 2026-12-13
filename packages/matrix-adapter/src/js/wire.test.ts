import { describe, expect, it } from 'vitest';

import { FakeEvent, FakeRoom } from '../testing/fake-sdk';
import { coveredIds, eventToWire, roomToWire } from './wire';

describe('eventToWire', () => {
  it.each([
    [null, null],
    ['sent', null],
    ['sending', 'sending'],
    ['queued', 'sending'],
    ['encrypting', 'sending'],
    ['not_sent', 'failed'],
    ['cancelled', 'failed'],
  ])('status %s is echo %s', (status, echo) => {
    expect(eventToWire(new FakeEvent({ id: '$1', sender: '@a', status }, '!r')).echo).toBe(echo);
  });

  it('copies identity, content and the decryption failure', () => {
    const wire = eventToWire(new FakeEvent({ id: '$1', sender: '@a', ts: 7, txnId: 't', failedDecrypt: true }, '!r'));
    expect(wire).toMatchObject({ eventId: '$1', roomId: '!r', sender: '@a', ts: 7, txnId: 't', msgtype: 'm.text', undecryptable: true });
  });

  it('survives a non-text body', () => {
    const event = new FakeEvent({ id: '$1', sender: '@a' }, '!r');
    event.getContent = () => ({ msgtype: 5, body: undefined });
    event.getId = () => undefined;
    event.getRoomId = () => undefined;
    event.getSender = () => undefined;
    expect(eventToWire(event)).toMatchObject({ eventId: '', roomId: '', sender: '', msgtype: null, body: null });
  });
});

describe('roomToWire / coveredIds', () => {
  it('lists the other members and the unread count', () => {
    const room = new FakeRoom('!r', 'Crew');
    room.unread = 4;
    expect(roomToWire(room, '@me:hq.local')).toEqual({ id: '!r', name: 'Crew', unread: 4, otherMembers: ['@ana:hq.local'] });
  });

  it('covers events up to the other members receipt', () => {
    const room = new FakeRoom('!r');
    ['$1', '$2', '$3'].forEach((id) => room.add({ id, sender: '@me:hq.local' }));
    room.receipts.set('@ana:hq.local', '$2');
    expect([...coveredIds(room, '@me:hq.local')]).toEqual(['$1', '$2']);
  });
});
