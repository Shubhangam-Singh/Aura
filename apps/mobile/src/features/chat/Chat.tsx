import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { errorMessage, MAX_MESSAGE } from '@aura/shared';
import { OfflineError } from '../../lib/api';
import { useApi, useUserId } from '../../lib/context';
import { chatTipSeen, dismissChatTip, loadOutbox, saveOutbox } from '../../lib/prefs';
import { useMatches, useMessages, useRefresh } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Button, color, Confirm, Empty, ErrorState, Field, Loading, radius, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { useAction } from '../common/useAction';
import { SafetyMenu } from '../safety/SafetyMenu';
import { addPending, chatLines, markFailed, markSent, restoreOutbox, settle, type Pending } from './outbox';

export function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const myId = useUserId()!;
  const refresh = useRefresh();
  useNoScreenshots();
  const matches = useMatches();
  const match = matches.data?.find((m) => m.match_id === id);
  const messages = useMessages(id);
  const [box, setBox] = useState<Pending[]>([]);
  const [draft, setDraft] = useState('');
  const [tip, setTip] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const { busy, error: unmatchError, run } = useAction();
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    void loadOutbox(myId, id).then((saved) => {
      setBox((now) => [...restoreOutbox(saved).filter((s) => !now.some((n) => n.client_id === s.client_id)), ...now]);
      setRestored(true);
    });
  }, [myId, id]);
  useEffect(() => {
    if (restored) void saveOutbox(myId, id, box);
  }, [restored, box, myId, id]);
  const loaded = messages.messages;
  useEffect(() => {
    if (loaded) setBox((b) => settle(b, loaded, myId));
  }, [loaded, myId]);

  const { refetch } = messages;
  useEffect(() => api.subscribe(`match:${id}`, () => void refetch()), [api, id, refetch]);
  useEffect(() => void chatTipSeen().then((seen) => setTip(!seen)), []);
  // Keyed on the newest message: the count stops changing once the list is full.
  const newest = messages.messages?.at(-1)?.id;
  useEffect(() => {
    void api.markRead(id).then(() => refresh('matches'), () => undefined);
  }, [api, id, newest, refresh]);

  async function deliver(clientId: string, body: string) {
    setBox((b) => addPending(b, clientId, body));
    try {
      const result = await api.sendMessage(id, clientId, body);
      if (!result.ok) return setBox((b) => markFailed(b, clientId, errorMessage(result.error)));
      setBox((b) => markSent(b, clientId));
      void messages.refetch();
    } catch (e) {
      setBox((b) => markFailed(b, clientId, errorMessage(e instanceof OfflineError ? 'offline' : undefined)));
    }
  }

  function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    void deliver(randomUUID(), body);
  }

  // Just matched: the list may still be catching up, which is not the same as ended.
  if (matches.isPending || messages.isPending || (!match && matches.isFetching)) {
    return (
      <Screen>
        <Loading label="Opening chat" />
      </Screen>
    );
  }
  if (!match) {
    return (
      <Screen>
        <Header title="Chat" />
        {matches.isError ? (
          <ErrorState what="this chat" error={matches.error} onRetry={() => void matches.refetch()} />
        ) : (
          <Empty title="No longer available" body="This chat has ended." action="Go back" onAction={goBack} />
        )}
      </Screen>
    );
  }

  const lines = chatLines(messages.messages ?? [], box, myId).reverse();
  return (
    <Screen
      scroll={false}
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Field label="Message" value={draft} onChangeText={setDraft} maxLength={MAX_MESSAGE} multiline
              hint={draft.length > MAX_MESSAGE - 50 ? `${MAX_MESSAGE - draft.length} characters left` : undefined}
              style={{ maxHeight: 120 }} />
          </View>
          <Button title="Send" disabled={!draft.trim()} onPress={send} />
        </View>
      }
    >
      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <Header title={match.first_name}
          right={
            <SafetyMenu userId={match.other_id} name={match.first_name} contextType="chat" contextId={id} onBlocked={goBack}
              items={[
                { label: 'View profile', onPress: () => router.push(`/profile/${id}`) },
                { label: 'Unmatch', onPress: () => setConfirmUnmatch(true) },
                { label: 'Safety tips', onPress: () => router.push('/safety') },
              ]} />
          } />
        <View style={styles.pinned} accessibilityLabel="The compliment that started this chat">
          <T variant="small">{match.compliment_from_me ? 'You said' : `${match.first_name} said`}</T>
          <T variant="strong">“{match.compliment_text}”</T>
        </View>
        {tip ? (
          <View style={styles.tip}>
            <T variant="small" tone="bone">If you meet, pick a public spot and tell a friend.</T>
            <Button title="Got it" kind="quiet" onPress={() => { setTip(false); void dismissChatTip(); }} />
          </View>
        ) : null}
        {messages.isError ? <T variant="small" tone="danger">Could not refresh messages.</T> : null}
      </View>
      <FlatList
        inverted={lines.length > 0}
        data={lines}
        keyExtractor={(l) => l.key}
        contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
        // The list is upside down, so its end is the top: the oldest message loaded.
        onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
        ListFooterComponent={messages.isFetchingNextPage ? <T variant="small" center>Loading older messages…</T> : undefined}
        ListEmptyComponent={
          messages.isError ? (
            <ErrorState what="your messages" error={messages.error} onRetry={() => void messages.refetch()} />
          ) : (
            <Empty title="Say hi" body="No messages yet." />
          )
        }
        renderItem={({ item }) => (
          <View style={{ alignItems: item.mine ? 'flex-end' : 'flex-start', gap: space.xs }}>
            <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
              {/* Plain text: links are never tappable. */}
              <T tone={item.mine ? 'ink' : 'bone'}>{item.body}</T>
            </View>
            {item.status === 'sending' ? <T variant="small">Sending…</T> : null}
            {item.status === 'sent' && item.mine && item.key === lines[0]?.key ? <T variant="small">Sent</T> : null}
            {item.status === 'failed' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Not sent. ${item.error}. Retry`}
                onPress={() => void deliver(item.key, item.body)} style={{ minHeight: 48, justifyContent: 'center' }}>
                <T variant="small" tone="danger">{`Not sent: ${item.error} Tap to retry.`}</T>
              </Pressable>
            ) : null}
          </View>
        )}
      />
      <Confirm visible={confirmUnmatch} title={`Unmatch ${match.first_name}?`}
        body="The chat disappears for both of you. You will not see each other again." action="Unmatch" busy={busy} error={unmatchError}
        onClose={() => setConfirmUnmatch(false)}
        onConfirm={() => void run(() => api.unmatch(id)).then((r) => { if (r?.ok) { void refresh('matches', 'room'); goBack(); } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pinned: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.md, borderLeftWidth: 4, borderLeftColor: color.marigold },
  tip: { backgroundColor: color.raised, borderRadius: radius.md, padding: space.md },
  bubble: { maxWidth: '85%', paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md },
  mine: { backgroundColor: color.marigold },
  theirs: { backgroundColor: color.raised },
});
