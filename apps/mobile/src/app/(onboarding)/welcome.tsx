import { useTranslation } from '@offline/i18n';
import { STEP_COUNT } from '@offline/messaging-domain';
import { Button, StepFrame } from '@offline/ui';

import { ErrorNotice } from '@/components/error-notice';
import { useOnboardingFlow } from '@/state/onboarding-provider';

export default function WelcomeScreen() {
  const flow = useOnboardingFlow();
  const { t } = useTranslation('onboarding');
  return (
    <StepFrame step={1} total={STEP_COUNT} kicker={t('step.kicker', { step: 1 })} railLabel={t('step.rail', { step: 1 })} title={t('welcome.title')} subtitle={t('welcome.subtitle')}>
      <ErrorNotice />
      <Button label={t('welcome.start')} onPress={() => flow.start()} />
    </StepFrame>
  );
}
