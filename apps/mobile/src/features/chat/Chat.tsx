import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useIsFocused } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { errorMessage, MAX_MESSAGE } from '@aura/shared';
import { OfflineError } from '../../lib/api';
import { useApi, useUserId } from '../../lib/context';
import { open } from '../../lib/open';
import { chatTipSeen, dismissChatTip, loadOutbox, saveOutbox } from '../../lib/prefs';
import { useMatches, useMediaUrls, useMessages, useRefresh } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { ChatSkeleton, HeaderSkeleton, color, Confirm, Empty, ErrorState, gutter, Icon, IconButton, Portrait, Screen, SendBar, space, T, useToast } from '../../ui';
import { goBack, Header } from '../common/Header';
import { TextLink } from '../common/TextLink';
import { useAction } from '../common/useAction';
import { SafetyMenu } from '../safety/SafetyMenu';
import { addPending, chatLines, drop, markFailed, markSent, restoreOutbox, settle, type Pending } from './outbox';
import { chatRows } from './rows';

export function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const myId = useUserId()!;
  const refresh = useRefresh();
  useNoScreenshots();
  const matches = useMatches();
  const match = matches.data?.find((m) => m.match_id === id);
  const urls = useMediaUrls([match?.photo_path]);
  const messages = useMessages(id, useIsFocused());
  const [box, setBox] = useState<Pending[]>([]);
  const [draft, setDraft] = useState('');
  const [tip, setTip] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const { busy, error: unmatchError, run } = useAction();
  const toast = useToast();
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

  useEffect(() => void chatTipSeen().then((seen) => setTip(!seen)), []);
  // Keyed on the newest message: the count stops changing once a page is full.
  const newest = loaded?.at(-1)?.id;
  useEffect(() => {
    void api.markRead(id).then(() => refresh('matches'), () => undefined);
  }, [api, id, newest, refresh]);

  const rows = useMemo(() => chatRows(chatLines(loaded ?? [], box, myId)).reverse(), [loaded, box, myId]);

  async function deliver(clientId: string, body: string) {
    setBox((b) => addPending(b, clientId, body));
    try {
      const result = await api.sendMessage(id, clientId, body);
      if (!result.ok) return setBox((b) => markFailed(b, clientId, errorMessage(result.error), result.error === 'not_allowed' || result.error === 'too_long'));
      setBox((b) => markSent(b, clientId));
      void messages.refetch();
    } catch (e) {
      setBox((b) => markFailed(b, clientId, e instanceof OfflineError ? 'You are offline.' : 'Something went wrong.'));
    }
  }

  function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    void deliver(randomUUID(), body);
  }

  // Looked once more and it is still not there: it has ended, and later refreshes must not make the screen flicker.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (match) setSettled(false);
    else if (matches.isFetched && !matches.isFetching) setSettled(true);
  }, [match, matches.isFetched, matches.isFetching]);
  // Nothing unsent stays on the phone for a chat that is over.
  useEffect(() => {
    if (settled && matches.isSuccess && restored) setBox((b) => (b.length ? [] : b));
  }, [settled, matches.isSuccess, restored]);

  // Just matched: the list may still be catching up, which is not the same as ended.
  if (!match && (matches.isPending || (matches.isFetching && !settled))) {
    return (
      <Screen scroll={false}>
        <View style={styles.top}><Header title="" before={<HeaderSkeleton />} /></View>
        <ChatSkeleton />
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
          <Empty icon="inbox" title="This chat has ended" body="It is no longer available. You can still report someone from the safety centre for 30 days." action="Go back" onAction={goBack} />
        )}
      </Screen>
    );
  }

  return (
    <Screen scroll={false} bare footer={<SendBar value={draft} onChange={setDraft} onSend={send} max={MAX_MESSAGE} />}>
      <View style={styles.top}>
        <Header
          title={match.first_name}
          before={
            <Pressable accessibilityRole="button" accessibilityLabel={`View ${match.first_name}’s profile`} onPress={() => open(`/profile/${id}`)} style={styles.face}>
              <Portrait tags={match.vibe_tags} seed={match.other_id} path={match.photo_path} url={match.photo_path ? urls[match.photo_path] : undefined}
                name={match.first_name} style={{ width: 36, height: 36, borderRadius: 18 }} />
            </Pressable>
          }
          right={
            <SafetyMenu userId={match.other_id} name={match.first_name} contextType="chat" contextId={id} onBlocked={goBack}
              items={[
                { icon: 'me', label: 'View profile', onPress: () => open(`/profile/${id}`) },
                { icon: 'shield', label: 'Safety tips', onPress: () => open('/safety') },
                { icon: 'unmatch', label: 'Unmatch', onPress: () => setConfirmUnmatch(true) },
              ]} />
          }
        />
        <View style={styles.pinned} accessible accessibilityLabel={`The compliment that started this chat. ${match.compliment_from_me ? 'You' : match.first_name} said ${match.compliment_text}`}>
          <Icon name="aura" size={16} tint={color.marigold} />
          <T variant="small" style={{ flex: 1 }} numberOfLines={2}>
            {match.compliment_from_me ? 'You' : match.first_name} said <T variant="small" tone="bone">“{match.compliment_text}”</T>
          </T>
        </View>
      </View>
      {tip ? (
        <View style={styles.tip}>
          <Icon name="shield" size={18} tint={color.seaglass} />
          <T variant="small" tone="bone" style={{ flex: 1 }}>Meeting up? Pick a public spot and tell a friend.</T>
          <IconButton icon="close" label="Dismiss this tip" onPress={() => { setTip(false); void dismissChatTip(); }} style={{ marginRight: -space.md }} />
        </View>
      ) : null}
      {messages.isPending ? (
        <ChatSkeleton />
      ) : !rows.length ? (
        <View style={{ flex: 1, paddingHorizontal: gutter }}>
          {messages.isError ? (
            <ErrorState what="your messages" error={messages.error} onRetry={() => void messages.refetch()} />
          ) : (
            <Empty icon="inbox" title={`Say hi to ${match.first_name}`} body="You both wanted to talk. Someone has to go first." />
          )}
        </View>
      ) : (
        <FlatList
          inverted
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: space.md }}
          keyboardShouldPersistTaps="handled"
          // The list is upside down, so its end is the top: the oldest message loaded.
          onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
          ListFooterComponent={messages.isFetchingNextPage ? <T variant="small" center>Loading older messages…</T> : undefined}
          ListHeaderComponent={messages.isError ? <T variant="small" tone="danger" center style={{ paddingTop: space.sm }}>Could not refresh. New messages may be missing.</T> : undefined}
          renderItem={({ item }) => {
            if ('day' in item) return <T variant="small" center accessibilityRole="header" style={{ paddingVertical: space.md }}>{item.day}</T>;
            const { line, first, last, time } = item;
            return (
              <View style={{ alignItems: line.mine ? 'flex-end' : 'flex-start', marginTop: first ? space.md : 3 }}>
                <View accessible accessibilityLabel={`${line.mine ? 'You' : match.first_name}: ${line.body}${time ? `. ${time}` : ''}`}
                  style={[styles.bubble, line.mine ? styles.mine : styles.theirs, !last && (line.mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }),
                    !first && (line.mine ? { borderTopRightRadius: 6 } : { borderTopLeftRadius: 6 }), line.status !== 'sent' && styles.waiting]}>
                  {/* Plain text: links are never tappable. */}
                  <T asWritten tone={line.mine && line.status === 'sent' ? 'ink' : 'bone'}>{line.body}</T>
                </View>
                {line.status === 'failed' && line.final ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <View style={[styles.retry, { minHeight: 0, marginTop: space.xs }]}>
                    <Icon name="alert" size={16} tint={color.danger} />
                    <T variant="small" tone="danger" style={{ flexShrink: 1 }}>{`Not sent. ${line.error}`}</T>
                    </View>
                    <TextLink title="Change it" onPress={() => {
                      const both = draft.trim() ? `${line.body}\n${draft}` : line.body;
                      if (both.length > MAX_MESSAGE) return toast('Send or clear what you are writing first');
                      setDraft(both);
                      setBox((b) => drop(b, line.key));
                    }} />
                  </View>
                ) : line.status === 'failed' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Not sent. ${line.error} Try again`} onPress={() => void deliver(line.key, line.body)} style={styles.retry}>
                    <Icon name="alert" size={16} tint={color.danger} />
                    <T variant="small" tone="danger" style={{ flexShrink: 1 }}>{`Not sent. ${line.error} Tap to try again.`}</T>
                  </Pressable>
                ) : line.status === 'sending' ? (
                  <T variant="small" style={styles.time}>Sending…</T>
                ) : time ? (
                  <T variant="small" style={styles.time}>{time}</T>
                ) : null}
              </View>
            );
          }}
        />
      )}
      <Confirm visible={confirmUnmatch} title={`Unmatch ${match.first_name}?`}
        body="The chat disappears for both of you, and you will not see each other again." action="Unmatch" busy={busy} error={unmatchError}
        onClose={() => setConfirmUnmatch(false)}
        onConfirm={() => void run(() => api.unmatch(id)).then((r) => { if (r?.ok) { void refresh('matches', 'room'); goBack(); } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: gutter, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: color.line },
  face: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -space.sm },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.surface, paddingHorizontal: gutter },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  mine: { backgroundColor: color.marigold },
  // Not filled until it has arrived. A faded colour would make the words hard to read.
  waiting: { backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.marigold },
  theirs: { backgroundColor: color.raised, borderRadius: 18 },
  time: { marginTop: 3, marginHorizontal: space.xs, fontSize: 13, lineHeight: 18 },
  retry: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '92%' },
});
