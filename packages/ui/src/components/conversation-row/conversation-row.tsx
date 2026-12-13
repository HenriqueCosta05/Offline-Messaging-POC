import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { Avatar } from '../avatar/avatar';
import { Badge } from '../badge/badge';
import { DeliveryTicks } from '../delivery-ticks/delivery-ticks';
import type { ConversationRowProps } from './types';

export function ConversationRow(props: ConversationRowProps) {
  const { colors, type } = useTheme();
  const unread = (props.unreadCount ?? 0) > 0;
  const showTicks = props.deliveryStatus !== undefined && props.deliveryLabel !== undefined;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.accessibilityLabel} onPress={props.onPress} style={styles.row}>
      <Avatar id={props.id} name={props.title} />
      <View style={styles.middle}>
        <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.headline, { color: colors.text }]}>
          {props.title}
        </Text>
        <View style={styles.previewLine}>
          {showTicks ? <DeliveryTicks status={props.deliveryStatus!} label={props.deliveryLabel!} /> : null}
          <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, styles.preview, { color: colors.textMuted }]}>
            {props.preview}
          </Text>
        </View>
      </View>
      <View style={styles.trailing}>
        <Text maxFontSizeMultiplier={1.3} style={[type.footnote, { color: unread ? colors.text : colors.textMuted }]}>
          {props.timeLabel}
        </Text>
        <Badge count={props.unreadCount ?? 0} muted={props.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 8 },
  middle: { flex: 1, gap: 2 },
  previewLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  preview: { flex: 1 },
  trailing: { alignItems: 'flex-end', gap: 4 },
});
