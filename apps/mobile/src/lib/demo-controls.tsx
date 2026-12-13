import { createContext, useContext, type ReactNode } from 'react';

import type { DemoControls } from '@/adapters/demo/demo-messaging';

const DemoControlsContext = createContext<DemoControls | null>(null);

export function DemoControlsProvider({ controls, children }: { controls: DemoControls | null; children: ReactNode }) {
  return <DemoControlsContext.Provider value={controls}>{children}</DemoControlsContext.Provider>;
}

/** Null with a real backend: the settings screen then hides the demo switches. */
export const useDemoControls = () => useContext(DemoControlsContext);
