import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { bioSchema, MAX_BIO } from '@aura/shared';
import type { Me, Result } from '../../lib/api';
import { useApi } from '../../lib/context';
import { open } from '../../lib/open';
import { useMe, useRefresh, useSession } from '../../lib/queries';
import { Button, color, Confirm, ErrorState, Field, Icon, ListSkeleton, MainAction, radius, Screen, space, T, useToast } from '../../ui';
import { Header } from '../common/Header';
import { useAction } from '../common/useAction';
import { PhotoEditor } from '../onboarding/PhotoEditor';
import { GenderPicker, IntentPicker, TagPicker } from '../onboarding/pickers';

export function Edit() {
  const me = useMe();
  if (!me.data) {
    return (
      <Screen>
        <Header title="Edit profile" />
        {me.isError ? <ErrorState what="your profile" error={me.error} onRetry={() => void me.refetch()} /> : <ListSkeleton label="Loading your profile" />}
      </Screen>
    );
  }
  return <Form me={me.data} />;
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

function Form({ me }: { me: Me }) {
  const api = useApi();
  const refresh = useRefresh();
  const toast = useToast();
  const session = useSession();
  const inRoom = !!session.data;
  const [bio, setBio] = useState(me.bio);
  const [tags, setTags] = useState(me.vibe_tags);
  const [intent, setIntent] = useState(me.intent);
  const [gender, setGender] = useState(me.gender);
  const [showMe, setShowMe] = useState(me.show_me);
  const [leaving, setLeaving] = useState(false);
  const { busy, error, setError, run } = useAction();

  const profileChanged = bio.trim() !== me.bio || !same(tags, me.vibe_tags) || intent !== me.intent;
  const seeChanged = gender !== me.gender || !same(showMe, me.show_me);
  const changed = profileChanged || seeChanged;
  const parsed = bioSchema.safeParse(bio);
  const missing = tags.length !== 3 ? `Pick ${3 - tags.length} more ${tags.length === 2 ? 'vibe' : 'vibes'}.`
    : !parsed.success ? 'Your bio is too long.' : !showMe.length ? 'Choose who you want to see.' : !changed ? 'Nothing to save yet.' : null;

  const save = () =>
    void run(async () => {
      let result: Result = { ok: true };
      if (profileChanged) result = await api.updateProfile({ bio: parsed.data!, vibe_tags: tags, intent: intent ?? undefined });
      if (result.ok && seeChanged) result = await api.setPreferences(gender!, showMe);
      await refresh('me', 'room');
      if (result.ok) toast('Saved');
      return result;
    });

  // Header, Android Back, the iPhone swipe and the browser: every way out asks first.
  const leaveNow = useRef<(() => void) | null>(null);
  const [discard, setDiscard] = useState(false);
  usePreventRemove(changed && !discard, ({ repeat }) => {
    leaveNow.current = repeat;
    setLeaving(true);
  });
  // The guard has to be off before the way out is tried again.
  useEffect(() => {
    if (discard) leaveNow.current?.();
  }, [discard]);

  const touch = <A extends unknown[]>(set: (...a: A) => void) => (...a: A) => { setError(null); set(...a); };
  const heading = (text: string, note?: string) => (
    <View style={{ gap: 2, marginTop: space.sm }}>
      <T variant="heading">{text}</T>
      {note ? <T variant="small">{note}</T> : null}
    </View>
  );

  return (
    <Screen footer={<MainAction title="Save changes" busy={busy} error={error} missing={missing} onPress={save} />}>
      <Header title="Edit profile" />
      <PhotoEditor me={me} onChange={() => void refresh('me')} />
      {me.verification_status === 'none' || me.verification_status === 'rejected' ? (
        <View style={{ backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <Icon name="camera" tint={color.marigold} />
            <T style={{ flex: 1 }}>Your new main photo needs a new selfie before you can join a room.</T>
          </View>
          <Button title="Take a selfie" kind="secondary" onPress={() => open('/selfie')} />
        </View>
      ) : null}
      <Field label="First name" value={me.first_name ?? ''} editable={false} hint="A person checked it with your selfie. Write to support to change it." />
      <Field label="Bio" value={bio} onChangeText={touch(setBio)} maxLength={MAX_BIO} multiline placeholder="Something easy to ask you about"
        hint={`Only your matches see this. ${MAX_BIO - bio.length} left.`} style={{ minHeight: 88, textAlignVertical: 'top' }} />
      {heading('Your three vibes', tags.length < 3 ? `${tags.length} of 3` : undefined)}
      <TagPicker tags={tags} onChange={touch(setTags)} />
      {heading('What you are open to', 'Only your matches see this.')}
      <IntentPicker intent={intent} onChange={touch(setIntent)} />
      {heading('Who you see', inRoom ? 'Private. Leave the room to change this.' : 'Private. You can change this once a day.')}
      <GenderPicker gender={gender} showMe={showMe} disabled={inRoom} onGender={touch(setGender)} onShowMe={touch(setShowMe)} />
      <Confirm visible={leaving} title="Leave without saving?" body="Your changes will be lost." action="Leave without saving"
        onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); setDiscard(true); }} />
    </Screen>
  );
}
