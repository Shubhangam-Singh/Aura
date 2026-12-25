import { useState } from 'react';
import { router } from 'expo-router';
import { bioSchema, MAX_BIO, nameSchema } from '@aura/shared';
import { useApi } from '../../lib/context';
import type { Me } from '../../lib/api';
import { useMe, useRefresh } from '../../lib/queries';
import { Button, Field, Loading, Screen, T } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';
import { PhotoEditor } from '../onboarding/PhotoEditor';
import { GenderPicker, IntentPicker, TagPicker } from '../onboarding/pickers';

export function Edit() {
  const me = useMe();
  if (!me.data) {
    return (
      <Screen>
        <Loading label="Loading your profile" />
      </Screen>
    );
  }
  return <Form me={me.data} />;
}

function Form({ me }: { me: Me }) {
  const api = useApi();
  const refresh = useRefresh();
  const [name, setName] = useState(me.first_name ?? '');
  const [bio, setBio] = useState(me.bio);
  const [tags, setTags] = useState(me.vibe_tags);
  const [intent, setIntent] = useState(me.intent);
  const [gender, setGender] = useState(me.gender);
  const [showMe, setShowMe] = useState(me.show_me);
  const [saved, setSaved] = useState(false);
  const profile = useAction();
  const prefs = useAction();

  async function save() {
    setSaved(false);
    const n = nameSchema.safeParse(name);
    const b = bioSchema.safeParse(bio);
    if (!n.success) return profile.setError(n.error.issues[0]!.message);
    if (!b.success) return profile.setError(b.error.issues[0]!.message);
    const result = await profile.run(() => api.updateProfile({ first_name: n.data, bio: b.data, vibe_tags: tags, intent: intent ?? undefined }));
    if (!result?.ok) return;
    await refresh('me');
    setSaved(true);
  }

  return (
    <Screen
      footer={
        <>
          {profile.error ? <T tone="danger" accessibilityRole="alert" center>{profile.error}</T> : null}
          {saved ? <T tone="seaglass" center accessibilityLiveRegion="polite">Saved</T> : null}
          <Button title="Save profile" busy={profile.busy} disabled={tags.length !== 3} onPress={() => void save()} />
        </>
      }
    >
      <Header title="Edit profile" />
      <Field label="First name" value={name} onChangeText={setName} maxLength={30} />
      <Field label="Bio" value={bio} onChangeText={setBio} maxLength={MAX_BIO} multiline hint="Shown only to matches." />
      <T variant="strong">Three vibes</T>
      <TagPicker tags={tags} onChange={setTags} />
      <T variant="strong">Open to</T>
      <IntentPicker intent={intent} onChange={setIntent} />

      <T variant="heading">Photos</T>
      <T variant="small">Changing your main photo means a new selfie check before you can join rooms.</T>
      <PhotoEditor me={me} onChange={() => void refresh('me')} />
      {me.verification_status === 'none' || me.verification_status === 'rejected' ? (
        <Button title="Take a new selfie" kind="secondary" onPress={() => router.push('/selfie')} />
      ) : null}

      <T variant="heading">Who you see</T>
      <T variant="small">Private. Locked while you are in a room, and can change once a day.</T>
      <GenderPicker gender={gender} showMe={showMe} onGender={setGender} onShowMe={setShowMe} />
      {prefs.error ? <T tone="danger" accessibilityRole="alert">{prefs.error}</T> : null}
      <Button title="Save who you see" kind="secondary" busy={prefs.busy} disabled={!gender || !showMe.length}
        onPress={() => void prefs.run(() => api.setPreferences(gender!, showMe)).then(() => refresh('me', 'room'))} />
    </Screen>
  );
}
