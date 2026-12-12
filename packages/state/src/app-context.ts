import type { MessagingPort, Secret, SecurityPort } from '@offline/messaging-domain';
import { createContext, useContext } from 'react';

import type { ExternalStore } from './external-store';
import type { UiStore } from './ui-store';

/** Everything the app injects. The package never creates adapters. */
export type AppPorts = { messaging: MessagingPort; security?: SecurityPort | null };
/** `recovery` is memory only: a new recovery key waits here until the user confirms it is saved. */
export type AppContextValue = { ports: AppPorts; ui: UiStore; recovery: ExternalStore<Secret | null> };

export const AppContext = createContext<AppContextValue | null>(null);

function useAppContext(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppStateProvider is missing: wrap the app in <AppStateProvider ports={...}>.');
  return value;
}

export const usePorts = (): AppPorts => useAppContext().ports;
export const useUiStore = (): UiStore => useAppContext().ui;
export const useRecoveryStore = (): ExternalStore<Secret | null> => useAppContext().recovery;
