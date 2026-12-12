import { KeyboardAvoidingView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme } from '../../tokens/theme';
import { KEYBOARD_BEHAVIOR } from '../keyboard/keyboard-behavior';
import { StepRail } from '../step-rail/step-rail';
import type { StepFrameProps } from './types';

function FrameBody({ step, total, kicker, railLabel, title, subtitle, children }: StepFrameProps) {
  const { colors, type } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.ground }]}>
      <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={[styles.fill, styles.end]}>
        <StepRail step={step} total={total} label={railLabel} />
        <View style={styles.bottom}>
          <Text style={[type.caption, styles.kicker, { color: colors.textMuted }]}>{kicker}</Text>
          <Text accessibilityRole="header" style={[type.largeTitle, { color: colors.text }]}>
            {title}
          </Text>
          <Text style={[type.body, styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** One step owns the whole screen: content anchored low, lifted with the keyboard. Dark unless told otherwise. */
export function StepFrame({ scheme = 'dark', ...props }: StepFrameProps) {
  return (
    <ThemeProvider scheme={scheme}>
      <FrameBody {...props} />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  end: { justifyContent: 'flex-end' },
  bottom: { paddingHorizontal: 20, paddingRight: 44, paddingBottom: 24, gap: 10 },
  kicker: { fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' },
  subtitle: { marginBottom: 14 },
});
