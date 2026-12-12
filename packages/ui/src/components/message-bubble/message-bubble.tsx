import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bubbleCorners } from '../../logic/bubble';
import { MAX_FONT_SCALE, MIN_TARGET } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { DeliveryTicks } from '../delivery-ticks/delivery-ticks';
import type { MessageBubbleProps } from './types';

function FailedRow({ failedLabel, retryLabel, onRetry }: Pick<MessageBubbleProps, 'failedLabel' | 'retryLabel' | 'onRetry'>) {
  const { colors, type } = useTheme();
  return (
    <View style={styles.failed}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, { color: colors.error }]}>
        {failedLabel}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={retryLabel} onPress={onRetry} style={styles.retry}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, styles.retryText, { color: colors.text }]}>
          {retryLabel}
        </Text>
      </Pressable>
    </View>
  );
}

export function MessageBubble(props: MessageBubbleProps) {
  const { colors, radii, type } = useTheme();
  const outgoing = props.direction === 'outgoing';
  const corners = bubbleCorners(props.direction, props.position ?? 'single', radii.bubble, radii.tight);
  const failed = props.status === 'failed';
  return (
    <View style={[styles.line, outgoing ? styles.lineOut : styles.lineIn]}>
      <View style={[styles.bubble, corners, { backgroundColor: outgoing ? colors.bubbleOut : colors.bubbleIn }]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.body, { color: colors.text }]}>
          {props.text}
        </Text>
        <View style={styles.meta}>
          <Text maxFontSizeMultiplier={1.3} style={[type.caption, { color: colors.textMuted }]}>
            {props.timeLabel}
          </Text>
          {outgoing && props.status && props.statusLabel ? <DeliveryTicks status={props.status} label={props.statusLabel} /> : null}
        </View>
        {failed ? <FailedRow failedLabel={props.failedLabel} retryLabel={props.retryLabel} onRetry={props.onRetry} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 1 },
  lineOut: { justifyContent: 'flex-end' },
  lineIn: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  meta: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 4 },
  failed: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  retry: { minHeight: MIN_TARGET, justifyContent: 'center', paddingHorizontal: 8 },
  retryText: { fontWeight: '600', textDecorationLine: 'underline' },
});
