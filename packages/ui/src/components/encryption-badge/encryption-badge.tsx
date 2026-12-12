import { StyleSheet, Text, View } from 'react-native';

import { encryptionColor, encryptionGlyph, type EncryptionKind } from '../../logic/encryption';
import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';

type EncryptionBadgeProps = { kind: EncryptionKind; label: string };

export function EncryptionBadge({ kind, label }: EncryptionBadgeProps) {
  const { colors, type } = useTheme();
  const tone = encryptionColor(kind, colors);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={label} style={[styles.pill, { borderColor: tone }]}>
      <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[type.caption, { color: tone }]}>
        {encryptionGlyph(kind)}
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.caption, { color: colors.text }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
