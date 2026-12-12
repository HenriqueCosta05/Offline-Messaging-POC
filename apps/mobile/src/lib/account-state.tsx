import { AppStateProvider } from '@offline/state';
import { useEffect, useMemo, type ReactNode } from 'react';

import type { MessagingServices } from '@/adapters/create-messaging';
import { DemoControlsProvider } from '@/lib/demo-controls';

type AccountStateProps = { userId: string | null; create: (userId: string) => MessagingServices; children: ReactNode };

/** One cache per account: the key remounts the state tree, so chats never leak across sign-ins. */
export function AccountState({ userId, create, children }: AccountStateProps) {
  const services = useMemo(() => (userId ? create(userId) : null), [userId, create]);
  useEffect(() => () => services?.dispose(), [services]);
  if (!services) return children;
  return (
    <DemoControlsProvider controls={services.demo}>
      <AppStateProvider key={services.messaging.selfId} ports={{ messaging: services.messaging }}>
        {children}
      </AppStateProvider>
    </DemoControlsProvider>
  );
}
