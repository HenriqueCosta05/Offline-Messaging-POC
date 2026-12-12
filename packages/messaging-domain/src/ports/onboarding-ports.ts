import type { CredentialStore } from './credential-store';
import type { AuthPort } from './auth-port';
import type { PermissionsPort } from './permissions-port';
import type { ProvisioningPort } from './provisioning-port';

export type OnboardingPorts = {
  provisioning: ProvisioningPort;
  auth: AuthPort;
  permissions: PermissionsPort;
  store: CredentialStore;
};
