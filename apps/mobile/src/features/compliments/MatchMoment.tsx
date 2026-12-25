import { useCallback, useEffect, useRef } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useMatches, useMe } from '../../lib/queries';
import { Aura, color, MATCH_OVERLAP, matchCircle, space, T } from '../../ui';

/** Under two seconds, tap to skip. Both auras meet and blend. */
export function MatchMoment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const matches = useMatches();
  const other = matches.data?.find((m) => m.match_id === id);
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const left = useRef(false);

  const go = useCallback(() => {
    if (left.current) return;
    left.current = true;
    router.replace(`/chat/${id}`);
  }, [id]);
  useEffect(() => {
    const t = setTimeout(go, 1800);
    return () => clearTimeout(t);
  }, [go]);

  const size = matchCircle(width);
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel="You matched. Open the chat."
      style={{ flex: 1, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', gap: space.xl }}>
      <Animated.View entering={reduce ? undefined : ZoomIn.duration(600)} style={{ flexDirection: 'row' }}>
        <Aura tags={me.data?.vibe_tags ?? []} seed={me.data?.id ?? 'me'} animated style={circle} />
        <View style={{ marginLeft: -size * MATCH_OVERLAP, opacity: 0.85 }}>
          <Aura tags={other?.vibe_tags ?? []} seed={other?.other_id ?? id} animated style={circle} />
        </View>
      </Animated.View>
      <T variant="title" center>{other ? `You and ${other.first_name}` : 'It’s mutual'}</T>
      <T variant="small">Tap to say hi</T>
    </Pressable>
  );
}
