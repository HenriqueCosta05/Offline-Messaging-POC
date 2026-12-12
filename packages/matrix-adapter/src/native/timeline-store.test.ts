import { describe, expect, it } from 'vitest';

import { eventOf } from '../testing/fake-native';
import { TimelineStore } from './timeline-store';

const ev = (id: string, extra = {}) => eventOf({ uniqueId: id, ...extra });
const ids = (store: TimelineStore) => store.events().map((event) => event.uniqueId);

describe('TimelineStore diffs', () => {
  it('applies every diff kind in order, keeping virtual items as index holders', () => {
    const store = new TimelineStore();
    store.apply([{ kind: 'append', items: [ev('a'), null, ev('c')] }, { kind: 'pushBack', item: ev('d') }, { kind: 'pushFront', item: ev('z') }]);
    expect(ids(store)).toEqual(['z', 'a', 'c', 'd']);
    store.apply([{ kind: 'insert', index: 2, item: ev('b') }, { kind: 'set', index: 0, item: ev('y') }, { kind: 'remove', index: 1 }]);
    expect(ids(store)).toEqual(['y', 'b', 'c', 'd']);
    store.apply([{ kind: 'popFront' }, { kind: 'popBack' }]);
    expect(ids(store)).toEqual(['b', 'c']);
    store.apply([{ kind: 'truncate', length: 1 }]);
    expect(ids(store)).toEqual(['b']);
    store.apply([{ kind: 'reset', items: [ev('r1'), ev('r2')] }]);
    expect(ids(store)).toEqual(['r1', 'r2']);
    store.apply([{ kind: 'clear' }]);
    expect(ids(store)).toEqual([]);
  });

  it('lists a uniqueId once', () => {
    const store = new TimelineStore();
    store.apply([{ kind: 'append', items: [ev('a'), ev('a')] }]);
    expect(ids(store)).toEqual(['a']);
  });
});

describe('TimelineStore clientIds', () => {
  const local = (id: string) => ev(id, { eventId: null, sendState: 'sending' });

  it('gives the next local echoes the pending clientIds, in order, and keeps them once synced', () => {
    const store = new TimelineStore();
    store.expectLocal('c-1');
    store.expectLocal('c-2');
    store.apply([{ kind: 'pushBack', item: local('l1') }, { kind: 'pushBack', item: local('l2') }]);
    store.apply([{ kind: 'set', index: 0, item: ev('l1', { eventId: '$1', sendState: 'sent' }) }]);
    expect(store.events().map((event) => [event.uniqueId, event.clientId, event.eventId])).toEqual([['l1', 'c-1', '$1'], ['l2', 'c-2', null]]);
  });

  it('leaves remote events and unexpected local ones without a clientId', () => {
    const store = new TimelineStore();
    store.apply([{ kind: 'append', items: [ev('r'), local('l')] }]);
    expect(store.events().map((event) => event.clientId)).toEqual([null, null]);
  });

  it('forgets a cancelled clientId so it cannot claim a later echo', () => {
    const store = new TimelineStore();
    store.expectLocal('c-1');
    store.cancelExpect('c-1');
    store.cancelExpect('never-expected');
    store.apply([{ kind: 'pushBack', item: local('l') }]);
    expect(store.events()[0].clientId).toBeNull();
  });
});
