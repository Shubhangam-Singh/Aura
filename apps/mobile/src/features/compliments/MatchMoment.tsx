import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { success } from '../../lib/haptics';
import { useMatches, useMe } from '../../lib/queries';
import { Aura, color, gutter, matchCircle, space, T } from '../../ui';

const SHOWN_FOR = 1800;

/** Under two seconds, tap to skip. Two auras come together and become one. */
export function MatchMoment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const matches = useMatches();
  const other = matches.data?.find((m) => m.match_id === id);
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const size = Math.min(matchCircle(width) * 1.25, 240);
  const together = useSharedValue(reduce ? 1 : 0);
  const left = useRef(false);

  const go = useCallback(() => {
    if (left.current) return;
    left.current = true;
    router.replace(`/chat/${id}`);
  }, [id]);
  useEffect(() => {
    success();
    if (!reduce) together.value = withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) });
    const t = setTimeout(go, SHOWN_FOR);
    return () => clearTimeout(t);
  }, [go, reduce, together]);

  // They start side by side inside the margins, then share one place. "Screen" adds their light, so colours mix.
  const reach = (width - gutter * 2 - size) / 2;
  const mine = useAnimatedStyle(() => ({ transform: [{ translateX: -reach * (1 - together.value) }] }));
  const theirs = useAnimatedStyle(() => ({ transform: [{ translateX: reach * (1 - together.value) }] }));
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={`${other ? `You and ${other.first_name}` : 'It’s mutual'}. You both said yes to a chat. Open it.`} style={styles.root}>
      <View style={{ width: size, height: size, isolation: 'isolate' }}>
        <Animated.View style={[StyleSheet.absoluteFill, mine]}>
          <Aura tags={me.data?.vibe_tags ?? []} seed={me.data?.id ?? 'me'} light style={circle} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { mixBlendMode: 'screen' }, theirs]}>
          <Aura tags={other?.vibe_tags ?? []} seed={other?.other_id ?? id} light style={circle} />
        </Animated.View>
      </View>
      <Animated.View entering={reduce ? undefined : FadeIn.delay(450).duration(220)} style={{ gap: space.sm, paddingHorizontal: gutter }}>
        <T variant="title" center>{other ? `You and ${other.first_name}` : 'It’s mutual'}</T>
        <T tone="muted" center>You both said yes to a chat.</T>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', gap: space.xxl },
});
