import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IDENTITY, LEGAL_PAGES } from '@aura/shared';
import { useApi, useUserId } from '../../lib/context';
import { tick } from '../../lib/haptics';
import { open } from '../../lib/open';
import { loadJoinDefaults, saveJoinDefaults, type JoinDefaults } from '../../lib/prefs';
import { enablePush, pushState, type PushState } from '../../lib/push';
import { useMe, useMediaUrls } from '../../lib/queries';
import { Button, Choice, Confirm, ErrorState, Halo, ListSkeleton, Portrait, Row, Screen, Section, Sheet, space, T, useToast } from '../../ui';
import { vibes } from '../common/PersonCard';
import { useAction } from '../common/useAction';
import { useDownload } from './useDownload';

const PUSH_DETAIL: Record<PushState, string> = {
  on: 'They only ever say “You have something new”.',
  off: 'They only ever say “You have something new”.',
  denied: 'Blocked in your phone’s settings. Tap to open them.',
  unavailable: 'Not available in this version of the app.',
};

export function Me() {
  const api = useApi();
  const client = useQueryClient();
  const userId = useUserId()!;
  const toast = useToast();
  const me = useMe();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);
  const push = useQuery({ queryKey: ['push'], queryFn: () => pushState(api) });
  const [ask, setAsk] = useState<'delete' | 'signout' | null>(null);
  const [defaults, setDefaults] = useState<JoinDefaults | null>(null);
  const opened = useRef<JoinDefaults | null>(null);
  const [defaultsOpen, setDefaultsOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const { busy, error, run } = useAction();
  const { download, saving, failed } = useDownload();

  // Read again on every return: joining a room saves a choice too, while this tab stays in memory. An old choice shown here
  // could be saved again, and turn Quiet back into Open.
  const focused = useIsFocused();
  useEffect(() => { if (focused) void loadJoinDefaults(userId).then(setDefaults); }, [userId, focused]);
  if (!me.data) {
    return (
      <Screen edges={['top']}>
        {me.isError ? <ErrorState what="your profile" error={me.error} onRetry={() => void me.refetch()} /> : <ListSkeleton label="Loading your profile" />}
      </Screen>
    );
  }

  function setDefault(patch: Partial<JoinDefaults>) {
    tick();
    const next: JoinDefaults = { ...defaults, ask: false, ...patch };
    setDefaults(next);
    void saveJoinDefaults(userId, next);
  }

  async function toggleNotifications() {
    if (push.data === 'denied') return void Linking.openSettings();
    setSwitching(true);
    if (push.data === 'on') await run(() => api.removePushTokens());
    else await enablePush(api);
    // The switch shows what is really so now, not what was asked for.
    await client.refetchQueries({ queryKey: ['push'] });
    setSwitching(false);
  }

  // What the next join starts with. With nothing chosen yet, that will be the choice of the first join.
  const visibility = defaults?.ask ? 'Ask me' : [defaults?.visibility === 'open' ? 'Open' : defaults?.visibility === 'quiet' ? 'Quiet' : null,
    defaults?.photo === 'photo' ? 'photo' : defaults?.photo === 'aura' ? 'aura only' : null].filter(Boolean).join(', ') || 'Last choice';

  return (
    <Screen edges={['top']} glow={{ tags: me.data.vibe_tags, seed: me.data.id, height: 300 }}>
      <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.sm, paddingBottom: space.md }}>
        <Halo tags={me.data.vibe_tags} seed={me.data.id} size={128} ring={12}>
          <Portrait tags={me.data.vibe_tags} seed={`${me.data.id}-in`} path={main?.path} url={main ? urls[main.path] : undefined} name="you" style={{ width: '100%', height: '100%' }} />
        </Halo>
        <View style={{ gap: 2 }}>
          <T variant="title" center numberOfLines={2}>{`${me.data.first_name}, ${me.data.age}`}</T>
          <T variant="small" tone="bone" center>{vibes(me.data.vibe_tags)}</T>
        </View>
      </View>
      {error || failed ? <T tone="danger" accessibilityRole="alert">{error ?? failed}</T> : null}
      <Section>
        <Row icon="edit" label="Edit profile" onPress={() => open('/edit')} />
        <Row icon="open" label="When I join a room" value={visibility} onPress={() => { opened.current = defaults; setDefaultsOpen(true); }} />
        <Row icon="bell" label="Notifications" detail={PUSH_DETAIL[push.data ?? 'off']} on={push.data === 'on'}
          disabled={switching || push.data === undefined || push.data === 'unavailable'} onPress={() => void toggleNotifications()} />
      </Section>
      <Section title="Safety">
        <Row icon="shield" label="Safety centre" onPress={() => open('/safety')} />
        <Row icon="mail" label="Contact support" detail={IDENTITY.supportEmail} onPress={() => void Linking.openURL(`mailto:${IDENTITY.supportEmail}`)} />
      </Section>
      <Section title="Legal">
        {LEGAL_PAGES.map((p) => <Row key={p.slug} icon="legal" label={p.title} onPress={() => open(`/legal/${p.slug}`)} />)}
      </Section>
      <Section title="Account">
        <Row icon="download" label="Download my data" value={saving ? 'Preparing…' : undefined} disabled={saving} onPress={() => void download()} />
        <Row icon="leave" label="Sign out" onPress={() => setAsk('signout')} />
        <Row icon="trash" label="Delete account" danger onPress={() => setAsk('delete')} />
      </Section>

      <Sheet visible={defaultsOpen} title="When I join a room" onClose={() => { setDefaultsOpen(false); if (defaults !== opened.current) toast('Saved'); }}>
        <T variant="small">
          {defaults?.ask ? 'We ask at every event. Choose something here to have it filled in.' : 'Filled in when you join, and you can change it there. Your last choice is remembered.'}
        </T>
        <T variant="strong">Who can see you</T>
        <Choice icon="open" label="Open" selected={defaults?.visibility === 'open'} onPress={() => setDefault({ visibility: 'open' })} />
        <Choice icon="quiet" label="Quiet" selected={defaults?.visibility === 'quiet'} onPress={() => setDefault({ visibility: 'quiet' })} />
        <T variant="strong">What they see</T>
        <Choice icon="photo" label="Show my photo" selected={defaults?.photo === 'photo'} onPress={() => setDefault({ photo: 'photo' })} />
        <Choice icon="aura" label="Aura only" selected={defaults?.photo === 'aura'} onPress={() => setDefault({ photo: 'aura' })} />
        {defaults?.ask ? null : <Button title="Ask me each time" kind="secondary" onPress={() => setDefault({ visibility: undefined, photo: undefined, ask: true })} />}
      </Sheet>
      <Confirm visible={ask === 'signout'} title="Sign out?" body="You leave any room you are in. Your chats are here when you come back."
        action="Sign out" busy={busy} error={error} onClose={() => setAsk(null)} onConfirm={() => void run(() => api.signOut())} />
      <Confirm visible={ask === 'delete'} title="Delete your account?"
        body="Your profile, photos, compliments, chats and messages are removed at once. This cannot be undone."
        action="Delete everything" busy={busy} error={error} onClose={() => setAsk(null)} onConfirm={() => void run(() => api.deleteAccount())} />
    </Screen>
  );
}
