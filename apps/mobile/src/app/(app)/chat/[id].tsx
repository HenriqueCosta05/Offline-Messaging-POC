import { useLocale, useTranslation } from '@offline/i18n';
import { useConnectionStatus, useConversations, useMarkRead, useMessages, usePorts, useSendMessage } from '@offline/state';
import { Composer, ConnectionBanner, EmptyState, MessageBubble, useTheme } from '@offline/ui';
import { Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bannerFor } from '@/lib/connection-banner';
import { singleParam } from '@/lib/route-params';
import { newestIncomingId, toBubbleProps, toThreadItems } from '@/lib/thread';
import { useMarkReadWhenFocused } from '@/lib/use-mark-read-when-focused';

function MissingConversation() {
  const { t } = useTranslation('errors');
  return <EmptyState title={t('title')} message={t('conversation_not_found')} />;
}

function Thread({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation('chat');
  const { locale } = useLocale();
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
      <FlatList
        inverted
        data={toThreadItems(list, selfId)}
        keyExtractor={(item) => item.message.clientId}
        onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
        ListEmptyComponent={<EmptyState title={t('empty.messages')} message="" />}
        renderItem={({ item }) => <MessageBubble {...toBubbleProps(item, locale, t)} onRetry={() => retry(item.message.clientId)} />}
      />
      <Composer label={t('composer.placeholder')} placeholder={t('composer.placeholder')} sendLabel={t('composer.send')} onSend={(body) => send({ conversationId, body })} />
    </SafeAreaView>
  );
}

export default function ChatScreen() {
  const id = singleParam(useLocalSearchParams<{ id: string }>().id);
  return id ? <Thread conversationId={id} /> : <MissingConversation />;
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
