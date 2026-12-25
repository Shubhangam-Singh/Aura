import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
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

/** Actions go in `footer`, within thumb reach. */
export function Screen({
  children,
  footer,
  scroll = true,
  bare,
  edges = ['top', 'bottom'],
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** The footer brings its own spacing, like the send bar. */
  bare?: boolean;
  edges?: Edge[];
}) {
  // A line above the footer only when there is more to scroll to, so nothing looks cut off by accident.
  const [content, setContent] = useState(0);
  const [room, setRoom] = useState(0);
  const more = scroll && content > room + 1;
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <OfflineBanner />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
            onContentSizeChange={(_, h) => setContent(h)} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
            {children}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
        {footer ? <View style={bare ? null : [styles.footer, more && styles.more]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, width: '100%', maxWidth: 560, alignSelf: 'center' },
  fill: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg, flexGrow: 1 },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.lg, gap: space.sm },
  more: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.md },
  offline: { backgroundColor: color.marigold, padding: space.sm },
});
