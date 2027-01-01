import { useEffect, useId, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { auraBlobs } from '@aura/shared';
import { coverSide } from './geometry';
import { color } from './theme';

/** A person's colour field. Static by default; `animated` only on the welcome screen and an open profile, and only while they are in front. */
export function Aura({
  tags,
  seed,
  animated,
  light,
  style,
}: {
  tags: readonly string[];
  seed: string;
  animated?: boolean;
  /** Only the colours, on nothing, for blending two together. */
  light?: boolean;
  style?: ViewStyle;
}) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useSharedValue(0);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const moving = !!animated && !reduce;
  useEffect(() => {
    if (!moving) return;
    turn.value = withRepeat(withTiming(1, { duration: 14000, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [moving, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));

  const art = (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        {auraBlobs(tags, seed).map((b, i) => (
          <RadialGradient key={i} id={`${uid}-${i}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={b.color} stopOpacity="0.95" />
            <Stop offset="0.55" stopColor={b.color} stopOpacity="0.45" />
            <Stop offset="1" stopColor={b.color} stopOpacity="0" />
          </RadialGradient>
        ))}
      </Defs>
      {light ? null : <Rect width="100" height="100" fill={color.surface} />}
      {auraBlobs(tags, seed).map((b, i) => (
        <Circle key={i} cx={b.x * 100} cy={b.y * 100} r={b.r * 80} fill={`url(#${uid}-${i})`} />
      ))}
    </Svg>
  );

  const side = box ? coverSide(box.width, box.height) : 0;
  return (
    <View style={[styles.box, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      onLayout={moving ? (e) => setBox(e.nativeEvent.layout) : undefined}>
      {moving && box ? (
        // A square as wide as the diagonal covers every corner at every angle.
        <Animated.View style={[{ position: 'absolute', width: side, height: side, left: (box.width - side) / 2, top: (box.height - side) / 2 }, spin]}>
          {art}
        </Animated.View>
      ) : (
        art
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
