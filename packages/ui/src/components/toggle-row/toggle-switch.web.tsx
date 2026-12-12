import { Switch } from 'react-native';

import { useTheme } from '../../tokens/theme';
import type { ToggleSwitchProps } from './types';

export function ToggleSwitch({ title, value, disabled = false, onValueChange }: ToggleSwitchProps) {
  const { colors } = useTheme();
  return (
    <Switch
      accessibilityLabel={title}
      value={value}
      disabled={disabled}
      onValueChange={onValueChange}
      trackColor={{ true: colors.positive, false: colors.surface }}
    />
  );
}
