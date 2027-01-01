import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { FEW_PEOPLE, VIBE_TAGS } from '@aura/shared';
import type { Member, PhotoMode, RoomSession, Visibility } from '../../lib/api';
import { useApi } from '../../lib/context';
import { clock, timeLeft } from '../../lib/format';
import { open } from '../../lib/open';
import { tick } from '../../lib/haptics';
import { enablePush } from '../../lib/push';
import { useMe, useMediaUrls, useRefresh, useRoom, useSent } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Button, Chip, Choice, color, Empty, ErrorState, GridSkeleton, gutter, Halo, Icon, OfflineBanner, Portrait, radius, Row, Section, Sheet, space, T, touch, useTextScale, useToast } from '../../ui';
import { PersonCard } from '../common/PersonCard';
import { useAction } from '../common/useAction';
import { splitRoom } from './merge';

/** Redrawn only when something about this person changes, not on every refresh of the room. */
const Cell = memo(function Cell({ item, url, sent }: { item: Member; url?: string; sent: boolean }) {
  return (
    <View style={styles.cell}>
      <PersonCard name={item.first_name} age={item.age} tags={item.vibe_tags} seed={item.user_id} path={item.thumb_path} url={url} sent={sent}
        onPress={() => open(`/person/${item.user_id}`)} />
    </View>
  );
});

/** Alone in the room: you, as the next person will see you, with rings going out. Quiet people send nothing out, so no rings. */
function Waiting({ quiet, aura, moving }: { quiet: boolean; aura: boolean; moving: boolean }) {
  const me = useMe();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path], moving);
  if (!me.data) return null;
  return (
    <View style={styles.waiting}>
      <Halo tags={me.data.vibe_tags} seed={me.data.id} size={148} ring={12} waves={moving && !quiet}>
        <Portrait tags={me.data.vibe_tags} seed={me.data.id} path={aura ? null : main?.path} url={main && !aura ? urls[main.path] : undefined} name="you" style={styles.face} />
      </Halo>
    </View>
  );
}

export function RoomView({ session, onLeave }: { session: RoomSession; onLeave: () => void }) {
  const api = useApi();
  const refresh = useRefresh();
  const client = useQueryClient();
  useNoScreenshots();
  // With large text the two buttons move under the name, so the time left is never cut.
  const textScale = useTextScale();
  const inFront = useIsFocused();
  const room = useRoom(session.event_id, inFront);
  const sent = useSent();
  const [shown, setShown] = useState<Set<string> | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [watchNote, setWatchNote] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const { busy, error, run } = useAction();
  const toast = useToast();

  useEffect(() => {
    const t = setInterval(() => redraw((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  // When the session runs out, find out from the server and leave the room screen.
  useEffect(() => {
    const t = setTimeout(() => {
      redraw((n) => n + 1);
      void refresh('session');
    }, Math.max(0, Date.parse(session.expires_at) - (Date.now() + (session.clock_offset ?? 0))) + 1000);
    return () => clearTimeout(t);
  }, [session.expires_at, session.clock_offset, refresh]);

  const now = Date.now() + (session.clock_offset ?? 0);
  const expired = Date.parse(session.expires_at) <= now;
  const latest = expired ? [] : (room.data ?? []);
  if (room.data?.length && !shown) setShown(new Set(room.data.map((m) => m.user_id)));
  const { visible, waiting } = splitRoom(latest, shown);
  const people = tag ? visible.filter((m) => m.vibe_tags.includes(tag)) : visible;
  const urls = useMediaUrls(latest.map((m) => m.thumb_path), inFront);
  const sentTo = useMemo(() => new Set((sent.data ?? []).filter((s) => s.this_event).map((s) => s.receiver_id)), [sent.data]);
  const card = useCallback(({ item }: { item: Member }) => (
    <Cell item={item} url={item.thumb_path ? urls[item.thumb_path] : undefined} sent={sentTo.has(item.user_id)} />
  ), [urls, sentTo]);
  const present = VIBE_TAGS.filter((t) => visible.some((m) => m.vibe_tags.includes(t.id)));
  const quiet = session.visibility === 'quiet';

  // Each change starts from the newest choice (not from what this screen was drawn with),
  // so choosing "Aura only" straight after "Quiet" cannot put someone back to Open.
  function change(patch: { visibility?: Visibility; photo_mode?: PhotoMode }) {
    tick();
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
  const leave = () => {
    onLeave(); // on purpose, also when the answer gets lost
    void run(() => api.leaveEvent()).then((r) => {
      if (!r?.ok) return;
      client.setQueryData(['session'], null);
      toast('You left. Nobody can see you');
      return refresh('session', 'room');
    });
  };

  async function watch() {
    const state = await enablePush(api);
    if (state === 'denied') return setWatchNote('Notifications are blocked. Allow them in your phone’s settings.');
    if (state !== 'on') return setWatchNote('New people appear here by themselves.');
    if ((await run(() => api.watchRoom()))?.ok) setWatchNote('We will let you know when more people join.');
  }

  const bar = (
    <View style={[styles.bar, textScale > 1.3 && { flexWrap: 'wrap' }]}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: textScale > 1.3 ? 130 * textScale : 0 }}>
        <T variant="strong" accessibilityRole="header" numberOfLines={textScale > 1.3 ? 2 : 1}>{session.name}</T>
        <T variant="small" numberOfLines={1} accessibilityLabel={expired ? 'Ended' : `${timeLeft(session.expires_at, now)}, until ${clock(session.expires_at)}`}>
          {expired ? 'Ended' : timeLeft(session.expires_at, now)}
        </T>
      </View>
      {/* Once the time is up nobody sees you, so there is nothing left to choose or leave. */}
      {expired ? null : <>
      <Pressable accessibilityRole="button" accessibilityLabel={`You are ${quiet ? 'Quiet' : 'Open'}. Change how you appear.`}
        onPress={() => setSettings(true)} style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}>
        <Icon name={quiet ? 'quiet' : 'open'} size={18} tint={quiet ? color.muted : color.seaglass} />
        <T variant="small" tone="bone">{quiet ? 'Quiet' : 'Open'}</T>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={leave}
        style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}>
        <Icon name="leave" size={18} tint={color.danger} />
        <T variant="small" tone="danger">Leave</T>
      </Pressable>
      </>}
    </View>
  );

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      {error ? <T variant="small" tone="danger" accessibilityRole="alert">{error}</T> : null}
      {room.isError && room.data ? <T variant="small">Could not refresh. This is the last list we had.</T> : null}
      {quiet && !expired ? <T variant="small">You are Quiet. Someone sees you only if you compliment them.</T> : null}
      {present.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }}
          contentContainerStyle={{ gap: space.sm, paddingHorizontal: gutter }}>
          <Chip label="Everyone" selected={!tag} onPress={() => setTag(null)} />
          {present.map((t) => (
            <Chip key={t.id} label={t.label} dot={t.color} selected={tag === t.id} onPress={() => setTag(tag === t.id ? null : t.id)} />
          ))}
        </ScrollView>
      ) : null}
      {room.data && visible.length > 0 && visible.length < FEW_PEOPLE ? (
        <Section title="The room is just filling up">
          {watchNote ? (
            <View style={styles.note}><T variant="small" accessibilityLiveRegion="polite">{watchNote}</T></View>
          ) : (
            <Row icon="bell" label="Tell me when more join" right={null} onPress={() => void watch()} />
          )}
        </Section>
      ) : null}
    </View>
  );

  const nobody = expired ? (
    <Empty icon="clock" title="Your time in this room is up" body="You are no longer visible. Scan the code again to go back in." action="Scan again" onAction={() => open('/scan')} />
  ) : room.isPending ? (
    <GridSkeleton />
  ) : room.isError ? (
    <ErrorState what="the room" error={room.error} onRetry={() => void room.refetch()} />
  ) : tag ? (
    <Empty icon="search" title="Nobody with that vibe yet" body="Try another one, or see everyone." action="Show everyone" onAction={() => setTag(null)} />
  ) : (
    <Empty picture={<Waiting quiet={quiet} aura={session.photo_mode === 'aura'} moving={inFront} />} title="You are early" body={watchNote ?? 'People appear here as they join.'}
      action={watchNote ? undefined : 'Tell me when more join'} onAction={() => void watch()} />
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <OfflineBanner />
      {bar}
      <FlatList
        data={people}
        keyExtractor={(m) => m.user_id}
        numColumns={2}
        columnWrapperStyle={{ gap: space.md }}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: waiting ? 96 : space.xl, gap: space.md, flexGrow: 1 }}
        ListHeaderComponent={header}
        windowSize={5}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        ListEmptyComponent={nobody}
        renderItem={card}
      />
      {waiting > 0 ? (
        <View style={styles.floating} pointerEvents="box-none">
          <Button title="New people" icon="refresh" accessibilityLabel="Show new people" onPress={() => setShown(new Set(latest.map((m) => m.user_id)))} />
        </View>
      ) : null}
      <Sheet visible={settings && !expired} title="How you appear" onClose={() => setSettings(false)}>
        <T variant="strong">Who can see you</T>
        <Choice icon="open" label="Open" detail="You appear in the room." selected={!quiet} disabled={busy} onPress={() => change({ visibility: 'open' })} />
        <Choice icon="quiet" label="Quiet" detail="Only people you compliment see you." selected={quiet} disabled={busy}
          onPress={() => change({ visibility: 'quiet' })} />
        <T variant="strong">What they see</T>
        <Choice icon="photo" label="Show my photo" detail="Photo, first name, age and vibes." selected={session.photo_mode === 'photo'} disabled={busy} onPress={() => change({ photo_mode: 'photo' })} />
        <Choice icon="aura" label="Aura only" detail="Your aura instead. Your photo shows after a match, or to someone you compliment."
          selected={session.photo_mode === 'aura'} disabled={busy} onPress={() => change({ photo_mode: 'aura' })} />
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, width: '100%', maxWidth: 560, alignSelf: 'center' },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: gutter, paddingRight: space.md, paddingVertical: space.sm,
    borderBottomWidth: 1, borderBottomColor: color.line,
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touch, paddingHorizontal: space.sm, borderRadius: radius.pill },
  cell: { flex: 1, maxWidth: '48.5%' },
  note: { padding: space.lg },
  waiting: { marginVertical: space.xxxl },
  face: { width: '100%', height: '100%' },
  floating: { position: 'absolute', left: 0, right: 0, bottom: space.lg, alignItems: 'center' },
});
