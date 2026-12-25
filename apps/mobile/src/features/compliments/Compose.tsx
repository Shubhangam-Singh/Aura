import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useApi } from '../../lib/context';
import { clock } from '../../lib/format';
import { useRefresh, useRoom, useSession } from '../../lib/queries';
import { Aura, Button, Chip, Choice, Empty, ErrorState, Loading, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { useAction } from '../common/useAction';

export function Compose() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const refresh = useRefresh();
  const session = useSession();
  const room = useRoom(session.data?.event_id);
  const member = room.data?.find((m) => m.user_id === id);
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.templates(), staleTime: 3600_000 });
  const allowance = useQuery({ queryKey: ['allowance'], queryFn: () => api.allowance(), staleTime: 0 });
  const [category, setCategory] = useState<string | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [sentDone, setSentDone] = useState(false);
  const { busy, error, run } = useAction();

  async function send() {
    const result = await run(() => api.sendCompliment(id, choice!));
    await refresh('allowance');
    if (!result?.ok) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    void refresh('sent', 'inbox', 'matches', 'room');
    if (result.matched && result.match_id) return router.replace(`/match/${result.match_id}`);
    setSentDone(true);
  }

  useEffect(() => {
    if (!sentDone) return;
    const t = setTimeout(goBack, 1200);
    return () => clearTimeout(t);
  }, [sentDone]);

  if (sentDone) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }} accessibilityLiveRegion="polite">
          <Aura tags={member?.vibe_tags ?? []} seed={id} style={{ width: 200, height: 200, borderRadius: 100 }} />
          <T variant="title">Sent</T>
        </View>
      </Screen>
    );
  }

  const list = templates.data ?? [];
  const categories = [...new Set(list.map((t) => t.category))];
  const current = category ?? categories[0];
  const left = allowance.data?.hour_left;
  const name = member?.first_name ?? 'them';

  return (
    <Screen
      footer={
        <>
          {error ? <T tone="danger" accessibilityRole="alert" center>{error}</T> : null}
          {left === 0 ? (
            <T center>
              {allowance.data?.event_left === 0
                ? 'You have sent all your compliments for this event.'
                : `Your next one unlocks at ${allowance.data?.next_at ? clock(allowance.data.next_at) : 'soon'}.`}
            </T>
          ) : left !== undefined ? (
            <T variant="small" center>{`${left} left this hour`}</T>
          ) : null}
          {session.data?.visibility === 'quiet' ? <T variant="small" center>{`You are Quiet. Sending this lets ${name} see you in the room.`}</T> : null}
          {choice ? <T variant="small" center>{`${name} will see your name, photo and this compliment. You cannot undo it.`}</T> : null}
          <Button title="Send" busy={busy} disabled={!choice || left === 0} onPress={() => void send()} />
        </>
      }
    >
      <Header title={`Compliment ${name}`} />
      {templates.isPending ? (
        <Loading label="Loading compliments" />
      ) : templates.isError ? (
        <ErrorState what="compliments" error={templates.error} onRetry={() => void templates.refetch()} />
      ) : !list.length ? (
        <Empty title="Nothing to send" body="No compliments are available right now." />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {categories.map((c) => <Chip key={c} label={c} selected={c === current} onPress={() => { setCategory(c); setChoice(null); }} />)}
          </View>
          <View style={{ gap: space.sm }}>
            {list.filter((t) => t.category === current).map((t) => (
              <Choice key={t.id} label={t.text} selected={choice === t.id} onPress={() => setChoice(t.id)} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
