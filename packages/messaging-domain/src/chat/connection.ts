import type { Transport } from './conversation';

export type ConnectionStatus = 'online' | 'offline' | 'mesh_only' | 'reconnecting';

/** Whether a send can leave the device now, over the relay or the mesh. */
export const canDeliver = (status: ConnectionStatus) => status === 'online' || status === 'mesh_only';

export const transportFor = (status: ConnectionStatus): Transport => (status === 'mesh_only' ? 'mesh' : 'relay');
