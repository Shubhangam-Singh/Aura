import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage, parseJoinCode } from '@aura/shared';
import type { PhotoMode, Visibility } from '../../lib/api';
import { useApi, useUserId } from '../../lib/context';
import { clock } from '../../lib/format';
import { success, tick } from '../../lib/haptics';
import { loadJoinDefaults, rememberJoin } from '../../lib/prefs';
import { setJoining, useMe, useMediaUrls, useRefresh } from '../../lib/queries';
import { TOP_LIGHT, Choice, Empty, ErrorState, Loading, MainAction, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { PersonCard } from '../common/PersonCard';
import { useAction } from '../common/useAction';

export function Join() {
  const api = useApi();
  const userId = useUserId();
  const me = useMe();
  const refresh = useRefresh();
  const client = useQueryClient();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = parseJoinCode(params.code ?? '');
  // Nothing is preselected the first time ever.
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [photo, setPhoto] = useState<PhotoMode | null>(null);
  // The preview scrolls into view after the last choice, but not when both were already filled in.
  const [remembered, setRemembered] = useState(false);
  const { busy, error, run } = useAction();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);

  const preview = useQuery({
    queryKey: ['preview', code],
    queryFn: () => api.previewEvent(code ?? ''),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    void loadJoinDefaults(userId!).then((d) => {
      if (!d || d.ask) return;
      setRemembered(true);
      setVisibility((v) => v ?? d.visibility ?? null);
      setPhoto((p) => p ?? d.photo ?? null);
    });
  }, [userId]);

  const again = () => router.replace('/scan');
  const event = preview.data?.ok ? preview.data : null;

  // Stays busy until the room is on screen, so a second tap cannot spend the code twice.
  const join = () =>
    void run(async () => {
      let result;
      setJoining(client, { failedAt: null });
      try {
        result = await api.joinEvent(event!.ticket, visibility!, photo!);
      } catch (e) {
        // It may have worked, or may still be on its way, although no answer came.
        const now = await api.mySession().catch(() => undefined);
        if (now?.event_id !== event!.event_id) {
          setJoining(client, { failedAt: Date.now() });
          throw e;
        }
        result = { ok: true as const };
      }
      setJoining(client, null);
      if (!result.ok) {
        void refresh('session');
        return result;
      }
      success();
      await rememberJoin(userId!, { visibility: visibility!, photo: photo! });
      await refresh('session', 'room', 'sent', 'inbox');
      router.dismissTo('/home');
      return result;
    });

  if (preview.isPending) {
    return (
      <Screen>
        <Header title="Join the room" />
        <Loading label="Checking the code" />
      </Screen>
    );
  }
  if (!event) {
    return (
      <Screen>
        <Header title="Join the room" />
        {preview.data && !preview.data.ok ? (
          <Refused error={preview.data.error} onScan={again} onRetry={() => void preview.refetch()} />
        ) : (
          <ErrorState what="the event" error={preview.error} onRetry={() => void preview.refetch()} />
        )}
      </Screen>
    );
  }

  const until = clock(event.visible_until);
  const missing = !visibility && !photo ? 'Choose who can see you, and what they see.' : !visibility ? 'Choose who can see you.' : !photo ? 'Choose what they see.' : null;
  return (
    <Screen glow={TOP_LIGHT} toEnd={!!visibility && !!photo && !remembered} footer={<MainAction title="Join" busy={busy} error={error} missing={missing} onPress={join} />}>
      <Header title="Join the room" />
      <View>
        <T variant="title">{event.name}</T>
        <T tone="muted">{event.venue_label}</T>
      </View>
      <T accessibilityLiveRegion="polite">
        {visibility === 'quiet' ? `Only people you compliment can see you, until ${until}.` : `You’ll be visible to people in this room until ${until}.`}
      </T>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        <T variant="heading">Who can see you</T>
        <Choice icon="open" label="Open" detail="Everyone in the room who fits." selected={visibility === 'open'} onPress={() => { tick(); setVisibility('open'); }} />
        <Choice icon="quiet" label="Quiet" detail="You can look around. Only people you compliment see you." selected={visibility === 'quiet'}
          onPress={() => { tick(); setVisibility('quiet'); }} />
      </View>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        <T variant="heading">What they see</T>
        <Choice icon="photo" label="Show my photo" detail="Your main photo, first name, age and vibes." selected={photo === 'photo'} onPress={() => { tick(); setPhoto('photo'); }} />
        <Choice icon="aura" label="Aura only" detail="Your aura in place of the photo. The photo shows after a match, or to someone you compliment."
          selected={photo === 'aura'} onPress={() => { tick(); setPhoto('aura'); }} />
      </View>
      {photo && me.data ? (
        <View style={{ gap: space.sm }}>
          <T variant="small">{visibility === 'quiet' ? 'Your card, for people you compliment' : 'Your card in the room'}</T>
          <View style={{ width: '50%', maxWidth: 190 }}>
            {/* A Quiet person shows only to someone they complimented, and that person sees the photo. */}
            <PersonCard name={me.data.first_name ?? ''} age={me.data.age ?? 0} tags={me.data.vibe_tags} seed={me.data.id}
              path={photo === 'photo' || visibility === 'quiet' ? main?.path : null} url={main ? urls[main.path] : undefined} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const TITLES: Record<string, string> = {
  room_full: 'The room is full', event_over: 'This event has ended', wrong_email_domain: 'This event needs another email',
  not_approved: 'Not yet', finish_signup: 'Not yet', account_paused: 'Your account is paused', too_many_attempts: 'Too many tries', rate_limited: 'Too many tries',
};
/** Only a bad code is blamed on the code, so nobody at the door keeps scanning for nothing. */
function Refused({ error, onScan, onRetry }: { error?: string; onScan: () => void; onRetry: () => void }) {
  if (!error || !TITLES[error]) {
    return <Empty icon="scan" title="That code did not work" body="Scan the host’s screen again, or check what you typed." action="Scan again" onAction={onScan} />;
  }
  const again = error === 'room_full';
  return <Empty icon={again ? 'room' : 'info'} title={TITLES[error]} body={again ? 'People leave all the time. Try again in a little while.' : errorMessage(error)} action={again ? 'Try again' : 'Go back'} onAction={again ? onRetry : goBack} />;
}
