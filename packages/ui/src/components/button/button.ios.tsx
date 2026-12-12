import { Button as SwiftButton, Host, ProgressView, Text } from '@expo/ui/swift-ui';
import { buttonStyle, controlSize, disabled as disabledModifier, foregroundStyle, frame, tint } from '@expo/ui/swift-ui/modifiers';

import { buttonColors } from '../../logic/palette';
import { useTheme } from '../../tokens/theme';
import type { ButtonProps } from './types';

const stretch = (compact: boolean) => (compact ? [] : [frame({ maxWidth: Infinity })]);

const styleModifiers = ({ variant = 'primary', compact = false }: ButtonProps, tinted: string, inactive: boolean) => [
  buttonStyle(variant === 'secondary' ? 'bordered' : 'borderedProminent'),
  controlSize(compact ? 'regular' : 'large'),
  tint(tinted),
  disabledModifier(inactive),
];

export function Button(props: ButtonProps) {
  const { label, variant = 'primary', busy = false, disabled = false, compact = false, onPress } = props;
  const { colors, scheme } = useTheme();
  const palette = buttonColors(variant, colors);
  return (
    <Host matchContents={compact ? true : { vertical: true }} colorScheme={scheme}>
      <SwiftButton
        role={variant === 'destructive' ? 'destructive' : 'default'}
        onPress={onPress}
        modifiers={styleModifiers(props, palette.container, busy || disabled)}>
        {busy ? (
          <ProgressView modifiers={stretch(compact)} />
        ) : (
          <Text modifiers={[foregroundStyle(palette.content), ...stretch(compact)]}>{label}</Text>
        )}
      </SwiftButton>
    </Host>
  );
}
