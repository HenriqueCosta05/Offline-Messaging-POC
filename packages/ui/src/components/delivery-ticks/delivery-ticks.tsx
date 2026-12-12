import { Text } from 'react-native';

import { tickState, type DeliveryStatus, type TickState } from '../../logic/delivery';
import { useTheme } from '../../tokens/theme';

type DeliveryTicksProps = { status: DeliveryStatus; label: string };

export function DeliveryTicks({ status, label }: DeliveryTicksProps) {
  const { colors, type } = useTheme();
  const { glyph, tone } = tickState(status);
  const color: Record<TickState['tone'], string> = { muted: colors.textMuted, strong: colors.text, error: colors.error };
  return (
    <Text accessibilityLabel={label} maxFontSizeMultiplier={1.3} style={[type.caption, { color: color[tone] }]}>
      {glyph}
    </Text>
  );
}
