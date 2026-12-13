import type { Message, SecurityStatus } from '@offline/messaging-domain';
import { describe, expect, it } from 'vitest';

import { encryptionKindFor, isUndecryptable, recoveryKeyFrom, securityErrorKey, shouldPromptBackup } from '@/lib/security-view';

const status = (extra: Partial<SecurityStatus> = {}): SecurityStatus => ({ encryptionReady: true, deviceVerified: false, backupEnabled: false, ...extra });

describe('securityErrorKey', () => {
  it('maps codes, on the code field or the message, and anything else to unknown', () => {
    expect(securityErrorKey({ code: 'restore_failed' })).toBe('restore_failed');
    expect(securityErrorKey(new Error('security_unavailable'))).toBe('security_unavailable');
    expect(securityErrorKey(new Error('boom'))).toBe('unknown');
    expect(securityErrorKey(null)).toBe('unknown');
  });
});

describe('encryptionKindFor', () => {
  it('has no badge before the status is known, then follows device verification', () => {
    expect(encryptionKindFor(undefined)).toBeNull();
    expect(encryptionKindFor(status())).toBe('unverified');
    expect(encryptionKindFor(status({ deviceVerified: true }))).toBe('encrypted');
  });
});

describe('shouldPromptBackup', () => {
  const base = { status: status(), dismissed: false, available: true };
  it('asks only when the status says backup is off and nothing blocks it', () => {
    expect(shouldPromptBackup(base)).toBe(true);
    expect(shouldPromptBackup({ ...base, status: status({ backupEnabled: true }) })).toBe(false);
    expect(shouldPromptBackup({ ...base, status: undefined })).toBe(false);
    expect(shouldPromptBackup({ ...base, dismissed: true })).toBe(false);
    expect(shouldPromptBackup({ ...base, available: false })).toBe(false);
  });
});

describe('recoveryKeyFrom', () => {
  it('removes spaces and line breaks, and rejects blank input', () => {
    expect(recoveryKeyFrom(' EsTc 7yQq\nPcoP ')?.reveal()).toBe('EsTc7yQqPcoP');
    expect(recoveryKeyFrom('  \n ')).toBeNull();
  });

  it('returns a Secret that does not print its value', () => {
    expect(String(recoveryKeyFrom('abc'))).toBe('[secret]');
  });
});

describe('isUndecryptable', () => {
  it('is true only for messages whose keys have not arrived', () => {
    const base = { id: '1' } as Message;
    expect(isUndecryptable({ ...base, decryptionState: 'undecryptable' })).toBe(true);
    expect(isUndecryptable(base)).toBe(false);
  });
});
