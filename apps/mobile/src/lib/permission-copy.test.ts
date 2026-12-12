import { describe, expect, it } from 'vitest';

import { canAsk, permissionKeys, statusKey } from '@/lib/permission-copy';

describe('permission copy', () => {
  it('builds catalog keys per permission', () => {
    expect(permissionKeys('contacts')).toEqual({ title: 'permissions.contacts.title', reason: 'permissions.contacts.reason' });
  });

  it('labels statuses, with the iPhone Bluetooth exception', () => {
    expect(statusKey('granted', 'android', 'contacts')).toBe('permissions.status.granted');
    expect(statusKey('blocked', 'ios', 'nearby')).toBe('permissions.status.blocked');
    expect(statusKey('undetermined', 'android', 'nearby')).toBe('permissions.status.undetermined');
    expect(statusKey('undetermined', 'ios', 'nearby')).toBe('permissions.status.ios_nearby');
  });

  it('only asks when undetermined, never for iOS Bluetooth', () => {
    expect(canAsk('undetermined', 'android', 'nearby')).toBe(true);
    expect(canAsk('undetermined', 'ios', 'nearby')).toBe(false);
    expect(canAsk('undetermined', 'ios', 'contacts')).toBe(true);
    expect(canAsk('granted', 'android', 'contacts')).toBe(false);
  });
});
