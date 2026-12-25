import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IDENTITY, type IconName } from '@aura/shared';
import type { Me } from '../../lib/api';
import { sentence } from '../../lib/format';
import { open } from '../../lib/open';
import { useMe, useMediaUrls, useSession } from '../../lib/queries';
import { Aura, Button, color, ErrorState, GridSkeleton, Icon, MainAction, Portrait, radius, Screen, space, T } from '../../ui';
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

export function Home() {
  const session = useSession();
  const me = useMe();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);

  // When a room ends by itself, say so. Leaving on purpose needs no explanation.
  const before = useRef<string | null>(null);
  const left = useRef(false);
  const [ended, setEnded] = useState<string | null>(null);
  const inRoom = session.data?.name ?? null;
  const known = session.isSuccess;
  useEffect(() => {
    if (inRoom) {
      before.current = inRoom;
      left.current = false;
      setEnded(null);
    } else if (known && before.current) {
      if (!left.current) setEnded(before.current);
      before.current = null;
    }
  }, [inRoom, known]);

  if (session.data) return <RoomView session={session.data} onLeave={() => { left.current = true; }} />;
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
        <GridSkeleton />
      </Screen>
    );
  }

  const next = nextThing(me.data);
  const card: Card = ended && next.to === '/scan'
    ? { ...next, icon: 'clock', tint: color.marigold, title: `Your time in ${ended} is up`, body: 'You are no longer visible to anyone there. Your chats are in your inbox. To go back in, scan the code again.' }
    : next;
  return (
    <Screen
      edges={['top']}
      footer={
        <MainAction title={card.action} missing={card.missing} onPress={() => open(card.to as '/scan')}>
          {card.to === '/scan' ? (
            <Button title="Type the code instead" kind="secondary" icon="keyboard" onPress={() => open({ pathname: '/scan', params: { mode: 'code' } })} />
          ) : null}
        </MainAction>
      }
    >
      <View style={styles.middle}>
        <View style={styles.aura}>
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
