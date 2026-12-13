import { describe, expect, it } from 'vitest';

import { eventOf, SELF } from '../testing/fake-native';
import { coveredIds, idOf, nativeEventToWire, nativeRoomToWire } from './wire';

describe('nativeEventToWire', () => {
  it('maps a synced text event', () => {
    const wire = nativeEventToWire(eventOf({ uniqueId: 'u', eventId: '$e', clientId: 'c', body: 'hi' }), '!r');
    expect(wire).toMatchObject({ eventId: '$e', roomId: '!r', msgtype: 'm.text', body: 'hi', txnId: 'c', echo: null, undecryptable: false });
  });

  it('uses the uniqueId for a local echo and reports its send state', () => {
    const local = eventOf({ uniqueId: 'u', eventId: null, sendState: 'sending' });
    expect(idOf(local)).toBe('u');
    expect(nativeEventToWire(local, '!r').echo).toBe('sending');
    expect(nativeEventToWire({ ...local, sendState: 'failed' }, '!r').echo).toBe('failed');
    expect(nativeEventToWire({ ...local, sendState: 'sent' }, '!r').echo).toBeNull();
  });

  it('flags undecryptable and other events', () => {
    expect(nativeEventToWire(eventOf({ uniqueId: 'u', kind: 'undecryptable' }), '!r').undecryptable).toBe(true);
    expect(nativeEventToWire(eventOf({ uniqueId: 'u', kind: 'other' }), '!r').msgtype).toBeNull();
  });
});

describe('room mapping', () => {
  it('maps the room fields the conversation needs', () => {
    const room = { id: '!r', name: 'Ana', unread: 3, isDirect: true, joined: true, canPaginateBack: false, events: [] };
    expect(nativeRoomToWire(room)).toEqual({ id: '!r', name: 'Ana', unread: 3, otherMembers: [] });
  });

  it('covers events up to the furthest receipt of someone else, ignoring our own', () => {
    const events = [eventOf({ uniqueId: 'a' }), eventOf({ uniqueId: 'b', readBy: ['@ana:hq.local'] }), eventOf({ uniqueId: 'c', readBy: [SELF] })];
    const room = { id: '!r', name: 'r', unread: 0, isDirect: false, joined: true, canPaginateBack: false, events };
    expect([...coveredIds(room, SELF)]).toEqual(['a', 'b']);
  });
});
