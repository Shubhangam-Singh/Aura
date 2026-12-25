import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ageOn, LEGAL_DOCS, nameSchema, parseBirthDate, TERMS_VERSION } from '@aura/shared';
import type { Result } from '../../lib/api';
import { useApi } from '../../lib/context';
import { Aura, Button, color, Field, Icon, MainAction, radius, space, T } from '../../ui';
import type { InputRef } from '../../ui/Field';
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
  const change = (patch: Partial<StepProps['draft']>) => { setConfirming(false); setError(null); edit(patch); };

  function next() {
    // It cannot be edited later, so ask once, with the age spelled out.
    if (!confirming) return setConfirming(true);
    void run(async () => {
      const result = await api.setBirthDate(date!);
      await saved(); // an under-18 answer changes the whole screen, so reload either way
      return result;
    });
  }

  return (
    <StepScreen title="When were you born?" note="For adults only. Others just see your age."
      action={<MainAction title={confirming ? `Yes, I am ${ageOn(date!)}` : 'Continue'} missing={missing} error={error} busy={busy} onPress={next} />}>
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
      {confirming ? (
        <View style={{ gap: space.xs, backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg }} accessibilityLiveRegion="polite">
          <T variant="heading">{`You are ${ageOn(date!)}. Is that right?`}</T>
          <T tone="muted">After this, your date of birth is locked.</T>
        </View>
      ) : null}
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
    <StepScreen title="Your first name" note={locked ? undefined : 'Your real one. It locks with your selfie.'}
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
    <StepScreen title="Who you want to see" note="This is private. It only decides who appears, and nobody is ever told."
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
    <StepScreen title="Pick three vibes" note="They make your aura: a colour field nobody else has."
      action={
        <MainAction title="Continue" missing={left > 0 ? `${draft.tags.length} of 3 picked. Pick ${left} more.` : null} error={error} busy={busy}
          onPress={() => save(() => api.updateProfile({ vibe_tags: draft.tags }))} />
      }>
      <Aura tags={draft.tags} seed={me.id} style={{ width: 144, height: 144, borderRadius: 72, alignSelf: 'center' }} />
      <TagPicker tags={draft.tags} onChange={(tags) => edit({ tags })} />
    </StepScreen>
  );
}

export function IntentStep({ draft, edit, saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  return (
    <StepScreen title="What are you open to?" note="Only people you match with see this."
      action={
        <MainAction title="Continue" missing={draft.intent ? null : 'Choose one. You can change it later.'} error={error} busy={busy}
          onPress={() => save(() => api.updateProfile({ intent: draft.intent! }))} />
      }>
      <IntentPicker intent={draft.intent} onChange={(intent) => edit({ intent })} />
    </StepScreen>
  );
}

export function TermsStep({ saved }: StepProps) {
  const api = useApi();
  const { busy, error, save } = useSave(saved);
  const guidelines = LEGAL_DOCS.find((d) => d.slug === 'guidelines')!;
  return (
    <StepScreen title="Before you join in"
      action={
        <MainAction title="I agree" error={error} busy={busy}
          onPress={() => save(async () => {
            const accepted = await api.acceptTerms(TERMS_VERSION);
            return accepted.ok ? api.completeOnboarding() : accepted;
          })} />
      }>
      {guidelines.sections.map((s) => (
        <View key={s.heading} style={{ gap: space.xs }}>
          <T variant="strong">{s.heading}</T>
          {s.body.map((line) => <T key={line} tone="muted">{line}</T>)}
        </View>
      ))}
      <View style={{ gap: space.sm }}>
        <Button title="Read the Terms" kind="secondary" onPress={() => router.push('/legal/terms')} />
        <Button title="Read the Privacy Policy" kind="secondary" onPress={() => router.push('/legal/privacy')} />
      </View>
    </StepScreen>
  );
}
