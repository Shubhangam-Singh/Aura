import { Pressable, StyleSheet, View } from 'react-native';
import type { IconName } from '@aura/shared';
import { Icon } from './Icon';
import { T } from './Text';
import { color, radius, space, touch } from './theme';

/** A selectable row. Selection is shown with a mark and a border, not colour alone. */
export function Choice({
  label,
  detail,
  icon,
  selected,
  multiple,
  disabled,
  onPress,
}: {
  label: string;
  detail?: string;
  icon?: IconName;
  selected: boolean;
  multiple?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      aria-checked={selected} // the browser reads this one
      disabled={disabled}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={[styles.row, selected && styles.on]}
    >
      {icon ? <Icon name={icon} tint={selected ? color.marigold : color.muted} /> : null}
      <View style={{ flex: 1 }}>
        <T variant="strong">{label}</T>
        {detail ? <T variant="small">{detail}</T> : null}
      </View>
      <View style={[styles.mark, !multiple && { borderRadius: radius.pill }, selected && styles.markOn]}>
        {selected ? <Icon name="check" size={18} tint={color.ink} /> : null}
      </View>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, dot, disabled }: { label: string; selected?: boolean; onPress?: () => void; dot?: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected, disabled: !!disabled } : undefined}
      aria-pressed={onPress ? !!selected : undefined}
      accessibilityLabel={label}
      disabled={!onPress || disabled}
      onPress={onPress}
      style={[styles.chip, onPress && { minHeight: touch }, selected && styles.on, disabled && { opacity: 0.45 }]}
    >
      {selected ? <Icon name="check" size={14} tint={dot ?? color.marigold} /> : dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <T variant="small" tone="bone">{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch + 8,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  on: { borderColor: color.marigold, backgroundColor: color.raised },
  mark: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: color.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { backgroundColor: color.marigold, borderColor: color.marigold },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  dot: { width: 14, height: 14, borderRadius: 7, transform: [{ scale: 0.6 }] },
});
