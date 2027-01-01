import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../../lib/context';
import { clock } from '../../lib/format';
import { success, tick } from '../../lib/haptics';
import { useMe, useMediaUrls, useRefresh, useRoom, useSession } from '../../lib/queries';
import { Aura, Chip, Choice, color, Empty, ErrorState, Glow, gutter, Loading, MainAction, Portrait, radius, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { vibes } from '../common/PersonCard';
import { useAction } from '../common/useAction';

export function Compose() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const refresh = useRefresh();
  const me = useMe();
  const session = useSession();
  const room = useRoom(session.data?.event_id);
  const member = room.data?.find((m) => m.user_id === id);
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.templates(), staleTime: 3600_000 });
  const allowance = useQuery({ queryKey: ['allowance'], queryFn: () => api.allowance(), staleTime: 0 });
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);
  const [category, setCategory] = useState<string | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const unsure = useRef(false);
  const [closed, setClosed] = useState(false);
  const [sentDone, setSentDone] = useState(false);
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (!sentDone) return;
    const t = setTimeout(goBack, 1200);
    return () => clearTimeout(t);
  }, [sentDone]);

  const send = () =>
    void run(async () => {
      const answer = await api.sendCompliment(id, choice!).catch((e: unknown) => {
        unsure.current = true;
        throw e;
      });
      // The first try did arrive, only its answer was lost.
      const result = !answer.ok && answer.error === 'already_sent' && unsure.current ? { ok: true as const, matched: false, match_id: null } : answer;
      void refresh('allowance');
      if (!result.ok) {
        // The same words whatever the reason: left, Quiet, blocked or removed must not be told apart.
        if (result.error === 'unavailable') setClosed(true);
        return result;
      }
      success();
      void refresh('sent', 'inbox', 'matches', 'room');
      if (result.matched && result.match_id) router.replace(`/match/${result.match_id}`);
      else setSentDone(true);
      return result;
    });

  const name = member?.first_name ?? 'them';
  if (sentDone) {
    return (
      <Screen glow={{ tags: me.data?.vibe_tags ?? [], seed: me.data?.id ?? 'me', height: 520 }}>
        <View style={styles.done} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Aura tags={me.data?.vibe_tags ?? []} seed={me.data?.id ?? 'me'} style={{ width: 200, height: 200, borderRadius: 100 }} />
          <T variant="title" center>Sent</T>
          <T tone="muted" center>{`If ${name} says hi, you will find a chat in your inbox.`}</T>
        </View>
      </Screen>
    );
  }
  if (session.isSuccess && (!session.data || room.isSuccess) && !member) {
    return (
      <Screen>
        <Header title="Compliment" />
        <Empty icon="room" title="No longer here" body="This person is not in the room any more." action="Go back" onAction={goBack} />
      </Screen>
    );
  }

  const list = templates.data ?? [];
  const categories = [...new Set(list.map((t) => t.category))];
  const current = category ?? categories[0];
  const text = list.find((t) => t.id === choice)?.text;
  const left = allowance.data?.hour_left;
  const loadError = templates.error ?? (!room.data && (room.error ?? session.error));
  const missing = left === 0
    ? allowance.data?.event_left === 0
      ? 'You have sent all your compliments for this event.'
      : `You have sent all you can this hour. Next one ${allowance.data?.next_at ? `at ${clock(allowance.data.next_at)}` : 'soon'}.`
    : !choice ? `Pick a line.${left === undefined ? '' : ` You have ${left} left this hour.`}` : null;

  return (
    <Screen
      footer={loadError ? null : closed ? (
        <MainAction title="Back to the room" error={`You cannot send ${name} a compliment right now.`} onPress={() => router.dismissTo('/home')} />
      ) : (
        <MainAction title="Send" busy={busy} error={error} missing={missing} onPress={send}>
          {choice && left !== 0 && !error ? (
            <T variant="small" center>
              {session.data?.visibility === 'quiet' ? `You are Quiet. After this, ${name} can see you.` : 'You cannot take it back once it is sent.'}
            </T>
          ) : null}
        </MainAction>
      )}
    >
      <Header title={member ? `Compliment ${name}` : 'Compliment'} />
      {templates.isPending ? (
        <Loading label="Loading compliments" />
      ) : loadError ? (
        <ErrorState what="compliments" error={loadError} onRetry={() => void Promise.all([templates.refetch(), session.refetch(), room.refetch()])} />
      ) : !list.length ? (
        <Empty icon="info" title="Nothing to send" body="There are no compliments to choose from right now. Try again later." />
      ) : (
        <>
          <View style={{ gap: space.sm }}>
            <T variant="small">{`${name} will see your name, photo and this compliment.`}</T>
            <View style={styles.preview} accessible accessibilityLabel={`Preview. ${me.data?.first_name}, ${me.data?.age}. ${text ?? 'No line picked yet.'}`}>
              <Glow tags={me.data?.vibe_tags ?? []} seed={me.data?.id ?? 'me'} height={150} onto={color.surface} />
              <Portrait tags={me.data?.vibe_tags ?? []} seed={me.data?.id ?? 'me'} path={main?.path} url={main ? urls[main.path] : undefined} name="you"
                style={{ width: 64, height: 80, borderRadius: radius.sm + 4 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="small" tone="bone" numberOfLines={1}>{`${me.data?.first_name ?? ''}, ${me.data?.age ?? ''}`}</T>
                <T variant="small" tone="bone" numberOfLines={1}>{vibes(me.data?.vibe_tags ?? [])}</T>
                <T variant="heading" style={{ marginTop: space.xs }}>{text ? `“${text}”` : 'Your line goes here'}</T>
              </View>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, flexGrow: 0 }}
            contentContainerStyle={{ gap: space.sm, paddingHorizontal: gutter }}>
            {categories.map((c) => <Chip key={c} label={c} selected={c === current} onPress={() => { setCategory(c); setChoice(null); }} />)}
          </ScrollView>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {list.filter((t) => t.category === current).map((t) => (
              <Choice key={t.id} label={t.text} disabled={left === 0 || closed} selected={choice === t.id} onPress={() => { tick(); setChoice(t.id); }} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  preview: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, padding: space.md, minHeight: 108, overflow: 'hidden' },
});
