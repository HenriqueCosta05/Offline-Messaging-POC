import { Secret } from '@offline/messaging-domain';
import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from './query-keys';
import { FakeSecurityFailure, FakeSecurityPort, RECOVERY_KEY } from './test/fake-security';
import { setup } from './test/harness';
import { useEnableBackup, useRestoreFromRecoveryKey, useSecurityStatus } from './use-security';

afterEach(cleanup);

const status = () => ({ ...useSecurityStatus() });
const backup = () => ({ ...useEnableBackup() });
const restoring = () => ({ ...useRestoreFromRecoveryKey() });

describe('useSecurityStatus', () => {
  it('reads the status and stays idle without a security port', async () => {
    const security = new FakeSecurityPort();
    const { result } = setup(status, new FakeMessagingPort(), security);
    await waitFor(() => expect(result.current.data).toEqual({ encryptionReady: true, deviceVerified: false, backupEnabled: false }));
    const none = setup(status);
    expect(none.result.current.fetchStatus).toBe('idle');
  });

  it('surfaces a failure instead of retrying it', async () => {
    const security = new FakeSecurityPort();
    security.failNext = new FakeSecurityFailure('crypto_unavailable');
    const { result } = setup(status, new FakeMessagingPort(), security);
    await waitFor(() => expect(result.current.error).toMatchObject({ code: 'crypto_unavailable' }));
  });
});

describe('useEnableBackup', () => {
  it('keeps the key in memory only, refreshes the status and clears the key once confirmed', async () => {
    const security = new FakeSecurityPort();
    const { result, client } = setup(() => ({ backup: backup(), status: status() }), new FakeMessagingPort(), security);
    await waitFor(() => expect(result.current.status.data?.backupEnabled).toBe(false));
    act(() => result.current.backup.enable());
    await waitFor(() => expect(result.current.backup.recoveryKey?.reveal()).toBe(RECOVERY_KEY));
    await waitFor(() => expect(result.current.status.data?.backupEnabled).toBe(true));
    expect(JSON.stringify(client.getQueryCache().getAll().map((q) => q.state.data))).not.toContain(RECOVERY_KEY);
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state.data ?? null))).not.toContain(RECOVERY_KEY);
    act(() => result.current.backup.confirmSaved());
    expect(result.current.backup.recoveryKey).toBeNull();
    expect(client.getQueryData(queryKeys.securityStatus())).toBeDefined();
  });

  it('does not create a second key while one is waiting to be confirmed', async () => {
    const security = new FakeSecurityPort();
    const spy = vi.spyOn(security, 'enableBackup');
    const { result } = setup(backup, new FakeMessagingPort(), security);
    act(() => result.current.enable());
    await waitFor(() => expect(result.current.recoveryKey).not.toBeNull());
    act(() => result.current.enable());
    expect(spy).toHaveBeenCalledOnce();
  });

  it('reports a failure, shows no key and does not retry', async () => {
    const security = new FakeSecurityPort();
    security.failNext = new FakeSecurityFailure('backup_failed');
    const spy = vi.spyOn(security, 'enableBackup');
    const { result } = setup(backup, new FakeMessagingPort(), security);
    act(() => result.current.enable());
    await waitFor(() => expect(result.current.error).toMatchObject({ code: 'backup_failed' }));
    expect(result.current.recoveryKey).toBeNull();
    expect(spy).toHaveBeenCalledOnce();
  });

  it('fails clearly when the account has no security port', async () => {
    const { result } = setup(backup);
    act(() => result.current.enable());
    await waitFor(() => expect(result.current.error?.message).toBe('security_unavailable'));
  });
});

describe('useRestoreFromRecoveryKey', () => {
  it('restores with the right key and refreshes the status and messages', async () => {
    const security = new FakeSecurityPort();
    const { result, client } = setup(() => ({ restore: restoring(), status: status() }), new FakeMessagingPort(), security);
    await waitFor(() => expect(result.current.status.data?.deviceVerified).toBe(false));
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    act(() => result.current.restore.restore(Secret.of(RECOVERY_KEY)));
    await waitFor(() => expect(result.current.restore.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.status.data?.deviceVerified).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.messagesRoot() });
  });

  it('keeps a wrong recovery key out of the error and the caches', async () => {
    const security = new FakeSecurityPort();
    const { result, client, unmount } = setup(restoring, new FakeMessagingPort(), security);
    act(() => result.current.restore(Secret.of('wrong key')));
    await waitFor(() => expect(result.current.error).toMatchObject({ code: 'restore_failed' }));
    expect(result.current.error?.message).not.toContain('wrong');
    expect(result.current.isSuccess).toBe(false);
    unmount();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
  });

  it('can be reset after a failure', async () => {
    const { result } = setup(restoring, new FakeMessagingPort(), new FakeSecurityPort());
    act(() => result.current.restore(Secret.of('x')));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    act(() => result.current.reset());
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});
