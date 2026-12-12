import { Host, Switch } from '@expo/ui/jetpack-compose';

import { useTheme } from '../../tokens/theme';
import type { ToggleSwitchProps } from './types';

export function ToggleSwitch({ value, disabled = false, onValueChange }: ToggleSwitchProps) {
  const { colors, scheme } = useTheme();
  return (
    <Host matchContents colorScheme={scheme}>
      <Switch
        value={value}
        enabled={!disabled}
        onCheckedChange={onValueChange}
        colors={{ checkedTrackColor: colors.positive, checkedThumbColor: colors.onPositive }}
      />
    </Host>
  );
}
