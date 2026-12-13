import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE, MIN_TARGET } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import type { TextFieldProps } from './types';

type FieldShellProps = Pick<TextFieldProps, 'prefix' | 'error'> & { children: ReactNode };

export function FieldShell({ prefix, error, children }: FieldShellProps) {
  const { colors, radii, type } = useTheme();
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);
  const border = error ? { borderWidth: 2, borderColor: colors.error } : null;
  return (
    <View style={styles.wrap}>
      <View style={[styles.field, { backgroundColor: colors.surface, borderRadius: radii.md }, border]}>
        {prefix ? (
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.headline, { color: colors.textMuted }]}>
            {prefix}
          </Text>
        ) : null}
        {children}
      </View>
      {error ? (
        <Text accessibilityRole="alert" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  field: { minHeight: MIN_TARGET + 8, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
});
