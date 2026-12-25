import { useMemo, useState } from 'react';
import { useMe } from '../../lib/queries';
import { Loading, Screen } from '../../ui';
import { BirthDateStep, IntentStep, NameStep, PreferencesStep, TagsStep, TermsStep } from './BasicSteps';
import { PhotosStep } from './PhotosStep';
import { SelfieStep } from './SelfieStep';
import { nextStep, stepAfter, stepBefore, stepShown, type Step } from './steps';
import { StepNav } from './StepScreen';
import type { Draft } from './types';

export function Onboarding() {
  const me = useMe();
  const [photosConfirmed, setPhotosConfirmed] = useState(false);
  const [lookingAt, setLookingAt] = useState<Step | null>(null);
  const [draft, setDraft] = useState<Draft>(() => ({
    day: '', month: '', year: '',
    name: me.data?.first_name ?? '',
    gender: me.data?.gender ?? null,
    showMe: me.data?.show_me ?? [],
    tags: me.data?.vibe_tags ?? [],
    intent: me.data?.intent ?? null,
  }));

  const furthest = me.data ? nextStep(me.data, photosConfirmed) : 'birth_date';
  const step = stepShown(furthest, lookingAt);
  const nav = useMemo(() => {
    const previous = stepBefore(step);
    return { step, back: previous ? () => setLookingAt(previous) : null };
  }, [step]);

  if (!me.data) {
    return (
      <Screen>
        <Loading label="Opening your profile" />
      </Screen>
    );
  }
  const saved = async () => {
    await me.refetch();
    setLookingAt((at) => (at ? stepAfter(at) : null));
  };
  const props = { me: me.data, draft, edit: (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch })), saved };

  return (
    <StepNav.Provider value={nav}>
      {step === 'birth_date' ? <BirthDateStep {...props} /> : null}
      {step === 'name' ? <NameStep {...props} /> : null}
      {step === 'preferences' ? <PreferencesStep {...props} /> : null}
      {step === 'photos' ? (
        <PhotosStep {...props} onChange={() => void me.refetch()}
          saved={async () => { setPhotosConfirmed(true); setLookingAt((at) => (at ? stepAfter(at) : null)); }} />
      ) : null}
      {step === 'tags' ? <TagsStep {...props} /> : null}
      {step === 'intent' ? <IntentStep {...props} /> : null}
      {step === 'selfie' ? <SelfieStep me={me.data} saved={saved} /> : null}
      {step === 'terms' ? <TermsStep {...props} /> : null}
    </StepNav.Provider>
  );
}
