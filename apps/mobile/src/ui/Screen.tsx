import { useEffect, useId, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useNetworkState } from 'expo-network';
import { Glow } from './Glow';
import { T } from './Text';
import { color, gutter, space } from './theme';

export function OfflineBanner() {
  const net = useNetworkState();
  if (net.isConnected !== false) return null;
  return (
    <View style={styles.offline} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <T variant="small" tone="ink" center>
        You are offline. Showing what was last loaded.
      </T>
    </View>
  );
}

const FADE = 28;

/** The list melts into the background above the footer, so a cut line reads as "there is more". */
function MoreBelow() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={styles.fade} pointerEvents="none">
      <Svg width="100%" height={FADE}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.ink} stopOpacity="0" />
            <Stop offset="1" stopColor={color.ink} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={FADE} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Actions go in `footer`, within thumb reach. */
export function Screen({
  children,
  footer,
  scroll = true,
  toEnd,
  bare,
  glow,
  edges = ['top', 'bottom'],
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** Turning true scrolls down, when an answer opens a question that may be below. */
  toEnd?: boolean;
  /** The footer brings its own spacing, like the send bar. */
  bare?: boolean;
  /** Whose light falls on the top of the screen, and how far down. */
  glow?: { tags: readonly string[]; seed: string; height?: number; strength?: number };
  edges?: Edge[];
}) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [content, setContent] = useState(0);
  const [room, setRoom] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  // The light belongs to the top of the page, so it leaves with it instead of shining through what comes after.
  const scrolled = useSharedValue(0);
  const withPage = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.max(0, scrolled.value) }] }));
  useEffect(() => {
    if (toEnd) list.current?.scrollToEnd({ animated: true });
  }, [toEnd]);
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {glow ? <Animated.View style={[styles.glow, withPage]} pointerEvents="none"><Glow {...glow} /></Animated.View> : null}
      <OfflineBanner />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? (
          <View style={styles.fill}>
            <ScrollView ref={list} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEventThrottle={glow ? 16 : 64}
              onContentSizeChange={(_, h) => setContent(h)} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
              onScroll={({ nativeEvent: n }) => {
                scrolled.value = n.contentOffset.y;
                setAtEnd(n.contentOffset.y + n.layoutMeasurement.height > n.contentSize.height - 8);
              }}>
              {children}
            </ScrollView>
            {footer && content > room + 8 && !atEnd ? <MoreBelow /> : null}
          </View>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
        {footer ? <View style={bare ? null : styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, width: '100%', maxWidth: 560, alignSelf: 'center' },
  glow: { position: 'absolute', left: 0, right: 0, top: 0 },
  fill: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg, flexGrow: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.lg, gap: space.sm },
  offline: { backgroundColor: color.marigold, padding: space.sm },
});
