import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ageOn, LEGAL_DOCS, nameSchema, parseBirthDate, TERMS_VERSION } from '@aura/shared';
import type { Result } from '../../lib/api';
import { useApi } from '../../lib/context';
import { Aura, Button, color, Field, Icon, MainAction, radius, Sheet, space, T } from '../../ui';
import type { InputRef } from '../../ui/Field';
import { TextLink } from '../common/TextLink';
import { useAction } from '../common/useAction';
import { GenderPicker, IntentPicker, TagPicker } from './pickers';
import { StepScreen } from './StepScreen';
import type { StepProps } from './types';

/** Saves, then moves on. The button stays busy until the next step is ready, so a second tap does nothing. */
function useSave(saved: () => Promise<unknown>) {
  const action = useAction();
  const save = (work: () => Promise<Result>) =>
    void action.run(async () => {
      const result = await work();
      if (result.ok) await saved();
      return result;
    });
  return { ...action, save };
}

export function BirthDateStep({ me, draft, edit, saved }: StepProps) {
  const api = useApi();
  const { day, month, year } = draft;
  const monthRef = useRef<InputRef>(null);
  const yearRef = useRef<InputRef>(null);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, setError, run } = useAction();

  if (me.has_birth_date) {
    return (
      <StepScreen title="When were you born?" action={<MainAction title="Continue" onPress={() => void saved()} />}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg }}>
          <Icon name="lock" tint={color.muted} />
          <T style={{ flex: 1 }}>{`You are ${me.age}. This is saved and cannot be changed here.`}</T>
        </View>
      </StepScreen>
    );
  }

  const date = parseBirthDate(day, month, year);
  const missing = !day || !month || !year ? 'Enter the day, month and year.'
    : year.length < 4 ? 'Enter all four digits of the year.'
      : !date ? 'That date does not exist. Check it.' : null;
  const change = (patch: Partial<StepProps['draft']>) => { setError(null); edit(patch); };
  const save = () =>
    void run(async () => {
      const result = await api.setBirthDate(date!);
      await saved(); // an under-18 answer changes the whole screen, so reload either way
      return result;
    });

  return (
    <StepScreen title="When were you born?" note="18 and over. Others only see your age."
      action={<MainAction title="Continue" missing={missing} onPress={() => setConfirming(true)} />}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field label="Day" value={day} keyboardType="number-pad" maxLength={2} autoFocus={!day}
            onChangeText={(v) => { change({ day: v.replace(/\D/g, '') }); if (v.length === 2) monthRef.current?.focus(); }} />
        </View>
        <View style={{ flex: 1 }}>
          <Field ref={monthRef} label="Month" value={month} keyboardType="number-pad" maxLength={2}
            onChangeText={(v) => { change({ month: v.replace(/\D/g, '') }); if (v.length === 2) yearRef.current?.focus(); }} />
        </View>
        <View style={{ flex: 1.4 }}>
          <Field ref={yearRef} label="Year" value={year} keyboardType="number-pad" maxLength={4}
            onChangeText={(v) => change({ year: v.replace(/\D/g, '') })} />
        </View>
      </View>
      {/* It cannot be changed later, so ask once. The answer that locks it is never where Continue was,
          so a double tap cannot give it by accident. */}
      <Sheet visible={confirming && !!date} title={date ? `You are ${ageOn(date)}. Is that right?` : ''} onClose={() => setConfirming(false)}>
        <T tone="muted">After this, your date of birth is locked.</T>
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
        <Button title={date ? `Yes, I am ${ageOn(date)}` : ''} busy={busy} onPress={save} />
        <Button title="Change the date" kind="secondary" disabled={busy} onPress={() => setConfirming(false)} />
      </Sheet>
    </StepScreen>
  );
}

export function NameStep({ me, draft, edit, saved }: StepProps) {
  const api = useApi();
  const { busy, error, save, setError } = useSave(saved);
  const parsed = nameSchema.safeParse(draft.name);
  // A reviewer checks the name together with the selfie, so it locks once that is sent.
  const locked = me.verification_status === 'pending' || me.verification_status === 'approved';
  return (
    <StepScreen title="Your first name" note={locked ? undefined : 'Use your real one. You can’t change it after your selfie.'}
      action={
        <MainAction title="Continue" missing={parsed.success ? null : 'Enter your first name.'} error={error} busy={busy}
          onPress={() => (locked ? void saved() : save(() => api.updateProfile({ first_name: parsed.data! })))} />
      }>
      <Field label="First name" value={locked ? (me.first_name ?? '') : draft.name} editable={!locked} autoFocus={!draft.name}
        onChangeText={(name) => { setError(null); edit({ name }); }} autoComplete="given-name" maxLength={30} returnKeyType="done"
        hint={locked ? 'Locked, because it was sent with your selfie.' : undefined}
        onSubmitEditing={() => parsed.success && !locked && save(() => api.updateProfile({ first_name: parsed.data }))} />
    </StepScreen>
  );
}

export function PreferencesStep({ draft, edit, saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  const missing = !draft.gender ? 'Choose the one that fits you.' : !draft.showMe.length ? 'Choose who you want to see.' : null;
  return (
    <StepScreen title="You and who you see" toEnd={!!draft.gender}
      note="This is private. It only decides who appears, and nobody is ever told."
      action={<MainAction title="Continue" missing={missing} error={error} busy={busy} onPress={() => save(() => api.setPreferences(draft.gender!, draft.showMe))} />}>
      <GenderPicker gender={draft.gender} showMe={draft.showMe} onGender={(gender) => edit({ gender })} onShowMe={(showMe) => edit({ showMe })} />
    </StepScreen>
  );
}

export function TagsStep({ me, draft, edit, saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  const left = 3 - draft.tags.length;
  return (
    <StepScreen title="Pick three vibes" note="They blend into an aura that is only yours."
      action={
        <MainAction title="Continue" missing={left > 0 ? `${draft.tags.length} of 3 picked. Pick ${left} more.` : null} error={error} busy={busy}
          onPress={() => save(() => api.updateProfile({ vibe_tags: draft.tags }))} />
      }>
      <Aura tags={draft.tags} seed={me.id} style={{ width: 144, height: 144, borderRadius: 72, alignSelf: 'center' }} />
      <TagPicker tags={draft.tags} onChange={(tags) => edit({ tags })} />
    </StepScreen>
  );
}

export function IntentStep({ me, draft, edit, saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  return (
    <StepScreen title="What are you open to?" note="Only people you match with see this."
      action={
        <MainAction title="Continue" missing={draft.intent ? null : 'Choose one. You can change it later.'} error={error} busy={busy}
          onPress={() => save(() => api.updateProfile({ intent: draft.intent! }))} />
      }>
      <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Aura tags={draft.tags} seed={me.id} style={{ width: 160, height: 160, borderRadius: 80 }} />
      </View>
      <IntentPicker intent={draft.intent} onChange={(intent) => edit({ intent })} />
    </StepScreen>
  );
}

export function TermsStep({ saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  const guidelines = LEGAL_DOCS.find((d) => d.slug === 'guidelines')!;
  return (
    <StepScreen title="Before you join in" note="These are our Community Guidelines."
      action={
        <MainAction title="I agree" error={error} busy={busy}
          onPress={() => save(async () => {
            const accepted = await api.acceptTerms(TERMS_VERSION);
            return accepted.ok ? api.completeOnboarding() : accepted;
          })}>
          <T variant="small" center>You also accept the documents below.</T>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.lg, marginTop: -space.sm }}>
            <TextLink title="Terms" onPress={() => router.push('/legal/terms')} />
            <TextLink title="Privacy Policy" onPress={() => router.push('/legal/privacy')} />
          </View>
        </MainAction>
      }>
      {guidelines.sections.map((s) => (
        <View key={s.heading} style={{ gap: space.xs }}>
          <T variant="strong">{s.heading}</T>
          {s.body.map((line) => s.body.length === 1 ? <T key={line} tone="muted">{line}</T> : (
            <View key={line} style={{ flexDirection: 'row', gap: space.sm }}>
              <T tone="muted" aria-hidden>•</T>
              <T tone="muted" style={{ flex: 1 }}>{line}</T>
            </View>
          ))}
        </View>
      ))}
    </StepScreen>
  );
}
