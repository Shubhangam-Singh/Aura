import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { TOP_LIGHT, color, IconButton, radius, Screen, space, T } from '../../ui';
import { StepMenu } from './StepMenu';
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
    <Screen glow={TOP_LIGHT} footer={action} toEnd={toEnd}>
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 48 }}>
      {back ? <IconButton icon="back" label="Back" onPress={back} style={{ marginLeft: -space.md }} /> : <View style={{ width: 36 }} />}
      <View style={{ flex: 1, flexDirection: 'row', gap: space.xs }} accessibilityRole="progressbar"
        accessibilityLabel={`Step ${at + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= at ? color.marigold : 'rgba(244,237,228,0.22)' }} />
        ))}
      </View>
      <StepMenu />
    </View>
  );
}
