import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { tagInfo } from '@aura/shared';
import type { InboxCompliment, Match } from '../../lib/api';
import { useApi } from '../../lib/context';
import { useInbox, useMatches, useMediaUrls, useRefresh } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Button, color, Empty, ErrorState, Loading, Portrait, radius, Screen, space, T } from '../../ui';
import { useAction } from '../common/useAction';
import { SafetyMenu } from '../safety/SafetyMenu';

export function Inbox() {
  useNoScreenshots();
  const compliments = useInbox();
  const matches = useMatches();
  const urls = useMediaUrls([...(compliments.data ?? []), ...(matches.data ?? [])].map((x) => x.photo_path));
  const url = (path: string | null) => (path ? urls[path] : undefined);

  return (
    <Screen edges={['top']}>
      <T variant="title">Inbox</T>

      <T variant="heading">Compliments</T>
      {compliments.isPending ? (
        <Loading label="Loading compliments" />
      ) : compliments.isError && !compliments.data ? (
        <ErrorState what="compliments" error={compliments.error} onRetry={() => void compliments.refetch()} />
      ) : !compliments.data?.length ? (
        <T tone="muted">No compliments waiting.</T>
      ) : (
        compliments.data.map((c) => <ComplimentCard key={c.id} item={c} url={url(c.photo_path)} />)
      )}

      <T variant="heading">Chats</T>
      {matches.isPending ? (
        <Loading label="Loading chats" />
      ) : matches.isError && !matches.data ? (
        <ErrorState what="chats" error={matches.error} onRetry={() => void matches.refetch()} />
      ) : !matches.data?.length ? (
        <Empty title="No chats yet" body="When a compliment is accepted, the chat appears here." />
      ) : (
        matches.data.map((m) => <ChatRow key={m.match_id} item={m} url={url(m.photo_path)} />)
      )}
    </Screen>
  );
}

function ComplimentCard({ item, url }: { item: InboxCompliment; url?: string }) {
  const api = useApi();
  const refresh = useRefresh();
  const [gone, setGone] = useState(false);
  const { busy, error, run } = useAction();
  if (gone) return null;

  async function answer(accept: boolean) {
    // A pass leaves the screen straight away, with no confirmation.
    if (!accept) setGone(true);
    const result = await run(() => api.respond(item.id, accept));
    if (!result?.ok) {
      setGone(false);
      return void refresh('inbox');
    }
    void refresh('inbox', 'matches', 'sent');
    if (accept && result.match_id) router.push(`/match/${result.match_id}`);
  }

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Portrait tags={item.vibe_tags} seed={item.sender_id} path={item.photo_path} url={url} name={item.first_name}
          style={{ width: 84, height: 112, borderRadius: radius.md }} />
        <View style={{ flex: 1, gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T variant="strong" style={{ flex: 1 }}>{`${item.first_name}, ${item.age}`}</T>
            <SafetyMenu userId={item.sender_id} name={item.first_name} contextType="compliment" contextId={item.id} />
          </View>
          <T variant="small">{item.vibe_tags.map((t) => tagInfo(t)?.label ?? t).join(' · ')}</T>
          <T>“{item.text}”</T>
        </View>
      </View>
      {error ? <T tone="danger">{error}</T> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Pass" accessibilityLabel={`Pass on ${item.first_name}`} kind="secondary" style={{ flex: 1 }} disabled={busy}
          onPress={() => void answer(false)} />
        <Button title="Say hi" accessibilityLabel={`Say hi to ${item.first_name}`} style={{ flex: 1 }} busy={busy}
          onPress={() => void answer(true)} />
      </View>
    </View>
  );
}

function ChatRow({ item, url }: { item: Match; url?: string }) {
  const preview = item.last_body ? `${item.last_from_me ? 'You: ' : ''}${item.last_body}` : `“${item.compliment_text}”`;
  return (
    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Chat with ${item.first_name}.${item.unread ? ' Unread.' : ''} ${preview}`}
        onPress={() => router.push(`/chat/${item.match_id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Portrait tags={item.vibe_tags} seed={item.other_id} path={item.photo_path} url={url} name={item.first_name}
          style={{ width: 56, height: 56, borderRadius: 28 }} />
        <View style={{ flex: 1 }}>
          <T variant="strong">{item.first_name}</T>
          <T variant="small" numberOfLines={1} tone={item.unread ? 'bone' : 'muted'}>{preview}</T>
          {item.unread ? <T variant="small" tone="marigold">● New</T> : null}
        </View>
      </Pressable>
      <SafetyMenu userId={item.other_id} name={item.first_name} contextType="chat" contextId={item.match_id} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.md, gap: space.md },
});
