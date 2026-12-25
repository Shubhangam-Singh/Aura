import { useMe } from '../../lib/queries';
import { Loading, Screen } from '../../ui';
import { goBack, Header } from '../common/Header';
import { SelfieStep } from '../onboarding/SelfieStep';

export function SelfieAgain() {
  const me = useMe();
  if (!me.data) {
    return (
      <Screen>
        <Loading label="Opening the camera" />
      </Screen>
    );
  }
  return <SelfieStep me={me.data} nav={<Header title="New selfie" />} saved={() => me.refetch().then(goBack)} />;
}
