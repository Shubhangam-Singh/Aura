import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { color, radius, space } from './theme';

/** One soft block that stands where content will be. */
function Bone({ style }: { style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const glow = useSharedValue(0.55);
  useEffect(() => {
    if (reduce) return;
    glow.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
    return () => cancelAnimation(glow);
  }, [reduce, glow]);
  const pulse = useAnimatedStyle(() => ({ opacity: glow.value }));
  return <Animated.View style={[styles.bone, style, pulse]} />;
}

const Wait = ({ label, children, style }: { label: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={style}>{children}</View>
);

export const GridSkeleton = () => (
  <Wait label="Finding people" style={styles.grid}>
    {[0, 1].map((row) => (
      <View key={row} style={styles.pair}>
    {[0, 1].map((i) => (
      <View key={i} style={styles.card}>
        <Bone style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 0 }} />
        <View style={{ padding: space.md, gap: space.sm }}>
          <Bone style={{ height: 16, width: '65%' }} />
          <Bone style={{ height: 12, width: '90%' }} />
        </View>
      </View>
    ))}
      </View>
    ))}
  </Wait>
);

export const ListSkeleton = ({ label, rows = 3 }: { label: string; rows?: number }) => (
  <Wait label={label} style={{ gap: space.md }}>
    {Array.from({ length: rows }, (_, i) => (
      <View key={i} style={styles.line}>
        <Bone style={{ width: 52, height: 52, borderRadius: 26 }} />
        <View style={{ flex: 1, gap: space.sm }}>
          <Bone style={{ height: 16, width: '40%' }} />
          <Bone style={{ height: 12, width: '80%' }} />
        </View>
      </View>
    ))}
  </Wait>
);

export const HeaderSkeleton = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginLeft: -2 }} aria-hidden>
    <Bone style={{ width: 36, height: 36, borderRadius: 18 }} />
    <Bone style={{ width: 96, height: 18 }} />
  </View>
);

export const ChatSkeleton = () => (
  <Wait label="Opening chat" style={{ flex: 1, justifyContent: 'flex-end', gap: space.sm, padding: space.lg }}>
    {(['60%', '45%', '70%', '35%'] as const).map((width, i) => (
      <Bone key={i} style={{ width, height: 40, borderRadius: radius.md, alignSelf: i % 2 ? 'flex-end' : 'flex-start' }} />
    ))}
  </Wait>
);

const styles = StyleSheet.create({
  bone: { backgroundColor: color.raised, borderRadius: radius.sm },
  grid: { gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
  card: { flex: 1, backgroundColor: color.surface, borderRadius: radius.md, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg },
});
