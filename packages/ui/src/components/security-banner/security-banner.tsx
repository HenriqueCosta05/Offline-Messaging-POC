import { StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { Button } from '../button/button';

type SecurityBannerProps = { message: string; actionLabel: string; dismissLabel: string; onAction: () => void; onDismiss: () => void };

export function SecurityBanner({ message, actionLabel, dismissLabel, onAction, onDismiss }: SecurityBannerProps) {
  const { colors, type } = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.bar, { backgroundColor: colors.surface }]}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, { color: colors.text }]}>
        {message}
      </Text>
      <View style={styles.actions}>
        <Button compact label={actionLabel} onPress={onAction} />
        <Button compact variant="secondary" label={dismissLabel} onPress={onDismiss} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  actions: { flexDirection: 'row', gap: 8 },
});
