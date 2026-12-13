// Same rules as bridge/provisioning.py; both test against docs/fixtures/identity-cases.json.
const PHONE_RE = /^\+[1-9]\d{7,14}$/;
const USERNAME_RE = /^[a-z0-9._=-]{3,32}$/;
const PHONE_NOISE = /[\s\-().]/g;

export type OnboardingStep = 'booting' | 'welcome' | 'server' | 'signin' | 'phone' | 'username' | 'permissions' | 'done';

export const PERMISSION_KINDS = ['nearby', 'notifications', 'microphone', 'contacts'] as const;
export type PermissionKind = (typeof PERMISSION_KINDS)[number];
export type PermissionStatus = 'granted' | 'denied' | 'blocked' | 'undetermined';
export type PermissionMap = Record<PermissionKind, PermissionStatus>;

export const STEP_COUNT = 4;
const STEP_NUMBER: Record<OnboardingStep, number> = {
  booting: 1,
  welcome: 1,
  server: 2,
  signin: 3,
  phone: 3,
  username: 3,
  permissions: 4,
  done: 4,
};

export function normalizePhone(raw: string): string | null {
  const phone = raw.trim().replace(PHONE_NOISE, '');
  return PHONE_RE.test(phone) ? phone : null;
}

export function validateUsername(raw: string): string | null {
  const username = raw.trim().toLowerCase();
  const dotted = username.startsWith('.') || username.endsWith('.');
  return USERNAME_RE.test(username) && !dotted ? username : null;
}

export const localpartOf = (userId: string) => userId.replace(/^@/, '').split(':')[0];
export const stepNumber = (step: OnboardingStep) => STEP_NUMBER[step];

export function initialPermissions(): PermissionMap {
  return { nearby: 'undetermined', notifications: 'undetermined', microphone: 'undetermined', contacts: 'undetermined' };
}
