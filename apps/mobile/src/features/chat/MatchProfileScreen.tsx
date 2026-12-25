import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { INTENTS, tagInfo } from '@aura/shared';
import { useApi } from '../../lib/context';
import { useMediaUrls } from '../../lib/queries';
import { useNoScreenshots } from '../../lib/useNoScreenshots';
import { Chip, Empty, ErrorState, Loading, Portrait, radius, Screen, space, T } from '../../ui';
import { goBack, Header } from '../common/Header';
import { SafetyMenu } from '../safety/SafetyMenu';

export function MatchProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  useNoScreenshots();
  const profile = useQuery({ queryKey: ['matchProfile', id], queryFn: () => api.matchProfile(id) });
  const urls = useMediaUrls(profile.data?.photo_paths ?? []);
  const p = profile.data;

  return (
    <Screen>
      <Header title={p ? `${p.first_name}, ${p.age}` : 'Profile'}
        right={p ? <SafetyMenu userId={p.user_id} name={p.first_name} contextType="profile" onBlocked={goBack} /> : null} />
      {profile.isPending ? (
        <Loading label="Loading profile" />
      ) : profile.isError ? (
        <ErrorState what="this profile" error={profile.error} onRetry={() => void profile.refetch()} />
      ) : !p ? (
        <Empty title="No longer available" body="This profile cannot be shown." />
      ) : (
        <>
          {(p.photo_paths.length ? p.photo_paths : [null]).map((path, i) => (
            <Portrait key={path ?? i} tags={p.vibe_tags} seed={p.user_id} path={path} url={path ? urls[path] : undefined}
              name={p.first_name} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg }} />
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {p.vibe_tags.map((t) => <Chip key={t} label={tagInfo(t)?.label ?? t} dot={tagInfo(t)?.color} />)}
          </View>
          {p.bio ? <T>{p.bio}</T> : null}
          <T tone="muted">{`Open to: ${INTENTS.find((x) => x.id === p.intent)?.label ?? ''}`}</T>
        </>
      )}
    </Screen>
  );
}
