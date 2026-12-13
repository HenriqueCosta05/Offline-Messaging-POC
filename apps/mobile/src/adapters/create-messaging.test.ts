import { describe, expect, it } from 'vitest';

import { createMessagingServices } from '@/adapters/create-messaging';

describe('createMessagingServices', () => {
  it('builds the demo messaging for the account, with its controls', () => {
    const services = createMessagingServices('@lia:hq.local');
    expect(services.messaging.selfId).toBe('@lia:hq.local');
    expect(services.demo).not.toBeNull();
    services.dispose();
  });
});
