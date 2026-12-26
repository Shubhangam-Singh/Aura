import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import type { IconName } from '@aura/shared';
import { Icon } from './Icon';
import { Spinner } from './Spinner';
import { T } from './Text';
import { color, control, radius, space, touch } from './theme';

type Props = Omit<PressableProps, 'children'> & {
  title: string;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  icon?: IconName;
  busy?: boolean;
};

export function Button({ title, kind = 'primary', icon, busy, disabled, style, ...rest }: Props) {
  const off = disabled || busy;
  // Waiting for something: an outline, not a faded colour, so the words stay readable and it does not shout.
  const waiting = !!disabled && !busy;
  const tint = waiting ? color.muted : kind === 'primary' ? color.ink : kind === 'danger' ? color.danger : color.bone;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      {...rest}
      style={(state) => [
        styles.base,
        styles[kind],
        state.pressed && styles.pressed,
        waiting && kind !== 'quiet' && styles.waiting,
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {busy ? (
        <Spinner tint={tint} />
      ) : (
        <View style={styles.inside}>
          {icon ? <Icon name={icon} size={20} tint={tint} /> : null}
          <T variant="strong" center style={{ color: tint, flexShrink: 1 }}>{title}</T>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: control,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inside: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  primary: { backgroundColor: color.marigold },
  secondary: { backgroundColor: color.raised },
  quiet: { backgroundColor: 'transparent', minHeight: touch, paddingVertical: space.sm },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.danger },
  pressed: { opacity: 0.75, transform: [{ scale: 0.985 }] },
  waiting: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.line },
});
