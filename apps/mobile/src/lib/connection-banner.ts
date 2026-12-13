import type { ConnectionStatus } from '@offline/messaging-domain';
import type { TranslationKey } from '@offline/i18n';
import type { BannerKind } from '@offline/ui';

type Banner = { kind: BannerKind; key: TranslationKey<'chat'> };

const BANNERS: Record<ConnectionStatus, Banner | null> = {
  online: null,
  offline: { kind: 'offline', key: 'connection.offline' },
  reconnecting: { kind: 'reconnecting', key: 'connection.reconnecting' },
  mesh_only: { kind: 'mesh', key: 'connection.mesh_only' },
};

export const bannerFor = (status: ConnectionStatus): Banner | null => BANNERS[status];
