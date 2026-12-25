import { Pressable, StyleSheet, View } from 'react-native';
import { T } from './Text';
import { color, radius, space, touch } from './theme';

/** A selectable row. Selection is shown with a mark and a border, not colour alone. */
export function Choice({
  label,
  detail,
  selected,
  multiple,
  disabled,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  multiple?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      disabled={disabled}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={[styles.row, selected && styles.on]}
    >
      <View style={{ flex: 1 }}>
        <T variant="strong">{label}</T>
        {detail ? <T variant="small">{detail}</T> : null}
      </View>
      <View style={[styles.mark, !multiple && { borderRadius: radius.pill }, selected && styles.markOn]}>
        {selected ? <T variant="strong" tone="ink">✓</T> : null}
      </View>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, dot }: { label: string; selected?: boolean; onPress?: () => void; dot?: string }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.chip, onPress && { minHeight: touch }, selected && styles.on]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <T variant="small" tone="bone">{selected ? `✓ ${label}` : label}</T>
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
    borderColor: color.muted,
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
  dot: { width: 8, height: 8, borderRadius: 4 },
});
