import type { AuthPort } from './auth-port';
import type { CredentialStore } from './credential-store';
import type { PermissionsPort } from './permissions-port';
import type { ProvisioningStrategy } from './provisioning-port';

export type OnboardingPorts = {
  auth: AuthPort;
  permissions: PermissionsPort;
  store: CredentialStore;
  provisioning: ProvisioningStrategy | null;
};
