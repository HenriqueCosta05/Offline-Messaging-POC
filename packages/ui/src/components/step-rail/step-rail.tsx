import { StyleSheet, View } from 'react-native';

import { railColor, railTone } from '../../logic/palette';
import { useTheme } from '../../tokens/theme';

type StepRailProps = { step: number; total?: number; label: string };

export function StepRail({ step, total = 3, label }: StepRailProps) {
  const { colors } = useTheme();
  const dashes = Array.from({ length: total }, (_, index) => index + 1);
  return (
    <View accessible accessibilityLabel={label} style={styles.rail}>
      {dashes.map((dash) => (
        <View key={dash} style={[styles.dash, { backgroundColor: railColor(railTone(dash, step), colors) }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 16, top: '38%', gap: 10 },
  dash: { width: 6, height: 28, borderRadius: 3 },
});
