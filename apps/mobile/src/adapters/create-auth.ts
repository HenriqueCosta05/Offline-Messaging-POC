import { Platform } from 'react-native';

import { HttpProvisioning, MatrixAuth, type OAuthConfig, type ProvisioningConfig } from '@offline/matrix-adapter';
import type { OnboardingPorts } from '@offline/messaging-domain';

import { MemoryCredentialStore } from '@/adapters/credentials/memory-credential-store';
import { SecureCredentialStore } from '@/adapters/credentials/secure-credential-store';
import { pickCrypto } from '@/adapters/oauth/expo-crypto-like';
import { createOAuthRuntime } from '@/adapters/oauth/expo-oauth-runtime';
import { DemoPermissions } from '@/adapters/permissions/demo-permissions';
import { ExpoPermissions } from '@/adapters/permissions/expo-permissions';

export type AuthConfig = {
  defaultServer: string;
  provisioning: ProvisioningConfig | null;
  oauth: OAuthConfig | null;
  platform: string;
};

const DEFAULT_SERVER = 'matrix.org';
const CLIENT_NAME = 'Offline Protocol PoC';

// EXPO_PUBLIC_* must be read with literal names: Metro inlines them at build time.
export function readAuthConfig(): AuthConfig {
  const url = process.env.EXPO_PUBLIC_PROVISION_URL;
  const server = process.env.EXPO_PUBLIC_PROVISION_SERVER;
  const clientUri = process.env.EXPO_PUBLIC_OAUTH_CLIENT_URI;
  return {
    defaultServer: process.env.EXPO_PUBLIC_MATRIX_SERVER || DEFAULT_SERVER,
    provisioning: url && server ? { url, serverUrl: server, token: process.env.EXPO_PUBLIC_PROVISION_TOKEN ?? '' } : null,
    oauth: clientUri ? { clientName: CLIENT_NAME, clientUri } : null,
    platform: Platform.OS,
  };
}

export function createAuthServices(config: AuthConfig): OnboardingPorts {
  const web = config.platform === 'web';
  const runtime = config.oauth ? createOAuthRuntime(config.platform, pickCrypto(globalThis.crypto)) : null;
  return {
    auth: new MatrixAuth({ oauth: runtime && config.oauth ? { runtime, config: config.oauth } : null }),
    provisioning: config.provisioning ? new HttpProvisioning(config.provisioning) : null,
    permissions: web ? new DemoPermissions() : new ExpoPermissions(),
    store: web ? new MemoryCredentialStore() : new SecureCredentialStore(),
  };
}
