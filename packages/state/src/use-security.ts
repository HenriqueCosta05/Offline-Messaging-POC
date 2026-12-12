import type { Secret, SecurityPort } from '@offline/messaging-domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { usePorts, useRecoveryStore } from './app-context';
import { queryKeys } from './query-keys';

function requireSecurity(security: SecurityPort | null | undefined): SecurityPort {
  if (!security) throw new Error('security_unavailable');
  return security;
}

/** Status flags only: they hold no key material, so they may live in the query cache. */
export function useSecurityStatus() {
  const { security } = usePorts();
  return useQuery({
    queryKey: queryKeys.securityStatus(),
    queryFn: () => requireSecurity(security).getStatus(),
    enabled: Boolean(security),
    retry: false,
  });
}

/** Mutations keep their result and variables in a cache, so secrets go around them, never through them. */
const secretMutation = { retry: false, gcTime: 0, networkMode: 'always' } as const;

/** The new recovery key stays in memory until `confirmSaved`; it is never in the query cache. */
export function useEnableBackup() {
  const { security } = usePorts();
  const recovery = useRecoveryStore();
  const client = useQueryClient();
  const recoveryKey = useSyncExternalStore(recovery.subscribe, recovery.snapshot);
  const mutation = useMutation<void, Error, void>({
    ...secretMutation,
    mutationFn: async () => recovery.set(await requireSecurity(security).enableBackup()),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.securityStatus() }),
  });
  const enable = useCallback(() => !recovery.snapshot() && mutation.mutate(), [recovery, mutation]);
  const confirmSaved = useCallback(() => recovery.set(null), [recovery]);
  return { enable, confirmSaved, recoveryKey, isPending: mutation.isPending, error: mutation.error, reset: mutation.reset };
}

export function useRestoreFromRecoveryKey() {
  const { security } = usePorts();
  const client = useQueryClient();
  const mutation = useMutation<void, Error, Secret>({
    ...secretMutation,
    mutationFn: (key) => requireSecurity(security).restoreFromRecoveryKey(key),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: queryKeys.securityStatus() }), client.invalidateQueries({ queryKey: queryKeys.messagesRoot() })]),
  });
  return { restore: mutation.mutate, isPending: mutation.isPending, isSuccess: mutation.isSuccess, error: mutation.error, reset: mutation.reset };
}
