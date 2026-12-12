import { useTranslation } from '@offline/i18n';
import { STEP_COUNT } from '@offline/messaging-domain';
import { Button, StepFrame, TextField } from '@offline/ui';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';

import { ErrorNotice } from '@/components/error-notice';
import { signInOptions } from '@/lib/sign-in-options';
import { useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

const STEP = 3;

function PasswordForm({ fallback }: { fallback: boolean }) {
  const flow = useOnboardingFlow();
  const { busy } = useOnboarding();
  const { t } = useTranslation('onboarding');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const submit = () => flow.signInWithPassword(username, password);
  return (
    <>
      <TextField kind="username" label={t('signin.username.label')} placeholder={t('signin.username.placeholder')} onChangeText={setUsername} />
      <TextField secure label={t('signin.password.label')} placeholder={t('signin.password.placeholder')} onChangeText={setPassword} onSubmit={submit} />
      <Button label={t('signin.password.submit')} variant={fallback ? 'secondary' : 'primary'} busy={busy} onPress={submit} />
    </>
  );
}

export default function SignInScreen() {
  const flow = useOnboardingFlow();
  const { server, provisioningAvailable, busy } = useOnboarding();
  const { t } = useTranslation('onboarding');
  if (!server) return null;
  const options = signInOptions(server, provisioningAvailable);
  const createUrl = flow.createAccountUrl();
  return (
    <StepFrame step={STEP} total={STEP_COUNT} kicker={t('step.kicker', { step: STEP })} railLabel={t('step.rail', { step: STEP })} title={t('signin.title')} subtitle={t('signin.subtitle', { server: server.name })}>
      <ErrorNotice />
      {options.oauth ? <Button label={t('signin.oauth', { server: server.name })} busy={busy} onPress={() => flow.signInWithOAuth()} /> : null}
      {options.password ? <PasswordForm fallback={options.passwordIsFallback} /> : null}
      {createUrl ? <Button variant="secondary" label={t('signin.create')} onPress={() => void WebBrowser.openBrowserAsync(createUrl)} /> : null}
      {options.phone ? <Button variant="secondary" label={t('signin.phone')} onPress={() => flow.startProvisioning()} /> : null}
      <Button variant="secondary" label={t('server.change')} onPress={() => flow.changeServer()} />
    </StepFrame>
  );
}
