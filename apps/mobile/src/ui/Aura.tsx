import { useEffect, useId } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { auraBlobs } from '@aura/shared';
import { color } from './theme';

/** A person's colour field. Static by default; `animated` only on an open profile and the match moment. */
export function Aura({
  tags,
  seed,
  animated,
  style,
}: {
  tags: readonly string[];
  seed: string;
  animated?: boolean;
  style?: ViewStyle;
}) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useSharedValue(0);
  useEffect(() => {
    if (animated && !reduce) turn.value = withRepeat(withTiming(1, { duration: 14000, easing: Easing.linear }), -1);
  }, [animated, reduce, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }, { scale: 1.45 }] }));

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
      <Rect width="100" height="100" fill={color.surface} />
      {auraBlobs(tags, seed).map((b, i) => (
        <Circle key={i} cx={b.x * 100} cy={b.y * 100} r={b.r * 80} fill={`url(#${uid}-${i})`} />
      ))}
    </Svg>
  );

  return (
    <View style={[styles.box, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {animated && !reduce ? <Animated.View style={[StyleSheet.absoluteFill, spin]}>{art}</Animated.View> : art}
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
