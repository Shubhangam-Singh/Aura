import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { errorMessage } from '@aura/shared';
import { OfflineError } from '../lib/api';
import { Button } from './Button';
import { T } from './Text';
import { color, space } from './theme';

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.box} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={color.marigold} size="large" />
      <T variant="small" center>{label}</T>
    </View>
  );
}

export function Empty({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.box}>
      <T variant="heading" center>{title}</T>
      <T tone="muted" center>{body}</T>
      {action && onAction ? <Button title={action} kind="secondary" onPress={onAction} /> : null}
    </View>
  );
}

export function ErrorState({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  const offline = error instanceof OfflineError;
  return (
    <Empty
      title={offline ? 'No connection' : `Could not load ${what}`}
      body={offline ? errorMessage('offline') : 'Something went wrong on our side. Try again in a moment.'}
      action="Try again"
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
});
