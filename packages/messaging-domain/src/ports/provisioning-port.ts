import type { ServerInfo } from '../auth/server';

export type ProvisionedAccount = { userId: string; password: string };

/** Optional: creates or recovers an account bound to a phone number, on one self-hosted server with a bridge. */
export interface ProvisioningStrategy {
  appliesTo(server: ServerInfo): boolean;
  lookup(phone: string): Promise<string | null>;
  provision(phone: string, username: string): Promise<ProvisionedAccount>;
}
