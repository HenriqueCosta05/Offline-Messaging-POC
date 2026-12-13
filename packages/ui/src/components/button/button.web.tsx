import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { buttonColors } from '../../logic/palette';
import { MAX_FONT_SCALE, MIN_TARGET } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import type { ButtonProps } from './types';

export function Button({ label, variant = 'primary', busy = false, disabled = false, compact = false, onPress }: ButtonProps) {
  const { colors, radii, type } = useTheme();
  const palette = buttonColors(variant, colors);
  const inactive = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={[styles.base, compact ? styles.compact : styles.full, { backgroundColor: disabled ? palette.disabled : palette.container, borderRadius: radii.lg }]}>
      {busy ? (
        <ActivityIndicator color={palette.content} />
      ) : (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.headline, { color: palette.content }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  full: { minHeight: 52 },
  compact: { minHeight: MIN_TARGET, paddingHorizontal: 16 },
});
