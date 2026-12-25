import { useEffect, useRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import { T } from './Text';
import { color, space } from './theme';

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
  toEnd,
  edges = ['top', 'bottom'],
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  toEnd?: boolean;
  edges?: Edge[];
}) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (toEnd) list.current?.scrollToEnd({ animated: true });
  }, [toEnd]);
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <OfflineBanner />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? (
          <ScrollView ref={list} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink, width: '100%', maxWidth: 560, alignSelf: 'center' },
  fill: { flex: 1 },
  content: { padding: space.xl, gap: space.lg, flexGrow: 1 },
  footer: { paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.sm },
  offline: { backgroundColor: color.marigold, padding: space.sm },
});
