import type { TranslationKey } from '@offline/i18n';
import type { PermissionKind, PermissionStatus } from '@offline/messaging-domain';

type Key = TranslationKey<'onboarding'>;

export const permissionKeys = (kind: PermissionKind): { title: Key; reason: Key } => ({
  title: `permissions.${kind}.title`,
  reason: `permissions.${kind}.reason`,
});

// iOS shows no Bluetooth prompt up front; it asks on the first connection.
const asksOnFirstUse = (status: PermissionStatus, platform: string, kind: PermissionKind) =>
  status === 'undetermined' && platform === 'ios' && kind === 'nearby';

export const statusKey = (status: PermissionStatus, platform: string, kind: PermissionKind): Key =>
  asksOnFirstUse(status, platform, kind) ? 'permissions.status.ios_nearby' : `permissions.status.${status}`;

export const canAsk = (status: PermissionStatus, platform: string, kind: PermissionKind) =>
  status === 'undetermined' && !asksOnFirstUse(status, platform, kind);
