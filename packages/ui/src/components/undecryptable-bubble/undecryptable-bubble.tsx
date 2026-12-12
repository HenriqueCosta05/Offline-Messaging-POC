import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE, MIN_TARGET } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';

type UndecryptableBubbleProps = { text: string; hint: string; timeLabel: string; actionLabel?: string; onAction?: () => void };

export function UndecryptableBubble({ text, hint, timeLabel, actionLabel, onAction }: UndecryptableBubbleProps) {
  const { colors, radii, type } = useTheme();
  return (
    <View style={styles.line}>
      <View style={[styles.bubble, { backgroundColor: colors.bubbleIn, borderRadius: radii.bubble, borderColor: colors.textFaint }]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.body, styles.italic, { color: colors.text }]}>
          {text}
        </Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, { color: colors.textMuted }]}>
          {hint}
        </Text>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} style={styles.action}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, styles.actionText, { color: colors.text }]}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
        <Text maxFontSizeMultiplier={1.3} style={[type.caption, styles.time, { color: colors.textMuted }]}>
          {timeLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 12, paddingVertical: 1 },
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, gap: 4, borderWidth: 1, borderStyle: 'dashed' },
  italic: { fontStyle: 'italic' },
  action: { minHeight: MIN_TARGET, justifyContent: 'center' },
  actionText: { fontWeight: '600', textDecorationLine: 'underline' },
  time: { alignSelf: 'flex-end' },
});
