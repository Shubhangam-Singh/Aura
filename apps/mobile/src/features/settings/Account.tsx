import { useState } from 'react';
import { Linking } from 'react-native';
import { errorMessage, IDENTITY } from '@aura/shared';
import { useApi } from '../../lib/context';
import { useMe } from '../../lib/queries';
import { Button, Confirm, Screen, T } from '../../ui';
import { useAction } from '../common/useAction';

/** For people who cannot use the app: under 18, suspended or banned. They can still leave. */
export function Account() {
  const api = useApi();
  const me = useMe();
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run } = useAction();
  if (!me.data) return null;
  const underage = me.data.underage;
  return (
    <Screen
      footer={
        <>
          {error ? <T tone="danger">{error}</T> : null}
          {underage ? null : (
            <Button title="Appeal by email" onPress={() => void Linking.openURL(`mailto:${IDENTITY.supportEmail}`)} />
          )}
          <Button title="Delete my account" kind="danger" onPress={() => setConfirm(true)} />
          <Button title="Sign out" kind="quiet" onPress={() => void run(() => api.signOut())} />
        </>
      }
    >
      <T variant="title">{underage ? 'Sorry, not yet' : me.data.state === 'banned' ? 'Account banned' : 'Account suspended'}</T>
      <T>
        {underage
          ? errorMessage('underage')
          : `A moderator reviewed your account. You can appeal by writing to ${IDENTITY.supportEmail}.`}
      </T>
      <Confirm visible={confirm} title="Delete your account?" body="This removes your data at once and cannot be undone."
        action="Delete" busy={busy} error={error} onClose={() => setConfirm(false)} onConfirm={() => void run(() => api.deleteAccount())} />
    </Screen>
  );
}
