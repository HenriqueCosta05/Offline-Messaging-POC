import { FieldStep } from '@/components/field-step';
import { useOnboardingFlow } from '@/state/onboarding-provider';

export default function ServerScreen() {
  const flow = useOnboardingFlow();
  return <FieldStep step={2} copy="server" kind="url" fallback={flow.defaultServer} onSubmit={(input) => flow.chooseServer(input)} />;
}
