import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Aura } from './Aura';

const FADE_MS = 400;

/** An aura that melts from one set of vibes into the next while someone is picking. */
export function AuraFade({ tags, seed, style }: { tags: readonly string[]; seed: string; style: ViewStyle }) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState(tags);
  const [before, setBefore] = useState(tags);
  const shown = useSharedValue(1);
  if (now.join() !== tags.join()) {
    setBefore(now);
    setNow(tags);
  }
  useEffect(() => {
    if (reduce) return;
    shown.value = 0;
    shown.value = withTiming(1, { duration: FADE_MS });
  }, [now, reduce, shown]);
  const fading = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <View style={[style, { overflow: 'hidden' }]}>
      <Aura tags={before} seed={seed} style={StyleSheet.absoluteFill as ViewStyle} />
      <Animated.View style={[StyleSheet.absoluteFill, fading]}>
        <Aura tags={now} seed={seed} style={StyleSheet.absoluteFill as ViewStyle} />
      </Animated.View>
    </View>
  );
}
