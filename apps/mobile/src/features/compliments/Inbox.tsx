import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { InboxCompliment, Match } from '../../lib/api';
import { useApi } from '../../lib/context';
import { shortWhen } from '../../lib/format';
import { success } from '../../lib/haptics';
import { useInbox, useMatches, useMediaUrls, useRefresh } from '../../lib/queries';
import { open } from '../../lib/open';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { TOP_LIGHT, Button, color, Empty, ErrorState, Glow, ListSkeleton, Portrait, radius, Row, Screen, Section, space, T, useToast } from '../../ui';
import { NameAge, vibes } from '../common/PersonCard';
import { useAction } from '../common/useAction';
import { SafetyMenu } from '../safety/SafetyMenu';

export function Inbox() {
  useNoScreenshots();
  const compliments = useInbox();
  const matches = useMatches();
  const urls = useMediaUrls([...(compliments.data ?? []), ...(matches.data ?? [])].map((x) => x.photo_path));
  const url = (path: string | null) => (path ? urls[path] : undefined);
  const waiting = compliments.data ?? [];
  const chats = matches.data ?? [];

  // One half failing must not hide the half that loaded.
  const lostCompliments = compliments.isError && !compliments.data;
  const lostChats = matches.isError && !matches.data;
  if (lostCompliments && lostChats) {
    return (
      <Screen edges={['top']}>
        <T variant="title">Inbox</T>
        <ErrorState what="your inbox" error={compliments.error ?? matches.error} onRetry={() => void Promise.all([compliments.refetch(), matches.refetch()])} />
      </Screen>
    );
  }
  if (compliments.isPending || matches.isPending) {
    return (
      <Screen edges={['top']}>
        <T variant="title">Inbox</T>
        <ListSkeleton label="Loading your inbox" />
      </Screen>
    );
  }
  if (!waiting.length && !chats.length && !lostCompliments && !lostChats) {
    return (
      <Screen edges={['top']} glow={TOP_LIGHT}>
        <T variant="title">Inbox</T>
        <Empty icon="inbox" title="Quiet so far" body="Compliments you receive land here. Say hi to one, and it becomes a chat." />
      </Screen>
    );
  }

  return (
    <Screen edges={['top']}>
      <T variant="title">Inbox</T>
      {lostCompliments ? <Retry what="compliments" onPress={() => void compliments.refetch()} /> : null}
      {waiting.length ? (
        <View style={{ gap: space.md }}>
          <T variant="heading">Compliments</T>
          {waiting.map((c) => <ComplimentCard key={c.id} item={c} url={url(c.photo_path)} />)}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <T variant="heading">Chats</T>
        {lostChats ? <Retry what="chats" onPress={() => void matches.refetch()} /> : chats.length ? chats.map((m) => <ChatRow key={m.match_id} item={m} url={url(m.photo_path)} />) : (
          <T tone="muted">When you say hi, or someone says hi to you, the chat appears here.</T>
        )}
      </View>
    </Screen>
  );
}

function Retry({ what, onPress }: { what: string; onPress: () => void }) {
  return (
    <Section>
      <Row icon="refresh" label={`Could not load your ${what}`} value="Try again" right={null} onPress={onPress} />
    </Section>
  );
}

function ComplimentCard({ item, url }: { item: InboxCompliment; url?: string }) {
  const api = useApi();
  const refresh = useRefresh();
  const toast = useToast();
  const [gone, setGone] = useState(false);
  const { busy, error, run } = useAction();
  if (gone) return null;

  async function answer(accept: boolean) {
    // A pass leaves the screen straight away, with no confirmation.
    if (!accept) setGone(true);
    const result = await run(() => api.respond(item.id, accept));
    if (!result) return setGone(false); // no answer from the server: keep it, with the reason
    void refresh('inbox', 'matches', 'sent');
    if (!result.ok) {
      if (accept) toast(`${item.first_name} is no longer available`);
      return setGone(true);
    }
    if (accept && result.match_id) {
      success();
      open(`/match/${result.match_id}`);
    }
  }

  return (
    <View style={styles.card}>
      {/* The light of whoever sent it. */}
      <Glow tags={item.vibe_tags} seed={item.sender_id} height={170} onto={color.surface} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Portrait tags={item.vibe_tags} seed={item.sender_id} path={item.photo_path} url={url} name={item.first_name}
          style={{ width: 84, height: 104, borderRadius: radius.md }} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, paddingTop: space.xs }}>
              <NameAge name={item.first_name} age={item.age} />
              <T variant="small" tone="bone" numberOfLines={2}>{vibes(item.vibe_tags)}</T>
            </View>
            <SafetyMenu userId={item.sender_id} name={item.first_name} contextType="compliment" contextId={item.id} />
          </View>
        </View>
      </View>
      <T variant="heading" style={{ fontSize: 24, lineHeight: 30 }}>“{item.text}”</T>
      {error ? <T variant="small" tone="danger" accessibilityRole="alert">{error}</T> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Pass" accessibilityLabel={`Pass on ${item.first_name}`} kind="secondary" style={{ flex: 1, paddingHorizontal: space.md }} disabled={busy}
          onPress={() => void answer(false)} />
        <Button title="Say hi" accessibilityLabel={`Say hi to ${item.first_name}`} style={{ flex: 1, paddingHorizontal: space.md }} busy={busy} onPress={() => void answer(true)} />
      </View>
    </View>
  );
}

function ChatRow({ item, url }: { item: Match; url?: string }) {
  const last = item.last_body ? `${item.last_from_me ? 'You: ' : ''}${item.last_body}` : `“${item.compliment_text}”`;
  const when = shortWhen(item.last_at);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Chat with ${item.first_name}.${item.unread ? ' New message.' : ''} ${last}. ${when}`}
      onPress={() => open(`/chat/${item.match_id}`)} style={({ pressed }) => [styles.chat, pressed && { backgroundColor: color.raised }]}>
      <Portrait tags={item.vibe_tags} seed={item.other_id} path={item.photo_path} url={url} name={item.first_name} style={{ width: 56, height: 56, borderRadius: 28 }} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <T variant="strong" style={{ flex: 1 }} numberOfLines={1}>{item.first_name}</T>
          <T variant="small">{when}</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T variant={item.unread ? 'strong' : 'small'} style={{ flex: 1, fontSize: 14, lineHeight: 20 }} numberOfLines={1}>{last}</T>
          {item.unread ? <View style={styles.new}><T variant="small" tone="ink" style={{ fontSize: 12, lineHeight: 16 }}>New</T></View> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, gap: space.lg, overflow: 'hidden' },
  chat: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginHorizontal: -space.md, borderRadius: radius.md, minHeight: 76 },
  new: { backgroundColor: color.marigold, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 1 },
});
