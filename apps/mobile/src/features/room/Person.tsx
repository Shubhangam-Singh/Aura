import { StyleSheet, View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { tagInfo } from '@aura/shared';
import { useMatches, useMediaUrls, useRoom, useSent, useSession } from '../../lib/queries';
import { open } from '../../lib/open';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Chip, color, Empty, ErrorState, Fade, gutter, Icon, Loading, MainAction, Portrait, radius, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { SafetyMenu } from '../safety/SafetyMenu';

export function Person() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useNoScreenshots();
  const focused = useIsFocused();
  const session = useSession();
  const room = useRoom(session.data?.event_id, focused);
  const sent = useSent();
  const matches = useMatches();
  const member = room.data?.find((m) => m.user_id === id);
  const urls = useMediaUrls([member?.photo_path]);

  if (session.isPending || (session.data && room.isPending)) {
    return (
      <Screen>
        <Header title="" />
        <Loading label="Opening profile" />
      </Screen>
    );
  }
  const failed = (!session.data && session.error) || (!room.data && room.error);
  if (failed) {
    return (
      <Screen>
        <Header title="Profile" />
        <ErrorState what="this person" error={failed} onRetry={() => void Promise.all([session.refetch(), room.refetch()])} />
      </Screen>
    );
  }
  if (!member) {
    return (
      <Screen>
        <Header title="Profile" />
        <Empty icon="room" title="No longer here" body="This person is not in the room any more." action="Back to the room" onAction={goBack} />
      </Screen>
    );
  }

  const mine = sent.data?.find((s) => s.receiver_id === id && s.this_event);
  // You may have matched by accepting their compliment, with nothing sent from your side.
  const matchId = matches.data?.find((m) => m.other_id === id)?.match_id;
  return (
    <Screen
      scroll={false}
      footer={
        matchId ? (
          <MainAction title="Open chat" onPress={() => router.replace(`/chat/${matchId}`)} />
        ) : mine ? (
          <View style={styles.sent}>
            <Icon name="check" tint={color.seaglass} />
            <T style={{ flex: 1 }}>You said: “{mine.text}”</T>
          </View>
        ) : (
          <MainAction title={member.first_name.length > 14 ? 'Send a compliment' : `Compliment ${member.first_name}`} onPress={() => open(`/compliment/${member.user_id}`)} />
        )
      }
    >
      <View style={styles.top}>
        <Header title="" right={<SafetyMenu userId={member.user_id} name={member.first_name} contextType="profile" onBlocked={goBack} />} />
      </View>
      <View style={styles.picture}>
        <Portrait tags={member.vibe_tags} seed={member.user_id} path={member.photo_path} url={member.photo_path ? urls[member.photo_path] : undefined}
          name={member.first_name} animated={focused} style={StyleSheet.absoluteFill} />
        <View style={styles.words}>
          <Fade />
          <T variant="title" maxFontSizeMultiplier={1.5}>{`${member.first_name}, ${member.age}`}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {member.vibe_tags.map((t) => <Chip key={t} label={tagInfo(t)?.label ?? t} dot={tagInfo(t)?.color} />)}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: gutter, paddingTop: space.md },
  picture: { flex: 1, marginHorizontal: gutter, marginBottom: space.sm, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end' },
  words: { padding: space.lg, paddingTop: 72, gap: space.md },
  sent: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg },
});
