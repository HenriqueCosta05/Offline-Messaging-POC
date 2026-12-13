import { describe, expect, it } from 'vitest';

import { isMeshAddress, parseFrame } from './frames';

describe('parseFrame', () => {
  it('parses every frame the bridge sends', () => {
    expect(parseFrame('{"type":"identity","address":"off1abcdefghijk"}')).toEqual({ type: 'identity', address: 'off1abcdefghijk' });
    expect(parseFrame({ type: 'message_received', id: 'm', from: 'p', content: '', ts: 5 })).toMatchObject({ id: 'm', content: '' });
    expect(parseFrame({ type: 'neighbor_discovered', id: 'p', transport: 'ble', rssi: -50 })).toMatchObject({ rssi: -50 });
    expect(parseFrame({ type: 'neighbor_discovered', id: 'p', transport: 'ble' })).not.toHaveProperty('rssi');
    expect(parseFrame({ type: 'neighbor_lost', id: 'p' })).toEqual({ type: 'neighbor_lost', id: 'p' });
    expect(parseFrame({ type: 'error', code: 'send_failed', message: 'x' })).toMatchObject({ code: 'send_failed' });
  });

  it.each(['pending', 'sent', 'delivered', 'failed'])('accepts the %s delivery status', (status) => {
    expect(parseFrame({ type: 'delivery_status', id: 'm', status })).toEqual({ type: 'delivery_status', id: 'm', status });
  });

  it.each([
    'not json',
    '[]',
    '{"type":"nope"}',
    '{"type":"toString"}',
    { type: 5 },
    { type: 'identity' },
    { type: 'message_received', id: 'm', from: 'p', content: 1, ts: 1 },
    { type: 'message_received', id: '', from: 'p', content: 'x', ts: 1 },
    { type: 'neighbor_discovered', id: 'p' },
    { type: 'neighbor_lost' },
    { type: 'delivery_status', id: 'm', status: 'read' },
    { type: 'error', code: 'x' },
  ])('rejects %j', (data) => {
    expect(parseFrame(data)).toBeNull();
  });
});

describe('isMeshAddress', () => {
  it('accepts off1 addresses and rejects usernames', () => {
    expect(isMeshAddress('off1abcdefghij')).toBe(true);
    expect(isMeshAddress('off1short')).toBe(false);
    expect(isMeshAddress('@ana:matrix.org')).toBe(false);
    expect(isMeshAddress('xoff1abcdefghij')).toBe(false);
  });
});
