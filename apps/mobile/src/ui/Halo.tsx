import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Aura } from './Aura';
import { color } from './theme';

/** Something round inside a ring of aura: a portrait on Home and Me, a sign on an empty screen. `waves` go out from it while waiting. */
export function Halo({ tags, seed, size, ring = Math.round(size * 0.16), waves, children }: {
  tags: readonly string[];
  seed: string;
  size: number;
  ring?: number;
  waves?: boolean;
  children: ReactNode;
}) {
  const inner = size - ring * 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {waves ? [0, 0.5].map((at) => <Wave key={at} at={at} size={size} />) : null}
      <Aura tags={tags} seed={seed} style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2 }} />
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: 'hidden', backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}

const WAVE_MS = 3600;

function Wave({ at, size }: { at: number; size: number }) {
  const reduce = useReducedMotion();
  const time = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    time.value = withRepeat(withTiming(1, { duration: WAVE_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(time);
  }, [reduce, time]);
  const style = useAnimatedStyle(() => {
    // Without motion the two rings simply stand around the picture.
    const t = reduce ? 0.3 + at * 0.6 : (time.value + at) % 1;
    return { opacity: 0.55 * (1 - t), transform: [{ scale: 1 + t * 0.55 }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.wave, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

const styles = StyleSheet.create({ wave: { position: 'absolute', borderWidth: 1.5, borderColor: color.marigold } });
