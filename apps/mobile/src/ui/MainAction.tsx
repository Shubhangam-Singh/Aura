import { View } from 'react-native';
import { Button } from './Button';
import { T } from './Text';
import { space } from './theme';

/**
 * The one main button of a screen, and the only rule for it: it is dimmed until the step is complete,
 * and the line above always says exactly what is still missing. An error takes that line's place.
 * It is the lowest thing on the screen, so it sits at the same height everywhere.
 */
export function MainAction({ title, missing, error, busy, onPress, children }: {
  title: string;
  missing?: string | null;
  error?: string | null;
  busy?: boolean;
  onPress: () => void;
  /** Quieter choices, shown above the main button. */
  children?: React.ReactNode;
}) {
  return (
    <View style={{ gap: space.sm }}>
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite" center>{error}</T>
      ) : missing ? (
        <T variant="small" center>{missing}</T>
      ) : null}
      {children}
      <Button title={title} busy={busy} disabled={!!missing} accessibilityHint={missing ?? undefined} onPress={onPress} />
    </View>
  );
}
