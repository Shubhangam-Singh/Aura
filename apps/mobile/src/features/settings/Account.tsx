import { useState } from 'react';
import { Linking, View } from 'react-native';
import { IDENTITY } from '@aura/shared';
import { useApi } from '../../lib/context';
import { useMe } from '../../lib/queries';
import { color, Confirm, Icon, Loading, MainAction, Row, Screen, Section, space, T } from '../../ui';
import { useAction } from '../common/useAction';
import { useDownload } from './useDownload';

/** For people who cannot use the app: under 18, suspended or banned. They can still take their data and leave. */
export function Account() {
  const api = useApi();
  const me = useMe();
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run } = useAction();
  const { download, saving, failed } = useDownload();
  if (!me.data) {
    return (
      <Screen>
        <Loading label="Opening your account" />
      </Screen>
    );
  }
  const underage = me.data.underage;
  return (
    <Screen
      footer={
        underage ? (
          <MainAction title="Sign out" error={error ?? failed} busy={busy} onPress={() => void run(() => api.signOut())} />
        ) : (
          <MainAction title="Appeal by email" error={error ?? failed} onPress={() => void Linking.openURL(`mailto:${IDENTITY.supportEmail}?subject=Appeal`)} />
        )
      }
    >
      <View style={{ flexGrow: 1, justifyContent: 'center', gap: space.md }}>
        <Icon name={underage ? 'calendar' : 'alert'} size={40} tint={underage ? color.marigold : color.danger} />
        <T variant="title">{underage ? 'See you when you are 18' : me.data.state === 'banned' ? 'Your account is banned' : 'Your account is suspended'}</T>
        <T tone="muted">
          {underage
            ? 'This app is only for adults. We did not keep the date you entered.'
            : `A person reviewed your account and decided this. If you think it is wrong, write to ${IDENTITY.supportEmail} and someone will look again.`}
        </T>
      </View>
      <Section>
        <Row icon="download" label="Download my data" value={saving ? 'Preparing…' : undefined} disabled={saving} onPress={() => void download()} />
        {underage ? null : <Row icon="leave" label="Sign out" disabled={busy} onPress={() => void run(() => api.signOut())} />}
        <Row icon="trash" label="Delete my account" danger onPress={() => setConfirm(true)} />
      </Section>
      <Confirm visible={confirm} title="Delete your account?" body="This removes your data at once and cannot be undone."
        action="Delete everything" busy={busy} error={error} onClose={() => setConfirm(false)} onConfirm={() => void run(() => api.deleteAccount())} />
    </Screen>
  );
}
