import { useTranslation } from '@offline/i18n';
import { useEnableBackup, usePorts, useRestoreFromRecoveryKey, useSecurityStatus } from '@offline/state';
import { Button, RecoveryKeyCard, TextField, useTheme } from '@offline/ui';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { recoveryKeyFrom, securityErrorKey } from '@/lib/security-view';
import { useServicesInfo } from '@/lib/services-info';
import { useSecretCopy } from '@/lib/use-secret-copy';

function Body({ text, tone = 'text' }: { text: string; tone?: 'text' | 'textMuted' | 'error' }) {
  const { colors, type } = useTheme();
  return <Text style={[type.body, { color: colors[tone] }]}>{text}</Text>;
}

function Heading({ text }: { text: string }) {
  const { colors, type } = useTheme();
  return (
    <Text accessibilityRole="header" style={[type.headline, styles.heading, { color: colors.textMuted }]}>
      {text}
    </Text>
  );
}

function StatusSection() {
  const { t } = useTranslation('security');
  const { data, isPending } = useSecurityStatus();
  if (isPending) return <Body text={t('status.loading')} tone="textMuted" />;
  if (!data) return <Body text={t('status.unavailable')} tone="textMuted" />;
  return (
    <>
      <Body text={t(data.encryptionReady ? 'status.encryption.ready' : 'status.encryption.not_ready')} />
      <Body text={t(data.deviceVerified ? 'status.device.verified' : 'status.device.unverified')} />
      <Body text={t(data.backupEnabled ? 'status.backup.on' : 'status.backup.off')} />
    </>
  );
}

function NewKeyCard({ keyText, onConfirm }: { keyText: string; onConfirm: () => void }) {
  const { t } = useTranslation('security');
  const { copied, copy } = useSecretCopy();
  return (
    <RecoveryKeyCard
      title={t('recovery.title')}
      warning={t('recovery.warning')}
      clipboardNote={t('recovery.clipboard')}
      keyLabel={t('recovery.key_label')}
      recoveryKey={keyText}
      copyLabel={t('recovery.copy')}
      copiedLabel={t('recovery.copied')}
      copied={copied}
      confirmLabel={t('recovery.confirm')}
      onCopy={() => copy(keyText)}
      onConfirm={onConfirm}
    />
  );
}

function BackupSection() {
  const { t } = useTranslation('security');
  const errors = useTranslation('errors').t;
  const { data } = useSecurityStatus();
  const backup = useEnableBackup();
  if (backup.recoveryKey) return <NewKeyCard keyText={backup.recoveryKey.reveal()} onConfirm={backup.confirmSaved} />;
  if (data?.backupEnabled) return null;
  return (
    <>
      <Heading text={t('backup.title')} />
      <Body text={t('backup.body')} tone="textMuted" />
      {backup.error ? <Body text={errors(securityErrorKey(backup.error))} tone="error" /> : null}
      <Button label={t(backup.isPending ? 'backup.enabling' : 'backup.enable')} busy={backup.isPending} onPress={backup.enable} />
    </>
  );
}

function RestoreSection() {
  const { t } = useTranslation('security');
  const errors = useTranslation('errors').t;
  const restore = useRestoreFromRecoveryKey();
  const [text, setText] = useState('');
  const [empty, setEmpty] = useState(false);
  const submit = () => {
    const key = recoveryKeyFrom(text);
    setEmpty(!key);
    if (!key) return;
    restore.restore(key, { onSuccess: () => setText('') });
  };
  const failure = empty ? t('restore.empty') : restore.error && errors(securityErrorKey(restore.error));
  return (
    <>
      <Heading text={t('restore.title')} />
      <Body text={t('restore.body')} tone="textMuted" />
      <TextField kind="username" secure label={t('restore.label')} placeholder={t('restore.placeholder')} error={failure || undefined} onChangeText={setText} onSubmit={submit} />
      <Button variant="secondary" label={t(restore.isPending ? 'restore.working' : 'restore.action')} busy={restore.isPending} onPress={submit} />
      {restore.isSuccess ? <Body text={t('restore.success')} /> : null}
    </>
  );
}

function LimitsSection() {
  const { t } = useTranslation('security');
  const { keysPersist } = useServicesInfo();
  return (
    <>
      <Heading text={t('limits.title')} />
      <Body text={t('limits.body')} tone="textMuted" />
      {keysPersist ? null : <Body text={t('web.memory_note')} tone="textMuted" />}
    </>
  );
}

export default function SecurityScreen() {
  const { t } = useTranslation('security');
  const { colors } = useTheme();
  const available = Boolean(usePorts().security);
  return (
    <ScrollView style={{ backgroundColor: colors.ground }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('title') }} />
      <Heading text={t('status.title')} />
      <StatusSection />
      {available ? <BackupSection /> : null}
      {available ? <RestoreSection /> : null}
      <LimitsSection />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  heading: { marginTop: 12 },
});
