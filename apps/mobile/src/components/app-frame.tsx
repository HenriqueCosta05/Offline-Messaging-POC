import type { ReactNode } from 'react';

/** Native screens already fill the device, so the frame passes them through. */
export function AppFrame({ children }: { children: ReactNode }) {
  return children;
}
