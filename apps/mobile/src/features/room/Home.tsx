import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Platform, StyleSheet, View } from 'react-native';
import { IDENTITY, type IconName } from '@aura/shared';
import type { Me } from '../../lib/api';
import { sentence } from '../../lib/format';
import { open } from '../../lib/open';
import { setJoining, useJoining, useMe, useMediaUrls, useSession } from '../../lib/queries';
import { Aura, Button, color, ErrorState, HomeSkeleton, Icon, MainAction, Portrait, radius, Screen, space, T, useTextScale } from '../../ui';
import { RoomView } from './RoomView';

type Card = {
  icon: IconName;
  tint: string;
  title: string;
  body: string;
  /** What the main button does, or what it is waiting for. */
  action: string;
  to?: string;
  missing?: string;
};

/** What this person should know and do next. One answer for each situation. */
export function nextThing(me: Me): Card {
  const main = me.photos.find((p) => p.position === 1);
  if (me.state === 'paused') {
    return { icon: 'alert', tint: color.danger, title: 'Your account is paused', body: `Write to ${IDENTITY.supportEmail} and we will look at it.`, action: 'Scan to join', missing: 'Rooms are closed to you for now.' };
  }
  if (main?.status === 'rejected') {
    return { icon: 'photo', tint: color.danger, title: 'Your main photo needs replacing', body: 'A reviewer could not accept it. Choose one that clearly shows your face, without filters or other people.', action: 'Choose a new photo', to: '/edit' };
  }
  if (me.verification_status === 'rejected') {
    return { icon: 'camera', tint: color.danger, title: 'Let’s try that selfie again', body: `${me.verification_note ? sentence(me.verification_note) : 'The last one could not be matched with your photos.'} Use good light and face the camera.`, action: 'Take a new selfie', to: '/selfie' };
  }
  if (me.verification_status === 'none') {
    return { icon: 'camera', tint: color.marigold, title: 'One selfie to go', body: 'You changed your main photo, so we need a new selfie before you can join a room.', action: 'Take a selfie', to: '/selfie' };
  }
  if (me.verification_status === 'pending' || main?.status !== 'approved') {
    return { icon: 'wait', tint: color.marigold, title: 'We are checking your photos', body: 'A person looks at every one. You do not need to wait here: come back later, and this changes by itself.', action: 'Scan to join', missing: 'You can join a room once you are approved.' };
  }
  return { icon: 'approved', tint: color.seaglass, title: 'You are ready', body: 'At the event, scan the code on the host’s screen. Until then, nobody can see you.', action: 'Scan to join', to: '/scan' };
}

/** A browser has no scanner here (see Scan), so it offers the typed code only. */
const canScan = Platform.OS !== 'web';

/** A request that got lost on the way can still arrive this much later. */
const SURE_AFTER_MS = 30_000;

export function Home() {
  // With large text the card matters more than the portrait.
  const large = useTextScale() > 1.3;
  const session = useSession();
  const me = useMe();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);

  // When a room ends by itself, say so. Leaving on purpose needs no explanation.
  const before = useRef<string | null>(null);
  const leftAt = useRef(0);
  const [ended, setEnded] = useState<string | null>(null);
  const inRoom = session.data?.name ?? null;
  const { isSuccess: known, dataUpdatedAt: heardAt } = session;
  useEffect(() => {
    if (inRoom) {
      before.current = inRoom;
      // The server still has them in the room, so that Leave never arrived.
      if (heardAt > leftAt.current + 1000) leftAt.current = 0;
      setEnded(null);
    } else if (known && before.current) {
      if (!leftAt.current) setEnded(before.current);
      before.current = null;
    }
  }, [inRoom, known, heardAt]);

  const joining = useJoining();
  const client = useQueryClient();
  const { refetch } = session;
  useEffect(() => {
    if (!joining) return;
    if (inRoom) return void setJoining(client, null);
    const t = setInterval(() => {
      void refetch();
      if (joining.failedAt && Date.now() - joining.failedAt > SURE_AFTER_MS) setJoining(client, null);
    }, 3000);
    return () => clearInterval(t);
  }, [joining, inRoom, refetch, client]);

  if (session.data) return <RoomView session={session.data} onLeave={() => { leftAt.current = Date.now(); }} />;
  if (session.isError || (me.isError && !me.data)) {
    return (
      <Screen edges={['top']}>
        <ErrorState what="your room" error={session.error ?? me.error} onRetry={() => void Promise.all([session.refetch(), me.refetch()])} />
      </Screen>
    );
  }
  if (session.isPending || !me.data) {
    return (
      <Screen edges={['top']}>
        <HomeSkeleton />
      </Screen>
    );
  }

  const next = nextThing(me.data);
  const card: Card = joining
    ? { icon: 'wait', tint: color.marigold, title: 'Checking if you are in the room', body: 'No answer came while you were joining. If it worked, people there can already see you.', action: 'Scan to join', missing: 'One moment.' }
    : ended && next.to === '/scan'
    ? { ...next, icon: 'clock', tint: color.marigold, title: `Your time in ${ended} is up`, body: 'You are no longer visible to anyone there. Your chats are in your inbox. To go back in, scan the code again.' }
    : next;
  return (
    <Screen
      edges={['top']}
      footer={
        <MainAction title={card.to === '/scan' && !canScan ? 'Type the event code' : card.action} missing={card.missing} onPress={() => open(card.to as '/scan')}>
          {card.to === '/scan' && canScan ? (
            <Button title="Type the code" kind="secondary" icon="keyboard" onPress={() => open({ pathname: '/scan', params: { mode: 'code' } })} />
          ) : null}
        </MainAction>
      }
    >
      <View style={styles.middle}>
        <View style={[styles.aura, large && { transform: [{ scale: 0.6 }], marginVertical: -40 }]}>
          <Aura tags={me.data.vibe_tags} seed={me.data.id} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 96 }} />
          <Portrait tags={me.data.vibe_tags} seed={`${me.data.id}-in`} path={main?.path} url={main ? urls[main.path] : undefined} name="you"
            style={{ width: 132, height: 132, borderRadius: 66 }} />
        </View>
        <T variant="title" center numberOfLines={2}>{`Hi, ${me.data.first_name}`}</T>
        <View style={styles.card} accessibilityLiveRegion="polite">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon name={card.icon} tint={card.tint} />
            <T variant="strong" style={{ flex: 1 }}>{card.title}</T>
          </View>
          <T tone="muted">{card.body}</T>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl },
  aura: { width: 192, height: 192, alignItems: 'center', justifyContent: 'center' },
  card: { alignSelf: 'stretch', backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.sm },
});
