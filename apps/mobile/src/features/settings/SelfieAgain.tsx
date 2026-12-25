import { useMe } from '../../lib/queries';
import { Button, Loading, Screen } from '../../ui';
import { goBack, Header } from '../common/Header';
import { SelfieStep } from '../onboarding/SelfieStep';

export function SelfieAgain() {
  const me = useMe();
  if (!me.data) {
    return (
      <Screen>
        <Loading label="Loading" />
      </Screen>
    );
  }
  return (
    <SelfieStep me={me.data} progress={<Header title="New selfie" />} signOut={<Button title="Not now" kind="quiet" onPress={goBack} />}
      done={() => void me.refetch().then(goBack)} />
  );
}
