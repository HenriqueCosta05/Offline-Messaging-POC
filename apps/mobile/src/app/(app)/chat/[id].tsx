import { useLocale, useTranslation } from '@offline/i18n';
import { useConnectionStatus, useConversations, useMarkRead, useMessages, usePorts, useSecurityStatus, useSendMessage } from '@offline/state';
import { Composer, ConnectionBanner, EmptyState, EncryptionBadge, MessageBubble, UndecryptableBubble, useTheme } from '@offline/ui';
import { router, Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bannerFor } from '@/lib/connection-banner';
import { singleParam } from '@/lib/route-params';
import { encryptionKindFor, isUndecryptable } from '@/lib/security-view';
import { newestIncomingId, toBubbleProps, toThreadItems, toUndecryptableProps, type ThreadItem } from '@/lib/thread';
import { useMarkReadWhenFocused } from '@/lib/use-mark-read-when-focused';

function MissingConversation() {
  const { t } = useTranslation('errors');
  return <EmptyState title={t('title')} message={t('conversation_not_found')} />;
}

function ThreadBadge() {
  const { t } = useTranslation('security');
  const kind = encryptionKindFor(useSecurityStatus().data);
  if (!kind) return null;
  return (
    <View style={styles.badge}>
      <EncryptionBadge kind={kind} label={t(kind === 'encrypted' ? 'badge.encrypted' : 'badge.unverified')} />
    </View>
  );
}

type RowProps = { item: ThreadItem; onRetry: () => void };

function ThreadRow({ item, onRetry }: RowProps) {
  const { t } = useTranslation('chat');
  const security = useTranslation('security').t;
  const { locale } = useLocale();
  const canOpenSecurity = Boolean(usePorts().security);
  if (isUndecryptable(item.message)) {
    return <UndecryptableBubble {...toUndecryptableProps(item, locale, security, canOpenSecurity)} onAction={() => router.push('/security')} />;
  }
  return <MessageBubble {...toBubbleProps(item, locale, t)} onRetry={onRetry} />;
}

function Thread({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation('chat');
  const { colors } = useTheme();
  const { selfId } = usePorts().messaging;
  const conversations = useConversations();
  const messages = useMessages(conversationId);
  const { send, retry } = useSendMessage();
  const markRead = useMarkRead();
  const banner = bannerFor(useConnectionStatus());
  const list = messages.data ?? [];
  useMarkReadWhenFocused({ conversationId, upTo: newestIncomingId(list, selfId), focused: useIsFocused(), markRead });
  const title = conversations.data?.find((item) => item.id === conversationId)?.title ?? '';
  if (conversations.isSuccess && !title) return <MissingConversation />;
  return (
    <SafeAreaView edges={['bottom']} style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Stack.Screen options={{ title }} />
      {banner ? <ConnectionBanner kind={banner.kind} label={t(banner.key)} /> : null}
      <ThreadBadge />
      <FlatList
        inverted
        data={toThreadItems(list, selfId)}
        keyExtractor={(item) => item.message.clientId}
        onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
        ListEmptyComponent={<EmptyState title={t('empty.messages')} message="" />}
        renderItem={({ item }) => <ThreadRow item={item} onRetry={() => retry(item.message.clientId)} />}
      />
      <Composer label={t('composer.placeholder')} placeholder={t('composer.placeholder')} sendLabel={t('composer.send')} onSend={(body) => send({ conversationId, body })} />
    </SafeAreaView>
  );
}

export default function ChatScreen() {
  const id = singleParam(useLocalSearchParams<{ id: string }>().id);
  return id ? <Thread conversationId={id} /> : <MissingConversation />;
}

const styles = StyleSheet.create({ screen: { flex: 1 }, badge: { paddingHorizontal: 16, paddingVertical: 8 } });
