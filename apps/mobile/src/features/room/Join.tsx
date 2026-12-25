import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage, parseJoinCode } from '@aura/shared';
import type { PhotoMode, Visibility } from '../../lib/api';
import { useApi, useUserId } from '../../lib/context';
import { clock } from '../../lib/format';
import { loadJoinDefaults, saveJoinDefaults } from '../../lib/prefs';
import { useRefresh } from '../../lib/queries';
import { Button, Choice, Empty, ErrorState, Loading, Screen, space, T } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';

export function Join() {
  const api = useApi();
  const userId = useUserId();
  const refresh = useRefresh();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = parseJoinCode(params.code ?? '');
  // Nothing is preselected the first time ever.
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [photo, setPhoto] = useState<PhotoMode | null>(null);
  const { busy, error, run } = useAction();
  const [joined, setJoined] = useState(false);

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
      if (!d) return;
      setVisibility((v) => v ?? d.visibility ?? null);
      setPhoto((p) => p ?? d.photo ?? null);
    });
  }, [userId]);

  const again = () => router.replace('/scan');
  const event = preview.data?.ok ? preview.data : null;

  async function join() {
    const result = await run(() => api.joinEvent(event!.ticket, visibility!, photo!));
    if (!result?.ok) return;
    setJoined(true);
    await saveJoinDefaults(userId!, { visibility: visibility!, photo: photo! });
    await refresh('session', 'room', 'sent', 'inbox');
    router.dismissTo('/home');
  }

  if (preview.isPending) {
    return (
      <Screen>
        <Loading label="Checking the code" />
      </Screen>
    );
  }
  if (!event) {
    return (
      <Screen>
        <Header title="Join" />
        {preview.data && !preview.data.ok ? (
          <Empty title="Could not join" body={errorMessage(preview.data.error)} action="Scan again" onAction={again} />
        ) : (
          <ErrorState what="the event" error={preview.error} onRetry={() => void preview.refetch()} />
        )}
      </Screen>
    );
  }

  const until = clock(event.visible_until);
  return (
    <Screen
      footer={
        <>
          {error ? <T tone="danger" accessibilityRole="alert" center>{error}</T> : null}
          <Button title="Join" busy={busy || joined} disabled={!visibility || !photo} onPress={() => void join()} />
          <Button title="Scan again" kind="quiet" onPress={again} />
        </>
      }
    >
      <Header title="Join the room" />
      <View>
        <T variant="title">{event.name}</T>
        <T tone="muted">{event.venue_label}</T>
      </View>
      <T variant="strong">
        {visibility === 'quiet'
          ? `Only people you compliment can see you, until ${until}.`
          : `You’ll be visible to people in this room until ${until}.`}
      </T>
      <View style={{ gap: space.sm }}>
        <Choice label="Open" detail="You appear in the room." selected={visibility === 'open'} onPress={() => setVisibility('open')} />
        <Choice label="Quiet" detail="You can browse. Someone sees you only if you compliment them." selected={visibility === 'quiet'}
          onPress={() => setVisibility('quiet')} />
      </View>
      <View style={{ gap: space.sm }}>
        <Choice label="Show my photo" selected={photo === 'photo'} onPress={() => setPhoto('photo')} />
        <Choice label="Aura only" detail="The room sees your aura, name, age and tags. Your photo appears after a match, or to someone you compliment."
          selected={photo === 'aura'} onPress={() => setPhoto('aura')} />
      </View>
    </Screen>
  );
}
