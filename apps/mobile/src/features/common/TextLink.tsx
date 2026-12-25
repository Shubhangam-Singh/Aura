import { Pressable } from 'react-native';
import { T, touch } from '../../ui';

/** Underlined words that open something. As tall as a finger needs. */
export function TextLink({ title, label, onPress, disabled }: { title: string; label?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label ?? title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: touch, minWidth: touch, justifyContent: 'center', alignItems: 'center' }, pressed && { opacity: 0.7 }]}>
      <T variant="small" tone="bone" style={{ textDecorationLine: 'underline' }}>{title}</T>
    </Pressable>
  );
}
