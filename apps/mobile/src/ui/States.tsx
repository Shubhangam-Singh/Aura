import { StyleSheet, View } from 'react-native';
import { errorMessage, type IconName } from '@aura/shared';
import { OfflineError } from '../lib/api';
import { Button } from './Button';
import { Icon } from './Icon';
import { Spinner } from './Spinner';
import { T } from './Text';
import { color, radius, space } from './theme';

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.box} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <Spinner tint={color.marigold} large />
      <T variant="small" center>{label}</T>
    </View>
  );
}

/** Nothing to show, said on purpose: what this is, why it is empty, and one thing to do if there is one. */
export function Empty({ icon, title, body, action, onAction }: { icon?: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.box}>
      {icon ? <View style={styles.icon}><Icon name={icon} size={28} tint={color.marigold} /></View> : null}
      <T variant="heading" center>{title}</T>
      <T tone="muted" center style={{ maxWidth: 320 }}>{body}</T>
      {action && onAction ? <Button title={action} kind="secondary" onPress={onAction} style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

export function ErrorState({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  const offline = error instanceof OfflineError;
  return (
    <Empty icon={offline ? 'offline' : 'alert'} title={offline ? 'No connection' : `Could not load ${what}`}
      body={offline ? errorMessage('offline') : 'The problem is on our side. Wait a moment and try again.'} action="Try again" onAction={onRetry} />
  );
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: space.xl },
  icon: { width: 64, height: 64, borderRadius: radius.pill, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
});
