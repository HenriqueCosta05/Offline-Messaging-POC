import type { ConnectionStatus } from '@offline/messaging-domain';
import { useQuery } from '@tanstack/react-query';

import { usePorts } from './app-context';
import { queryKeys } from './query-keys';

/** Read from the cache the sync keeps current; the port is only asked for the first value. */
export function useConnectionStatus(): ConnectionStatus {
  const { messaging } = usePorts();
  const { data } = useQuery({
    queryKey: queryKeys.connection(),
    queryFn: () => messaging.connectionStatus(),
    initialData: () => messaging.connectionStatus(),
    staleTime: Infinity,
    networkMode: 'always',
  });
  return data;
}
