import { useTranslation } from '@offline/i18n';
import { PERMISSION_KINDS, STEP_COUNT } from '@offline/messaging-domain';
import { Button, PermissionRow, StepFrame } from '@offline/ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { canAsk, permissionKeys, statusKey } from '@/lib/permission-copy';
import { useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

export default function PermissionsScreen() {
  const { permissions } = useOnboarding();
  const flow = useOnboardingFlow();
  const { t } = useTranslation('onboarding');
  const common = useTranslation('common').t;
  useEffect(() => {
    flow.loadPermissions();
  }, [flow]);
  return (
    <StepFrame step={4} total={STEP_COUNT} kicker={t('step.kicker', { step: 4 })} railLabel={t('step.rail', { step: 4 })} title={t('permissions.title')} subtitle={t('permissions.subtitle')}>
      {PERMISSION_KINDS.map((kind) => (
        <PermissionRow
          key={kind}
          title={t(permissionKeys(kind).title)}
          reason={t(permissionKeys(kind).reason)}
          actionLabel={common('allow')}
          status={t(statusKey(permissions[kind], Platform.OS, kind))}
          actionable={canAsk(permissions[kind], Platform.OS, kind)}
          onRequest={() => flow.requestPermission(kind)}
        />
      ))}
      <Button label={common('finish')} onPress={() => flow.finish()} />
    </StepFrame>
  );
}
