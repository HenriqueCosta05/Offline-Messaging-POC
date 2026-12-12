import { FieldStep } from '@/components/field-step';
import { useOnboardingFlow } from '@/state/onboarding-provider';

export default function PhoneScreen() {
  const flow = useOnboardingFlow();
  return <FieldStep step={3} copy="phone" kind="phone" onSubmit={(phone) => flow.submitPhone(phone)} />;
}
