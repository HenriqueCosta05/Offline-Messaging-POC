import { useState } from 'react';

import { Button, StepFrame, TextField } from '@offline/ui';

import { errorMessage } from '@/lib/onboarding-copy';
import { useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

export default function UsernameScreen() {
  const [username, setUsername] = useState('');
  const { error, busy } = useOnboarding();
  const flow = useOnboardingFlow();
  const send = () => flow.submitUsername(username);
  return (
    <StepFrame step={2} kicker="2 de 3" railLabel="Etapa 2 de 3" title="Escolha seu nome" subtitle="É o endereço pelo qual as pessoas te encontram. Ele não muda depois.">
      <TextField
        autoFocus
        kind="username"
        label="Nome de usuário"
        placeholder="seu.nome"
        prefix="@"
        error={error ? errorMessage(error) : null}
        onChangeText={setUsername}
        onSubmit={send}
      />
      <Button label={error === 'bridge_unreachable' ? 'Tentar de novo' : 'Continuar'} busy={busy} onPress={send} />
    </StepFrame>
  );
}
