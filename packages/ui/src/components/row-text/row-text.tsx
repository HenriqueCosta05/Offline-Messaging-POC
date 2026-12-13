import { StyleSheet, Text, View } from 'react-native';

import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';

type RowTextProps = { title: string; description?: string; status?: string };

export function RowText({ title, description, status }: RowTextProps) {
  const { colors, type } = useTheme();
  return (
    <View style={styles.text}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.headline, { color: colors.text }]}>
        {title}
      </Text>
      {description ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.subhead, { color: colors.textMuted }]}>
          {description}
        </Text>
      ) : null}
      {status ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[type.footnote, { color: colors.textFaint }]}>
          {status}
        </Text>
      ) : null}
    </View>
  );
}

export const rowLayout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
});

const styles = StyleSheet.create({
  text: { flex: 1, gap: 2 },
});
