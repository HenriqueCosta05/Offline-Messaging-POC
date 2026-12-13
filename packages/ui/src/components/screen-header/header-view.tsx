import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import type { ScreenHeaderProps } from './types';

type HeaderViewProps = ScreenHeaderProps & { titleStyle: TextStyle };

export function HeaderView({ title, trailing, titleStyle }: HeaderViewProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.bar}>
      <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, titleStyle, { color: colors.text }]}>
        {title}
      </Text>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 16, paddingVertical: 8 },
  title: { flex: 1 },
});
