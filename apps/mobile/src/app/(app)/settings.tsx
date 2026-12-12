import { SUPPORTED_LOCALES, useTranslation } from '@offline/i18n';
import { useConnectionStatus } from '@offline/state';
import { Button, useTheme } from '@offline/ui';
import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useDemoControls } from '@/lib/demo-controls';
import { useLanguage } from '@/lib/locale-provider';

const CONNECTIONS = ['online', 'offline', 'mesh_only', 'reconnecting'] as const;

function Section({ title }: { title: string }) {
  const { colors, type } = useTheme();
  return (
    <Text accessibilityRole="header" style={[type.headline, styles.section, { color: colors.textMuted }]}>
      {title}
    </Text>
  );
}

function DemoSection() {
  const { t } = useTranslation('settings');
  const demo = useDemoControls();
  const status = useConnectionStatus();
  if (!demo) return null;
  return (
    <>
      <Section title={t('demo.title')} />
      {CONNECTIONS.map((next) => (
        <Button key={next} label={t(`demo.status.${next}`)} variant={next === status ? 'primary' : 'secondary'} onPress={() => demo.setConnection(next)} />
      ))}
      <Button variant="destructive" label={t('demo.fail_next')} onPress={demo.failNextSend} />
    </>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation('settings');
  const { colors } = useTheme();
  const { locale, choose } = useLanguage();
  return (
    <ScrollView style={{ backgroundColor: colors.ground }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('title') }} />
      <Section title={t('language.title')} />
      {SUPPORTED_LOCALES.map((option) => (
        <Button key={option} label={t(`language.name.${option}`)} variant={option === locale ? 'primary' : 'secondary'} onPress={() => void choose(option)} />
      ))}
      <DemoSection />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  section: { marginTop: 12 },
});
