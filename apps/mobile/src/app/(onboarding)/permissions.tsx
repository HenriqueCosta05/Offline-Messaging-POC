import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Button, PermissionRow, StepFrame } from '@offline/ui';
import { PERMISSION_KINDS, type PermissionKind, type PermissionStatus } from '@offline/messaging-domain';
import { PERMISSION_COPY, statusLabel } from '@/lib/onboarding-copy';
import { useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

const askable = (kind: PermissionKind, status: PermissionStatus) =>
  status === 'undetermined' && !(Platform.OS === 'ios' && kind === 'nearby');

export default function PermissionsScreen() {
  const { permissions } = useOnboarding();
  const flow = useOnboardingFlow();
  useEffect(() => {
    flow.loadPermissions();
  }, [flow]);
  return (
    <StepFrame step={3} kicker="3 de 3" railLabel="Etapa 3 de 3" title="O que o app pode usar" subtitle="Tudo é opcional. Dá para mudar depois nos Ajustes.">
      {PERMISSION_KINDS.map((kind) => (
        <PermissionRow
          key={kind}
          {...PERMISSION_COPY[kind]}
          actionLabel="Permitir"
          status={statusLabel(permissions[kind], Platform.OS, kind)}
          actionable={askable(kind, permissions[kind])}
          onRequest={() => flow.requestPermission(kind)}
        />
      ))}
      <Button label="Concluir" onPress={() => flow.finish()} />
    </StepFrame>
  );
}
