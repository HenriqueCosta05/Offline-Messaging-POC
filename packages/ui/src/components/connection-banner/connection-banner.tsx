import { StyleSheet, Text, View } from 'react-native';

import { bannerDot, type BannerKind } from '../../logic/palette';
import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';

type ConnectionBannerProps = { kind: BannerKind; label: string };

export function ConnectionBanner({ kind, label }: ConnectionBannerProps) {
  const { colors, type } = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.bar, { backgroundColor: colors.surface }]}>
      <View style={[styles.dot, { backgroundColor: bannerDot(kind, colors) }]} />
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, { color: colors.text }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 16, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
