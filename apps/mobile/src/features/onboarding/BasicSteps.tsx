import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { InputRef } from '../../ui/Field';
import { router } from 'expo-router';
import { ageOn, LEGAL_DOCS, nameSchema, parseBirthDate, TERMS_VERSION, type Gender, type Intent } from '@aura/shared';
import { useApi } from '../../lib/context';
import { Aura, Button, Field, Screen, space, T } from '../../ui';
import { useAction } from '../common/useAction';
import { GenderPicker, IntentPicker, TagPicker } from './pickers';
import type { StepProps } from './types';

function Step({ title, note, progress, signOut, action, busy, disabled, onNext, children, error }: {
  title: string;
  note?: string;
  progress: React.ReactNode;
  signOut: React.ReactNode;
  action: string;
  busy: boolean;
  disabled?: boolean;
  error: string | null;
  onNext: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Screen
      footer={
        <>
          {error ? <T tone="danger" accessibilityRole="alert" center>{error}</T> : null}
          <Button title={action} busy={busy} disabled={disabled} onPress={onNext} />
          {signOut}
        </>
      }
    >
      {progress}
      <T variant="title">{title}</T>
      {note ? <T tone="muted">{note}</T> : null}
      {children}
    </Screen>
  );
}

export function BirthDateStep({ done, progress, signOut }: StepProps) {
  const api = useApi();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const monthRef = useRef<InputRef>(null);
  const yearRef = useRef<InputRef>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const { busy, error, setError, run } = useAction();

  async function next() {
    const date = parseBirthDate(day, month, year);
    if (!date) return setError('Enter a real date, like 5 3 2004.');
    // It cannot be edited later, so ask once.
    if (!confirming) return setConfirming(date);
    await run(() => api.setBirthDate(date));
    done();
  }
  const clear = () => { setConfirming(null); setError(null); };

  return (
    <Step title="When were you born?" note="You must be 18 or over. This cannot be changed later, and others only see your age."
      progress={progress} signOut={signOut} busy={busy} error={error} onNext={() => void next()}
      action={confirming ? `Yes, I am ${Math.max(0, ageOn(confirming))}` : 'Continue'}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field label="Day" value={day} keyboardType="number-pad" maxLength={2} autoFocus
            onChangeText={(v) => { clear(); setDay(v); if (v.length === 2) monthRef.current?.focus(); }} />
        </View>
        <View style={{ flex: 1 }}>
          <Field ref={monthRef} label="Month" value={month} keyboardType="number-pad" maxLength={2}
            onChangeText={(v) => { clear(); setMonth(v); if (v.length === 2) yearRef.current?.focus(); }} />
        </View>
        <View style={{ flex: 1.5 }}>
          <Field ref={yearRef} label="Year" value={year} keyboardType="number-pad" maxLength={4}
            onChangeText={(v) => { clear(); setYear(v); }} />
        </View>
      </View>
    </Step>
  );
}

export function NameStep({ done, progress, signOut }: StepProps) {
  const api = useApi();
  const [name, setName] = useState('');
  const { busy, error, setError, run } = useAction();
  async function next() {
    const parsed = nameSchema.safeParse(name);
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    if ((await run(() => api.updateProfile({ first_name: parsed.data })))?.ok) done();
  }
  return (
    <Step title="What is your first name?" progress={progress} signOut={signOut} busy={busy} error={error}
      action="Continue" onNext={() => void next()}>
      <Field label="First name" value={name} onChangeText={setName} autoFocus autoComplete="given-name" maxLength={30}
        onSubmitEditing={() => void next()} />
    </Step>
  );
}

export function PreferencesStep({ done, progress, signOut }: StepProps) {
  const api = useApi();
  const [gender, setGender] = useState<Gender | null>(null);
  const [showMe, setShowMe] = useState<Gender[]>([]);
  const { busy, error, run } = useAction();
  return (
    <Step title="Who do you want to see?" note="This is private. It is used only to decide who appears, and nobody is told."
      progress={progress} signOut={signOut} busy={busy} error={error} action="Continue" disabled={!gender || !showMe.length}
      onNext={() => void run(() => api.setPreferences(gender!, showMe)).then((r) => r?.ok && done())}>
      <GenderPicker gender={gender} showMe={showMe} onGender={setGender} onShowMe={setShowMe} />
    </Step>
  );
}

export function TagsStep({ me, done, progress, signOut }: StepProps) {
  const api = useApi();
  const [tags, setTags] = useState<string[]>([]);
  const { busy, error, run } = useAction();
  return (
    <Step title="Pick three vibes" note="They make your aura: a colour field that is yours." progress={progress} signOut={signOut}
      busy={busy} error={error} action={tags.length < 3 ? `Pick ${3 - tags.length} more` : 'Continue'} disabled={tags.length !== 3}
      onNext={() => void run(() => api.updateProfile({ vibe_tags: tags })).then((r) => r?.ok && done())}>
      <Aura tags={tags} seed={me.id} style={{ width: 160, height: 160, borderRadius: 80, alignSelf: 'center' }} />
      <TagPicker tags={tags} onChange={setTags} />
    </Step>
  );
}

export function IntentStep({ done, progress, signOut }: StepProps) {
  const api = useApi();
  const [intent, setIntent] = useState<Intent | null>(null);
  const { busy, error, run } = useAction();
  return (
    <Step title="What are you open to?" note="Shown only to people you match with." progress={progress} signOut={signOut}
      busy={busy} error={error} action="Continue" disabled={!intent}
      onNext={() => void run(() => api.updateProfile({ intent: intent! })).then((r) => r?.ok && done())}>
      <IntentPicker intent={intent} onChange={setIntent} />
    </Step>
  );
}

export function TermsStep({ done, progress, signOut }: StepProps) {
  const api = useApi();
  const { busy, error, run } = useAction();
  const guidelines = LEGAL_DOCS.find((d) => d.slug === 'guidelines')!;
  async function agree() {
    const accepted = await run(() => api.acceptTerms(TERMS_VERSION));
    if (!accepted?.ok) return;
    if ((await run(() => api.completeOnboarding()))?.ok) done();
  }
  return (
    <Step title="Before you join in" progress={progress} signOut={signOut} busy={busy} error={error} action="I agree"
      onNext={() => void agree()}>
      {guidelines.sections.map((s) => (
        <View key={s.heading} style={{ gap: space.xs }}>
          <T variant="strong">{s.heading}</T>
          {s.body.map((line) => <T key={line} tone="muted">{line}</T>)}
        </View>
      ))}
      <Button title="Read the Terms" kind="quiet" onPress={() => router.push('/legal/terms')} />
      <Button title="Read the Privacy Policy" kind="quiet" onPress={() => router.push('/legal/privacy')} />
    </Step>
  );
}
