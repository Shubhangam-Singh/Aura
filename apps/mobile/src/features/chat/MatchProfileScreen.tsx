import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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
  // Never shown from memory: after a block or an unmatch it must be gone.
  const profile = useQuery({ queryKey: ['matchProfile', id], queryFn: () => api.matchProfile(id), gcTime: 0 });
  const urls = useMediaUrls(profile.data?.photo_paths ?? []);
  const p = profile.data;

  return (
    <Screen>
      <Header title={p ? `${p.first_name}, ${p.age}` : 'Profile'}
        right={p ? <SafetyMenu userId={p.user_id} name={p.first_name} contextType="profile" onBlocked={() => router.dismissTo('/inbox')} /> : null} />
      {profile.isPending ? (
        <Loading label="Opening profile" />
      ) : profile.isError ? (
        <ErrorState what="this profile" error={profile.error} onRetry={() => void profile.refetch()} />
      ) : !p ? (
        <Empty icon="me" title="No longer available" body="This profile cannot be shown." action="Go back" onAction={goBack} />
      ) : (
        <>
          <Portrait tags={p.vibe_tags} seed={p.user_id} path={p.photo_paths[0]} url={p.photo_paths[0] ? urls[p.photo_paths[0]] : undefined}
            name={p.first_name} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.lg }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {p.vibe_tags.map((t) => <Chip key={t} label={tagInfo(t)?.label ?? t} dot={tagInfo(t)?.color} />)}
          </View>
          {p.bio ? <T asWritten>{p.bio}</T> : null}
          <T tone="muted">{`Open to: ${INTENTS.find((x) => x.id === p.intent)?.label.toLowerCase() ?? 'not said'}`}</T>
          {p.photo_paths.slice(1).map((path) => (
            <Portrait key={path} tags={p.vibe_tags} seed={p.user_id} path={path} url={urls[path]} name={p.first_name}
              style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: radius.lg }} />
          ))}
        </>
      )}
    </Screen>
  );
}
