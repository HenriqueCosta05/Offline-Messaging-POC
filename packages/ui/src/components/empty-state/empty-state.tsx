import { StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { Button } from '../button/button';

type EmptyStateProps = { title: string; message: string; actionLabel?: string; onAction?: () => void };

export function EmptyState({ title, message, actionLabel, onAction }: EmptyStateProps) {
  const { colors, type } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.title, styles.centered, { color: colors.text }]}>
        {title}
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.body, styles.centered, { color: colors.textMuted }]}>
        {message}
      </Text>
      {actionLabel && onAction ? <Button compact label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  centered: { textAlign: 'center' },
});
