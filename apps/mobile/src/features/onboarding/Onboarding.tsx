import { useState } from 'react';
import { View } from 'react-native';
import { useApi } from '../../lib/context';
import { useMe } from '../../lib/queries';
import { Button, color, radius, space } from '../../ui';
import { useAction } from '../common/useAction';
import { nextStep, STEPS } from './steps';
import { BirthDateStep, IntentStep, NameStep, PreferencesStep, TagsStep, TermsStep } from './BasicSteps';
import { PhotosStep } from './PhotosStep';
import { SelfieStep } from './SelfieStep';

export function Onboarding() {
  const api = useApi();
  const me = useMe();
  const [photosConfirmed, setPhotosConfirmed] = useState(false);
  const leaving = useAction();
  if (!me.data) return null;
  const step = nextStep(me.data, photosConfirmed);
  const done = () => void me.refetch();

  const progress = (
    <View
      style={{ flexDirection: 'row', gap: space.xs }}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}
    >
      {STEPS.map((s, i) => (
        <View key={s} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= STEPS.indexOf(step) ? color.marigold : color.line }} />
      ))}
    </View>
  );
  const signOut = <Button title="Sign out" kind="quiet" busy={leaving.busy} onPress={() => void leaving.run(() => api.signOut())} />;
  const props = { me: me.data, done, progress, signOut };

  switch (step) {
    case 'birth_date': return <BirthDateStep {...props} />;
    case 'name': return <NameStep {...props} />;
    case 'preferences': return <PreferencesStep {...props} />;
    case 'photos': return <PhotosStep {...props} onContinue={() => setPhotosConfirmed(true)} />;
    case 'tags': return <TagsStep {...props} />;
    case 'intent': return <IntentStep {...props} />;
    case 'selfie': return <SelfieStep {...props} />;
    case 'terms': return <TermsStep {...props} />;
  }
}
