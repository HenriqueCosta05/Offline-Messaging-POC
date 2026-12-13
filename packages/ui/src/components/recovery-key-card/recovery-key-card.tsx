import { StyleSheet, Text, View } from 'react-native';

import { groupRecoveryKey } from '../../logic/encryption';
import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { Button } from '../button/button';

export type RecoveryKeyCardProps = {
  title: string;
  warning: string;
  clipboardNote: string;
  keyLabel: string;
  recoveryKey: string;
  copyLabel: string;
  copiedLabel: string;
  copied: boolean;
  confirmLabel: string;
  onCopy: () => void;
  onConfirm: () => void;
};

export function RecoveryKeyCard(props: RecoveryKeyCardProps) {
  const { colors, radii, type } = useTheme();
  return (
    <View accessibilityViewIsModal={false} style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.lg }]}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.headline, { color: colors.text }]}>
        {props.title}
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, { color: colors.textMuted }]}>
        {props.warning}
      </Text>
      <Text
        selectable
        accessibilityLabel={`${props.keyLabel}: ${groupRecoveryKey(props.recoveryKey).split('').join(' ')}`}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[type.headline, styles.key, { color: colors.text }]}
      >
        {groupRecoveryKey(props.recoveryKey)}
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, { color: colors.textMuted }]}>
        {props.clipboardNote}
      </Text>
      <Button variant="secondary" label={props.copied ? props.copiedLabel : props.copyLabel} onPress={props.onCopy} />
      <Button label={props.confirmLabel} onPress={props.onConfirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  key: { fontVariant: ['tabular-nums'], letterSpacing: 1 },
});
