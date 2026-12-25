import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { FEW_PEOPLE, tagInfo, VIBE_TAGS } from '@aura/shared';
import type { Member, PhotoMode, RoomSession, Visibility } from '../../lib/api';
import { useApi } from '../../lib/context';
import { clock, timeLeft } from '../../lib/format';
import { enablePush } from '../../lib/push';
import { useMediaUrls, useRefresh, useRoom, useSent } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Button, Chip, Choice, color, Empty, ErrorState, Loading, OfflineBanner, Portrait, radius, Sheet, space, T } from '../../ui';
import { useAction } from '../common/useAction';
import { splitRoom } from './merge';

export function RoomView({ session }: { session: RoomSession }) {
  const api = useApi();
  const refresh = useRefresh();
  const client = useQueryClient();
  useNoScreenshots();
  const room = useRoom(session.event_id);
  const sent = useSent();
  const [shown, setShown] = useState<Set<string> | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [watchNote, setWatchNote] = useState<string | null>(null);
  const [, tick] = useState(0);
  const { busy, error, run } = useAction();

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  // When the session runs out, find out from the server and leave the room screen.
  useEffect(() => {
    const t = setTimeout(() => void refresh('session'), Math.max(0, Date.parse(session.expires_at) - (Date.now() + (session.clock_offset ?? 0))) + 1000);
    return () => clearTimeout(t);
  }, [session.expires_at, session.clock_offset, refresh]);

  const now = Date.now() + (session.clock_offset ?? 0);
  const expired = Date.parse(session.expires_at) <= now;
  const latest = expired ? [] : (room.data ?? []);
  if (room.data?.length && !shown) setShown(new Set(room.data.map((m) => m.user_id)));
  const { visible, waiting } = splitRoom(latest, shown);
  const people = tag ? visible.filter((m) => m.vibe_tags.includes(tag)) : visible;
  const urls = useMediaUrls(latest.map((m) => m.thumb_path));
  const sentTo = new Set((sent.data ?? []).filter((s) => s.this_event).map((s) => s.receiver_id));
  const present = VIBE_TAGS.filter((t) => visible.some((m) => m.vibe_tags.includes(t.id)));

  // Each change starts from the newest choice (not from what this screen was drawn with),
  // so choosing "Aura only" straight after "Quiet" cannot put someone back to Open.
  function change(patch: { visibility?: Visibility; photo_mode?: PhotoMode }) {
    const before = client.getQueryData<RoomSession>(['session']) ?? session;
    const next = { ...before, ...patch };
    client.setQueryData(['session'], next);
    void run(() => api.updateSession(next.visibility, next.photo_mode)).then((result) => {
      // The screen must never say Quiet while the server still has them Open. A refusal means nothing
      // changed. No answer means unknown, so show the more visible of the two until the server says.
      if (result && !result.ok) client.setQueryData(['session'], before);
      if (!result) {
        client.setQueryData(['session'], {
          ...next,
          visibility: before.visibility === 'open' || next.visibility === 'open' ? 'open' : 'quiet',
          photo_mode: before.photo_mode === 'photo' || next.photo_mode === 'photo' ? 'photo' : 'aura',
        });
      }
      return refresh('session');
    });
  }
  const leave = () => void run(() => api.leaveEvent()).then(() => refresh('session', 'room'));

  async function watch() {
    const state = await enablePush(api);
    if (state === 'denied') return setWatchNote('Notifications are blocked. Allow them in your phone’s settings.');
    if (state !== 'on') return setWatchNote('Notifications are not available here. New people appear on this screen.');
    if ((await run(() => api.watchRoom()))?.ok) setWatchNote('We will let you know when more people join.');
  }

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <T variant="heading" numberOfLines={2}>{session.name}</T>
          <T variant="small">{`Until ${clock(session.expires_at)} · ${timeLeft(session.expires_at, now)}`}</T>
        </View>
        <Button title="Leave" kind="danger" busy={busy} onPress={leave} />
      </View>
      <Button title={session.visibility === 'open' ? 'You are Open · Change' : 'You are Quiet · Change'} kind="secondary"
        onPress={() => setSettings(true)} />
      {session.visibility === 'quiet' ? (
        <T variant="small">You can browse. Someone sees you only if you compliment them.</T>
      ) : null}
      {error ? <T tone="danger">{error}</T> : null}
      {present.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          <Chip label="Everyone" selected={!tag} onPress={() => setTag(null)} />
          {present.map((t) => (
            <Chip key={t.id} label={t.label} dot={t.color} selected={tag === t.id} onPress={() => setTag(tag === t.id ? null : t.id)} />
          ))}
        </ScrollView>
      ) : null}
      {room.data && visible.length < FEW_PEOPLE ? (
        <View style={styles.note}>
          <T variant="strong">The room is just filling up</T>
          {watchNote ? (
            <T variant="small" accessibilityLiveRegion="polite">{watchNote}</T>
          ) : (
            <Button title="Tell me when more join" kind="secondary" onPress={() => void watch()} />
          )}
        </View>
      ) : null}
      {room.isError && room.data ? <T variant="small">Could not refresh. Showing the last list.</T> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <OfflineBanner />
      <FlatList
        data={people}
        keyExtractor={(m) => m.user_id}
        numColumns={2}
        columnWrapperStyle={{ gap: space.md }}
        contentContainerStyle={{ padding: space.lg, gap: space.md, flexGrow: 1 }}
        ListHeaderComponent={header}
        windowSize={5}
        initialNumToRender={6}
        ListEmptyComponent={
          room.isPending ? (
            <Loading label="Finding people" />
          ) : room.isError ? (
            <ErrorState what="the room" error={room.error} onRetry={() => void room.refetch()} />
          ) : tag ? (
            <Empty title="No one with that vibe yet" body="Try another, or show everyone." action="Show everyone" onAction={() => setTag(null)} />
          ) : (
            <Empty title="Nobody to show yet" body="People appear here as they join." action="Refresh" onAction={() => void room.refetch()} />
          )
        }
        renderItem={({ item }) => (
          <Card member={item} url={item.thumb_path ? urls[item.thumb_path] : undefined} sent={sentTo.has(item.user_id)} />
        )}
      />
      {waiting > 0 ? (
        <View style={styles.pill} pointerEvents="box-none">
          <Button title={`New people (${waiting})`} onPress={() => setShown(new Set(latest.map((m) => m.user_id)))} />
        </View>
      ) : null}
      <Sheet visible={settings} title="How you appear" onClose={() => setSettings(false)}>
        <Choice label="Open" detail="You appear in the room." selected={session.visibility === 'open'} disabled={busy} onPress={() => change({ visibility: 'open' })} />
        <Choice label="Quiet" detail="Someone sees you only if you compliment them." selected={session.visibility === 'quiet'}
          disabled={busy} onPress={() => change({ visibility: 'quiet' })} />
        <Choice label="Show my photo" selected={session.photo_mode === 'photo'} disabled={busy} onPress={() => change({ photo_mode: 'photo' })} />
        <Choice label="Aura only" detail="Your photo appears after a match, or to someone you compliment."
          selected={session.photo_mode === 'aura'} disabled={busy} onPress={() => change({ photo_mode: 'aura' })} />
        {error ? <T tone="danger">{error}</T> : null}
      </Sheet>
    </SafeAreaView>
  );
}

function Card({ member, url, sent }: { member: Member; url?: string; sent: boolean }) {
  const tags = member.vibe_tags.map((t) => tagInfo(t)?.label ?? t).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${member.first_name}, ${member.age}. ${tags}.${sent ? ' Compliment sent.' : ''}`}
      onPress={() => router.push(`/person/${member.user_id}`)}
      style={styles.card}
    >
      <Portrait tags={member.vibe_tags} seed={member.user_id} path={member.thumb_path} url={url} name={member.first_name}
        style={{ width: '100%', aspectRatio: 3 / 4 }} />
      <View style={{ padding: space.md }}>
        <T variant="strong" numberOfLines={1}>{`${member.first_name}, ${member.age}`}</T>
        <T variant="small" numberOfLines={2}>{tags}</T>
        {sent ? <T variant="small" tone="seaglass">✓ Sent</T> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { flex: 1, maxWidth: '48.5%', backgroundColor: color.surface, borderRadius: radius.md, overflow: 'hidden' },
  note: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  pill: { position: 'absolute', left: 0, right: 0, bottom: space.lg, alignItems: 'center' },
});
