import { useRef, type ReactNode } from 'react';
import { Animated as RNAnimated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoLabel } from '../demo/DemoLabel';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { T } from './Text';
import { color, gutter, radius, space } from './theme';

const CLOSE_AFTER = 80;

/** Closes by swiping the top part down, tapping outside, the X, and Android Back. */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const drag = useRef(new RNAnimated.Value(0)).current;
  const close = useRef(onClose);
  close.current = onClose;
  const settle = () => RNAnimated.timing(drag, { toValue: 0, duration: 150, useNativeDriver: true }).start();
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > CLOSE_AFTER || g.vy > 0.8) {
          drag.setValue(0);
          close.current();
        } else settle();
      },
      onPanResponderTerminate: settle,
    }),
  ).current;

  if (!visible) return null;
  return (
    <Modal accessibilityLabel={title} aria-label={title} transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.shade} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      <View style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
      <RNAnimated.View accessibilityViewIsModal
        style={[styles.sheet, { transform: [{ translateY: drag }] }]}>
        <View {...pan.panHandlers} style={styles.top}>
          <View style={styles.handle} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T variant="heading" style={{ flex: 1 }}>{title}</T>
            <IconButton icon="close" label={`Close ${title}`} onPress={onClose} style={{ marginRight: -space.md }} />
          </View>
        </View>
        {/* The space below belongs to what scrolls, so nothing is cut off above an empty strip. */}
        <ScrollView contentContainerStyle={{ gap: space.md, paddingBottom: insets.bottom + space.xl }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </RNAnimated.View>
      </View>
      {/* A sheet is a window of its own on a phone, above the label of the screen. */}
      <DemoLabel />
    </Modal>
  );
}

/** Our own confirm, because Alert does nothing on the web. */
export function Confirm({ visible, title, body, action, busy, error, onConfirm, onClose }: {
  visible: boolean;
  title: string;
  body: string;
  action: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <T tone="muted">{body}</T>
      {error ? <T tone="danger" accessibilityRole="alert">{error}</T> : null}
      <Button title={action} kind="danger" busy={busy} onPress={onConfirm} />
      <Button title="Cancel" kind="secondary" disabled={busy} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Behind the whole sheet, so nothing bright shows beside its corners or under it while dragging.
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: color.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    paddingHorizontal: gutter, maxHeight: '85%', width: '100%', maxWidth: 560, alignSelf: 'center',
  },
  top: { paddingTop: space.sm, paddingBottom: space.sm },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: color.muted, alignSelf: 'center', marginBottom: space.xs },
});
