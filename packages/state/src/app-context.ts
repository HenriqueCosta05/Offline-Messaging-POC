import type { MessagingPort } from '@offline/messaging-domain';
import { createContext, useContext } from 'react';

import type { UiStore } from './ui-store';

/** Everything the app injects. The package never creates adapters. */
export type AppPorts = { messaging: MessagingPort };
export type AppContextValue = { ports: AppPorts; ui: UiStore };

export const AppContext = createContext<AppContextValue | null>(null);

function useAppContext(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppStateProvider is missing: wrap the app in <AppStateProvider ports={...}>.');
  return value;
}

export const usePorts = (): AppPorts => useAppContext().ports;
export const useUiStore = (): UiStore => useAppContext().ui;
