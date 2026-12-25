import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { tagInfo } from '@aura/shared';
import { useMatches, useMediaUrls, useRoom, useSent, useSession } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Button, Chip, Empty, ErrorState, Loading, Portrait, radius, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { SafetyMenu } from '../safety/SafetyMenu';

export function Person() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useNoScreenshots();
  const session = useSession();
  const room = useRoom(session.data?.event_id);
  const sent = useSent();
  const matches = useMatches();
  const member = room.data?.find((m) => m.user_id === id);
  const urls = useMediaUrls([member?.photo_path]);

  if (session.isPending || (session.data && room.isPending)) {
    return (
      <Screen>
        <Loading label="Loading" />
      </Screen>
    );
  }
  if (room.isError && !room.data) {
    return (
      <Screen>
        <Header title="Profile" />
        <ErrorState what="this person" error={room.error} onRetry={() => void room.refetch()} />
      </Screen>
    );
  }
  if (!member) {
    return (
      <Screen>
        <Header title="Gone" />
        <Empty title="No longer here" body="This person is no longer in the room." action="Back to the room" onAction={goBack} />
      </Screen>
    );
  }

  const mine = sent.data?.find((s) => s.receiver_id === id && s.this_event);
  // You may have matched by accepting their compliment, with nothing sent from your side.
  const matchId = matches.data?.find((m) => m.other_id === id)?.match_id;
  return (
    <Screen
      footer={
        matchId ? (
          <Button title="Open chat" onPress={() => router.replace(`/chat/${matchId}`)} />
        ) : mine ? (
          <Button title="Sent" disabled onPress={() => undefined} />
        ) : (
          <Button title="Compliment" onPress={() => router.push(`/compliment/${member.user_id}`)} />
        )
      }
    >
      <Header title={`${member.first_name}, ${member.age}`}
        right={<SafetyMenu userId={member.user_id} name={member.first_name} contextType="profile" onBlocked={goBack} />} />
      <Portrait tags={member.vibe_tags} seed={member.user_id} path={member.photo_path}
        url={member.photo_path ? urls[member.photo_path] : undefined} name={member.first_name} animated
        style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {member.vibe_tags.map((t) => <Chip key={t} label={tagInfo(t)?.label ?? t} dot={tagInfo(t)?.color} />)}
      </View>
      {mine && !matchId ? <T tone="muted">You said: “{mine.text}”</T> : null}
    </Screen>
  );
}
