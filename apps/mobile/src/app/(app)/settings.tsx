import { SUPPORTED_LOCALES, useTranslation } from '@offline/i18n';
import { useConnectionStatus } from '@offline/state';
import { Button, useTheme } from '@offline/ui';
import { router, Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useDemoControls } from '@/lib/demo-controls';
import { useLanguage } from '@/lib/locale-provider';
import { useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

const CONNECTIONS = ['online', 'offline', 'mesh_only', 'reconnecting'] as const;

function Section({ title }: { title: string }) {
  const { colors, type } = useTheme();
  return (
    <Text accessibilityRole="header" style={[type.headline, styles.section, { color: colors.textMuted }]}>
      {title}
    </Text>
  );
}

function SecuritySection() {
  const { t } = useTranslation('settings');
  return (
    <>
      <Section title={t('security.title')} />
      <Button variant="secondary" label={t('security.open')} onPress={() => router.push('/security')} />
    </>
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

function AccountSection() {
  const { t } = useTranslation('settings');
  const flow = useOnboardingFlow();
  const { userId } = useOnboarding();
  const { colors, type } = useTheme();
  return (
    <>
      <Section title={t('account.title')} />
      <Text style={[type.body, { color: colors.text }]}>{t('account.signed_in_as', { name: userId ?? '' })}</Text>
      <Button variant="destructive" label={t('account.sign_out')} onPress={() => void flow.signOut()} />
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
      <SecuritySection />
      <AccountSection />
      <DemoSection />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  section: { marginTop: 12 },
});
