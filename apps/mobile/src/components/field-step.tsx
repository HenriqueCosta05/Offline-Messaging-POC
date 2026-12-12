import { useTranslation } from '@offline/i18n';
import { Button, StepFrame, TextField, type TextFieldProps } from '@offline/ui';
import { useState } from 'react';

import { useOnboarding } from '@/state/use-onboarding';

type FieldStepProps = {
  step: 1 | 2;
  copy: 'phone' | 'username';
  kind: NonNullable<TextFieldProps['kind']>;
  prefix?: string;
  onSubmit: (value: string) => void;
};

/** One onboarding step with a single field, a submit button and the flow's error. */
export function FieldStep({ step, copy, kind, prefix, onSubmit }: FieldStepProps) {
  const [value, setValue] = useState('');
  const { error, busy } = useOnboarding();
  const { t } = useTranslation('onboarding');
  const common = useTranslation('common').t;
  const errors = useTranslation('errors').t;
  const send = () => onSubmit(value);
  return (
    <StepFrame step={step} kicker={t('step.kicker', { step })} railLabel={t('step.rail', { step })} title={t(`${copy}.title`)} subtitle={t(`${copy}.subtitle`)}>
      <TextField
        autoFocus
        kind={kind}
        label={t(`${copy}.label`)}
        placeholder={t(`${copy}.placeholder`)}
        prefix={prefix}
        error={error ? errors(error) : null}
        onChangeText={setValue}
        onSubmit={send}
      />
      <Button label={error === 'bridge_unreachable' ? common('retry') : common('continue')} busy={busy} onPress={send} />
    </StepFrame>
  );
}
