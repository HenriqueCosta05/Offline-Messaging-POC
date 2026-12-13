import { useTheme } from '@offline/ui';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

const MAX_WIDTH = 720;

/** Keeps one column readable on a wide browser or desktop window instead of stretching it. */
export function AppFrame({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.outer, { backgroundColor: colors.ground }]}>
      <View style={[styles.column, { borderColor: colors.textFaint }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
});
