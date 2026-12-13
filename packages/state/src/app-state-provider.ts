import type { Secret } from '@offline/messaging-domain';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createElement, useMemo, useState, type ReactNode } from 'react';

import { AppContext, type AppPorts } from './app-context';
import { useMessagingSync } from './messaging-sync';
import { createAppQueryClient } from './query-client';
import { createExternalStore } from './external-store';
import { createUiStore } from './ui-store';

type Props = { ports: AppPorts; queryClient?: QueryClient; children?: ReactNode };

/** The one provider: query cache, injected ports, UI store and realtime sync. */
export function AppStateProvider({ ports, queryClient, children }: Props) {
  const [ownClient] = useState(createAppQueryClient);
  const [ui] = useState(createUiStore);
  const [recovery] = useState(() => createExternalStore<Secret | null>(null));
  const client = queryClient ?? ownClient;
  const value = useMemo(() => ({ ports, ui, recovery }), [ports, ui, recovery]);
  useMessagingSync(ports.messaging, client);
  return createElement(QueryClientProvider, { client }, createElement(AppContext.Provider, { value }, children));
}
