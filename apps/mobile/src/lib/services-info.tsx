import { createContext, useContext, type ReactNode } from 'react';

import type { MessagingServices } from '@/adapters/messaging-services';

export type ServicesInfo = Pick<MessagingServices, 'keysPersist' | 'notice'>;

const NONE: ServicesInfo = { keysPersist: true, notice: null };
const ServicesInfoContext = createContext<ServicesInfo>(NONE);

export function ServicesInfoProvider({ info, children }: { info: ServicesInfo; children: ReactNode }) {
  return <ServicesInfoContext.Provider value={info}>{children}</ServicesInfoContext.Provider>;
}

/** What the screens need to know about the backend, without knowing which adapter it is. */
export const useServicesInfo = () => useContext(ServicesInfoContext);
