import { router } from 'expo-router';
import { View } from 'react-native';
import { IDENTITY } from '@aura/shared';
import { useMe, useSession } from '../../lib/queries';
import { Aura, Button, color, ErrorState, Loading, radius, Screen, space, T } from '../../ui';
import { RoomView } from './RoomView';

export function Home() {
  const session = useSession();
  const me = useMe();

  if (session.isPending || !me.data) {
    return (
      <Screen edges={['top']}>
        <Loading label="Checking your room" />
      </Screen>
    );
  }
  if (session.data) return <RoomView session={session.data} />;
  if (session.isError) {
    return (
      <Screen edges={['top']}>
        <ErrorState what="your room" error={session.error} onRetry={() => void session.refetch()} />
      </Screen>
    );
  }

  const status = me.data.verification_status;
  const note =
    me.data.state === 'paused'
      ? { title: 'Your account is paused', body: `You cannot join rooms right now. Write to ${IDENTITY.supportEmail}.` }
      : status === 'pending'
        ? { title: 'Photo check waiting', body: 'A person is checking your selfie. You can join rooms once it is approved.' }
        : status !== 'approved'
          ? { title: 'Selfie check needed', body: me.data.verification_note ?? 'Take a new selfie to join rooms.' }
          : me.data.photos[0]?.status !== 'approved'
            ? { title: 'Main photo being checked', body: 'You can join rooms once it is approved.' }
            : null;

  return (
    <Screen
      edges={['top']}
      footer={
        <>
          <Button title="Scan to join" onPress={() => router.push('/scan')} />
          <Button title="Enter code instead" kind="secondary" onPress={() => router.push({ pathname: '/scan', params: { mode: 'code' } })} />
        </>
      }
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <Aura tags={me.data.vibe_tags} seed={me.data.id} style={{ width: 180, height: 180, borderRadius: 90 }} />
        <T variant="title" center>{`Hi, ${me.data.first_name}`}</T>
        <T tone="muted" center>You are not in a room, so nobody can see you.</T>
        {note ? (
          <View style={{ backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.xs, alignSelf: 'stretch' }}>
            <T variant="strong">{note.title}</T>
            <T variant="small">{note.body}</T>
            {me.data.state !== 'paused' && (status === 'none' || status === 'rejected') ? (
              <Button title="Take selfie" kind="secondary" onPress={() => router.push('/selfie')} />
            ) : null}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
