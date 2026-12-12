import { useTranslation } from '@offline/i18n';
import { useTheme } from '@offline/ui';
import { Text } from 'react-native';

import { authErrorCopy } from '@/lib/auth-error';
import { useOnboarding } from '@/state/use-onboarding';

/** The flow's current error, announced to screen readers; renders nothing without one. */
export function ErrorNotice() {
  const { error, retryAfterMs } = useOnboarding();
  const { colors, type } = useTheme();
  const errors = useTranslation('errors').t;
  if (!error) return null;
  const copy = authErrorCopy(error, retryAfterMs);
  return (
    <Text accessibilityRole="alert" style={[type.subhead, { color: colors.error }]}>
      {errors(copy.key, copy.params)}
    </Text>
  );
}
