import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from '@aura/shared';
import { Icon } from './Icon';
import { color, radius, touch } from './theme';

export function IconButton({ icon, label, onPress, tint, filled, disabled, style }: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tint?: string;
  filled?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.base, filled && styles.filled, pressed && styles.pressed, disabled && styles.off, style]}>
      <Icon name={icon} tint={tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: color.raised },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.45 },
});
