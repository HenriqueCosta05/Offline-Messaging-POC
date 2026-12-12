import { FieldStep } from '@/components/field-step';
import { useOnboardingFlow } from '@/state/onboarding-provider';

export default function UsernameScreen() {
  const flow = useOnboardingFlow();
  return <FieldStep step={2} copy="username" kind="username" prefix="@" onSubmit={(name) => flow.submitUsername(name)} />;
}
