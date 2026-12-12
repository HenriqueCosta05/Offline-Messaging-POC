import { expect, it } from 'vitest';

import { bannerFor } from '@/lib/connection-banner';

it('shows no banner online and one per degraded state', () => {
  expect(bannerFor('online')).toBeNull();
  expect(bannerFor('offline')).toEqual({ kind: 'offline', key: 'connection.offline' });
  expect(bannerFor('reconnecting')?.kind).toBe('reconnecting');
  expect(bannerFor('mesh_only')).toEqual({ kind: 'mesh', key: 'connection.mesh_only' });
});
