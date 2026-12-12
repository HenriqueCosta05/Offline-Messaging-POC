import { seedMessage } from '@offline/messaging-domain/testing';
import { describe, expect, it } from 'vitest';

import { EarlyStatuses } from './early-statuses';

const pending = () => seedMessage('m1', 'c', 1, { deliveryStatus: 'pending' });

describe('EarlyStatuses', () => {
  it('applies a remembered status once, by id or clientId', () => {
    const early = new EarlyStatuses();
    early.remember(['m1', undefined], 'delivered');
    expect(early.apply(pending()).deliveryStatus).toBe('delivered');
    expect(early.apply(pending()).deliveryStatus).toBe('pending');
    early.remember(['c-m1'], 'sent');
    expect(early.apply(pending()).deliveryStatus).toBe('sent');
  });

  it('keeps the furthest status', () => {
    const early = new EarlyStatuses();
    early.remember(['m1'], 'delivered');
    early.remember(['m1'], 'sent');
    expect(early.apply(pending()).deliveryStatus).toBe('delivered');
  });

  it('forgets the oldest entries past its cap', () => {
    const early = new EarlyStatuses();
    for (let index = 0; index < 250; index += 1) early.remember([`k${index}`], 'sent');
    expect(early.apply(seedMessage('k0', 'c', 1, { deliveryStatus: 'pending', clientId: 'x' })).deliveryStatus).toBe('pending');
    expect(early.apply(seedMessage('k249', 'c', 1, { deliveryStatus: 'pending', clientId: 'y' })).deliveryStatus).toBe('sent');
  });
});
