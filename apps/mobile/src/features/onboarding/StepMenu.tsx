import { useState } from 'react';
import { useApi } from '../../lib/context';
import { Confirm, IconButton, Row, Section, Sheet, space, T } from '../../ui';
import { useAction } from '../common/useAction';

/** Signing out and deleting stay possible in every step, without being in the way. */
export function StepMenu() {
  const api = useApi();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <>
      <IconButton icon="menu" label="More" onPress={() => setMenu(true)} style={{ marginRight: -space.md }} />
      <Sheet visible={menu} title="Finish later?" onClose={() => setMenu(false)}>
        <T tone="muted">Your progress is saved. Sign in with the same email to carry on.</T>
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
        <Section>
          <Row icon="leave" label="Sign out" right={null} disabled={busy} onPress={() => void run(() => api.signOut())} />
          <Row icon="trash" label="Delete my account" danger disabled={busy} onPress={() => { setMenu(false); setConfirm(true); }} />
        </Section>
      </Sheet>
      <Confirm visible={confirm} title="Delete your account?" body="Everything you have entered is removed at once. This cannot be undone."
        action="Delete everything" busy={busy} error={error} onClose={() => setConfirm(false)} onConfirm={() => void run(() => api.deleteAccount())} />
    </>
  );
}
