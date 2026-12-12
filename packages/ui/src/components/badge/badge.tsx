import { StyleSheet, Text, View } from 'react-native';

import { badgeLabel } from '../../logic/badge';
import { useTheme } from '../../tokens/theme';

type BadgeProps = { count: number; muted?: boolean; accessibilityLabel?: string };

export function Badge({ count, muted = false, accessibilityLabel }: BadgeProps) {
  const { colors, type } = useTheme();
  const label = badgeLabel(count);
  if (!label) return null;
  const palette = muted ? { bg: colors.accent, fg: colors.text } : { bg: colors.positive, fg: colors.onPositive };
  return (
    <View accessible accessibilityLabel={accessibilityLabel ?? label} style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text maxFontSizeMultiplier={1.3} style={[type.caption, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
});
