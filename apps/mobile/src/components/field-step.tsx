import { useTranslation } from '@offline/i18n';
import { STEP_COUNT } from '@offline/messaging-domain';
import { Button, StepFrame, TextField, type TextFieldProps } from '@offline/ui';
import { useState } from 'react';

import { authErrorCopy } from '@/lib/auth-error';
import { useOnboarding } from '@/state/use-onboarding';

type FieldStepProps = {
  step: number;
  copy: 'phone' | 'username' | 'server';
  kind: NonNullable<TextFieldProps['kind']>;
  prefix?: string;
  /** Shown when the field is empty; submitted as-is when the user leaves it empty. */
  fallback?: string;
  onSubmit: (value: string) => void;
};

/** One onboarding step with a single field, a submit button and the flow's error. */
export function FieldStep({ step, copy, kind, prefix, fallback = '', onSubmit }: FieldStepProps) {
  const [value, setValue] = useState('');
  const { error, retryAfterMs, busy } = useOnboarding();
  const { t } = useTranslation('onboarding');
  const common = useTranslation('common').t;
  const errors = useTranslation('errors').t;
  const send = () => onSubmit(value.trim() || fallback);
  const copyOfError = error ? authErrorCopy(error, retryAfterMs) : null;
  const retryable = error === 'bridge_unreachable' || error === 'server_unreachable';
  return (
    <StepFrame step={step} total={STEP_COUNT} kicker={t('step.kicker', { step })} railLabel={t('step.rail', { step })} title={t(`${copy}.title`)} subtitle={t(`${copy}.subtitle`)}>
      <TextField
        autoFocus
        kind={kind}
        label={t(`${copy}.label`)}
        placeholder={fallback || t(`${copy}.placeholder`)}
        prefix={prefix}
        error={copyOfError ? errors(copyOfError.key, copyOfError.params) : null}
        onChangeText={setValue}
        onSubmit={send}
      />
      <Button label={retryable ? common('retry') : common('continue')} busy={busy} onPress={send} />
    </StepFrame>
  );
}
