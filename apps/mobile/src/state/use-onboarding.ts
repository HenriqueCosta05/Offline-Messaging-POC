import { useSyncExternalStore } from 'react';

import type { OnboardingState } from '@offline/messaging-domain';
import { useOnboardingFlow } from '@/state/onboarding-provider';

export function useOnboarding(): OnboardingState {
  const flow = useOnboardingFlow();
  return useSyncExternalStore(flow.subscribe, flow.snapshot);
}
