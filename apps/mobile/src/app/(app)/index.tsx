import { useLocale, useTranslation } from '@offline/i18n';
import { useConnectionStatus, useConversations, usePorts, useSearchText, useSecurityPromptDismissed, useSecurityStatus } from '@offline/state';
import { Button, ConnectionBanner, ConversationRow, EmptyState, ScreenHeader, SearchField, SecurityBanner, useTheme } from '@offline/ui';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bannerFor } from '@/lib/connection-banner';
import { filterConversations, toRowProps } from '@/lib/conversation-list';
import { errorKeyOf } from '@/lib/error-key';
import { shouldPromptBackup } from '@/lib/security-view';
import { useServicesInfo } from '@/lib/services-info';

/** First-run prompt after sign-in, and the notice when encrypted chat could not start. */
function SecurityPrompts() {
  const { t } = useTranslation('security');
  const { security } = usePorts();
  const { notice } = useServicesInfo();
  const [dismissed, dismiss] = useSecurityPromptDismissed();
  const { data } = useSecurityStatus();
  const prompt = shouldPromptBackup({ status: data, dismissed, available: Boolean(security) });
  return (
    <>
      {notice ? <ConnectionBanner kind="offline" label={t('notice.unavailable')} /> : null}
      {prompt ? <SecurityBanner message={t('banner.message')} actionLabel={t('banner.action')} dismissLabel={t('banner.dismiss')} onAction={() => router.push('/security')} onDismiss={dismiss} /> : null}
    </>
  );
}

export default function ConversationsScreen() {
  const { t } = useTranslation('chat');
  const settings = useTranslation('settings').t;
  const common = useTranslation('common').t;
  const errors = useTranslation('errors').t;
  const { locale } = useLocale();
  const { colors } = useTheme();
  const { selfId } = usePorts().messaging;
  const [query, setQuery] = useSearchText();
  const { data, error, isPending, refetch } = useConversations();
  const banner = bannerFor(useConnectionStatus());
  const rows = filterConversations(data ?? [], query);
  const context = { selfId, now: new Date(), locale, t };
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.ground }]}>
      <ScreenHeader title={t('list.title')} trailing={<Button compact variant="secondary" label={settings('title')} onPress={() => router.push('/settings')} />} />
      {banner ? <ConnectionBanner kind={banner.kind} label={t(banner.key)} /> : null}
      <SecurityPrompts />
      <View style={styles.search}>
        <SearchField label={t('search.placeholder')} placeholder={t('search.placeholder')} onChangeText={setQuery} />
      </View>
      {isPending ? <ActivityIndicator style={styles.busy} /> : null}
      {error && !data ? <EmptyState title={errors('title')} message={errors(errorKeyOf(error))} actionLabel={common('retry')} onAction={() => void refetch()} /> : null}
      {data ? (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={rows.length ? undefined : styles.fill}
          ListEmptyComponent={<EmptyState title={query ? t('empty.search') : t('empty.list.title')} message={query ? '' : t('empty.list.body')} />}
          renderItem={({ item }) => <ConversationRow {...toRowProps(item, context)} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })} />}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  search: { paddingHorizontal: 16, paddingBottom: 8 },
  busy: { marginTop: 32 },
  fill: { flexGrow: 1 },
});
