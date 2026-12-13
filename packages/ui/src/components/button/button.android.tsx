import { Button as ComposeButton, FilledTonalButton, Host, LoadingIndicator, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import { buttonColors } from '../../logic/palette';
import { useTheme } from '../../tokens/theme';
import type { ButtonProps } from './types';

export function Button({ label, variant = 'primary', busy = false, disabled = false, compact = false, onPress }: ButtonProps) {
  const { colors, scheme } = useTheme();
  const palette = buttonColors(variant, colors);
  const Kind = variant === "secondary" ? FilledTonalButton : ComposeButton;
  return (
    <Host matchContents={compact ? true : { vertical: true }} colorScheme={scheme}>
      <Kind
        onClick={onPress}
        enabled={!(busy || disabled)}
        colors={{ containerColor: palette.container, contentColor: palette.content, disabledContainerColor: palette.disabled }}
        modifiers={compact ? [] : [fillMaxWidth()]}>
        {busy ? <LoadingIndicator /> : <Text>{label}</Text>}
      </Kind>
    </Host>
  );
}
