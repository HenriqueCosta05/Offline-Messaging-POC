import { describe, expect, it } from 'vitest';

import { canDeliver, transportFor, type ConnectionStatus } from './connection';
import { advanceDeliveryStatus, MessagingFailure } from './conversation';

describe('advanceDeliveryStatus', () => {
  it('moves forward', () => {
    expect(advanceDeliveryStatus('pending', 'sent')).toBe('sent');
    expect(advanceDeliveryStatus('sent', 'delivered')).toBe('delivered');
    expect(advanceDeliveryStatus('pending', 'failed')).toBe('failed');
    expect(advanceDeliveryStatus('failed', 'sent')).toBe('sent');
  });

  it('never moves backwards', () => {
    expect(advanceDeliveryStatus('delivered', 'sent')).toBe('delivered');
    expect(advanceDeliveryStatus('sent', 'failed')).toBe('sent');
    expect(advanceDeliveryStatus('sent', 'pending')).toBe('sent');
  });
});

describe('connection helpers', () => {
  it.each<[ConnectionStatus, boolean]>([
    ['online', true],
    ['mesh_only', true],
    ['offline', false],
    ['reconnecting', false],
  ])('canDeliver(%s) is %s', (status, expected) => {
    expect(canDeliver(status)).toBe(expected);
  });

  it('uses the mesh transport only when mesh_only', () => {
    expect(transportFor('mesh_only')).toBe('mesh');
    expect(transportFor('online')).toBe('relay');
  });
});

describe('MessagingFailure', () => {
  it('carries its code', () => {
    const failure = new MessagingFailure('send_rejected');
    expect(failure.code).toBe('send_rejected');
    expect(failure.message).toBe('send_rejected');
  });
});
