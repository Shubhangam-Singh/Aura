import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { IDENTITY, LEGAL_PAGES } from '@aura/shared';
import { useApi, useUserId } from '../../lib/context';
import { saveDataFile } from '../../lib/files';
import { loadJoinDefaults, saveJoinDefaults, type JoinDefaults } from '../../lib/prefs';
import { enablePush } from '../../lib/push';
import { useMe, useMediaUrls } from '../../lib/queries';
import { Button, Choice, Confirm, Loading, Portrait, radius, Screen, Sheet, space, T } from '../../ui';
import { useAction } from '../common/useAction';

export function Me() {
  const api = useApi();
  const userId = useUserId()!;
  const me = useMe();
  const main = me.data?.photos.find((p) => p.position === 1);
  const urls = useMediaUrls([main?.path]);
  const [confirm, setConfirm] = useState(false);
  const [defaults, setDefaults] = useState<JoinDefaults | null>(null);
  const [defaultsOpen, setDefaultsOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, setError, run } = useAction();

  useEffect(() => void loadJoinDefaults(userId).then(setDefaults), [userId]);
  if (!me.data) {
    return (
      <Screen edges={['top']}>
        <Loading label="Loading your profile" />
      </Screen>
    );
  }

  function setDefault(patch: Partial<JoinDefaults>) {
    const next: JoinDefaults = { ...defaults, ...patch };
    setDefaults(next);
    void saveJoinDefaults(userId, next);
  }

  async function notifications() {
    const state = await enablePush(api);
    setNotice(
      state === 'on' ? 'Notifications are on. They only ever say “You have something new”.'
        : state === 'denied' ? 'Notifications are blocked. Allow them in your phone’s settings.'
          : 'Notifications are not available in this build.',
    );
  }

  async function download() {
    setError(null);
    try {
      await saveDataFile(`${IDENTITY.slug}-my-data.json`, await api.exportData());
    } catch {
      setError('Could not prepare your data. Try again.');
    }
  }

  return (
    <Screen edges={['top']}>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <Portrait tags={me.data.vibe_tags} seed={me.data.id} path={main?.path} url={main ? urls[main.path] : undefined} name="you"
          style={{ width: 120, height: 160, borderRadius: radius.lg }} />
        <T variant="title">{`${me.data.first_name}, ${me.data.age}`}</T>
      </View>
      <Button title="Edit profile" kind="secondary" onPress={() => router.push('/edit')} />
      <Button title="Safety centre" kind="secondary" onPress={() => router.push('/safety')} />
      <Button title="Visibility defaults" kind="secondary" onPress={() => setDefaultsOpen(true)} />
      <Button title="Turn on notifications" kind="secondary" onPress={() => void notifications()} />
      <Button title="Turn off notifications" kind="quiet"
        onPress={() => void run(() => api.removePushTokens()).then((r) => r?.ok && setNotice('Notifications are off.'))} />
      {notice ? <T variant="small" center accessibilityLiveRegion="polite">{notice}</T> : null}
      {LEGAL_PAGES.map((p) => <Button key={p.slug} title={p.title} kind="quiet" onPress={() => router.push(`/legal/${p.slug}`)} />)}
      <Button title="Contact support" kind="quiet" onPress={() => void Linking.openURL(`mailto:${IDENTITY.supportEmail}`)} />
      <T variant="small" center>{IDENTITY.supportEmail}</T>
      <Button title="Download my data" kind="secondary" onPress={() => void download()} />
      <Button title="Sign out" kind="secondary" onPress={() => void run(() => api.signOut())} />
      <Button title="Delete account" kind="danger" onPress={() => setConfirm(true)} />
      {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}

      <Sheet visible={defaultsOpen} title="Visibility defaults" onClose={() => setDefaultsOpen(false)}>
        <T variant="small">Preselected when you join. You can always change them.</T>
        <Choice label="Open" selected={defaults?.visibility === 'open'} onPress={() => setDefault({ visibility: 'open' })} />
        <Choice label="Quiet" selected={defaults?.visibility === 'quiet'} onPress={() => setDefault({ visibility: 'quiet' })} />
        <Choice label="Show my photo" selected={defaults?.photo === 'photo'} onPress={() => setDefault({ photo: 'photo' })} />
        <Choice label="Aura only" selected={defaults?.photo === 'aura'} onPress={() => setDefault({ photo: 'aura' })} />
      </Sheet>
      <Confirm visible={confirm} title="Delete your account?"
        body="Your profile, photos, compliments, chats and messages are removed at once. This cannot be undone."
        action="Delete everything" busy={busy} error={error} onClose={() => setConfirm(false)}
        onConfirm={() => void run(() => api.deleteAccount())} />
    </Screen>
  );
}
