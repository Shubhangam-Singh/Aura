import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { useApi } from '../../lib/context';
import { Button, color, Confirm, IconButton, radius, Screen, Sheet, space, T } from '../../ui';
import { useAction } from '../common/useAction';
import { STEPS, type Step } from './steps';

export const StepNav = createContext<{ step: Step; back: (() => void) | null } | null>(null);

/** Back, progress and a quiet menu on top; the content; the main action at the bottom. */
export function StepScreen({ title, note, action, children, toEnd, nav }: {
  title: string;
  note?: string;
  action: ReactNode;
  children?: ReactNode;
  /** Turning true scrolls down, when an answer opens a question that may be below. */
  toEnd?: boolean;
  /** Replaces the onboarding bar when a step is reused elsewhere (a new selfie). */
  nav?: ReactNode;
}) {
  return (
    <Screen footer={action} toEnd={toEnd}>
      {nav ?? <StepBar />}
      <View style={{ gap: space.xs }}>
        <T variant="title">{title}</T>
        {note ? <T tone="muted">{note}</T> : null}
      </View>
      {children}
    </Screen>
  );
}

function StepBar() {
  const nav = useContext(StepNav)!;
  const api = useApi();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run } = useAction();
  const at = STEPS.indexOf(nav.step);
  const { back } = nav;

  // Android's own Back button does the same as ours.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!back) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [back]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: -space.md, minHeight: 48 }}>
      {back ? <IconButton icon="back" label="Back" onPress={back} style={{ marginLeft: -space.md }} /> : <View style={{ width: 36 }} />}
      <View style={{ flex: 1, flexDirection: 'row', gap: space.xs }} accessibilityRole="progressbar"
        accessibilityLabel={`Step ${at + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= at ? color.marigold : color.line }} />
        ))}
      </View>
      <IconButton icon="menu" label="More" onPress={() => setMenu(true)} style={{ marginRight: -space.md }} />
      <Sheet visible={menu} title="Finish later?" onClose={() => setMenu(false)}>
        <T tone="muted">Your progress is saved. Sign in with the same email to carry on.</T>
        {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
        <Button title="Sign out" kind="secondary" busy={busy} onPress={() => void run(() => api.signOut())} />
        <Button title="Delete my account" kind="quiet" disabled={busy} onPress={() => { setMenu(false); setConfirm(true); }} />
      </Sheet>
      <Confirm visible={confirm} title="Delete your account?" body="Everything you have entered is removed at once. This cannot be undone."
        action="Delete everything" busy={busy} error={error} onClose={() => setConfirm(false)} onConfirm={() => void run(() => api.deleteAccount())} />
    </View>
  );
}
