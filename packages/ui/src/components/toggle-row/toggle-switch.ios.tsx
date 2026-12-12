import { Host, Toggle } from '@expo/ui/swift-ui';
import { accessibilityLabel, disabled as disabledModifier, labelsHidden, tint } from '@expo/ui/swift-ui/modifiers';

import { useTheme } from '../../tokens/theme';
import type { ToggleSwitchProps } from './types';

export function ToggleSwitch({ title, value, disabled = false, onValueChange }: ToggleSwitchProps) {
  const { colors, scheme } = useTheme();
  return (
    <Host matchContents colorScheme={scheme}>
      <Toggle
        isOn={value}
        onIsOnChange={onValueChange}
        modifiers={[labelsHidden(), tint(colors.positive), disabledModifier(disabled), accessibilityLabel(title)]}
      />
    </Host>
  );
}
