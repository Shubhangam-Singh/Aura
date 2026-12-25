import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';
import { T } from './Text';
import { color, radius, space, touch } from './theme';

type Props = Omit<PressableProps, 'children'> & {
  title: string;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  busy?: boolean;
};

export function Button({ title, kind = 'primary', busy, disabled, style, ...rest }: Props) {
  const off = disabled || busy;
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
        off && styles.off,
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={kind === 'primary' ? color.ink : color.bone} />
      ) : (
        <T variant="strong" tone={kind === 'primary' ? 'ink' : kind === 'danger' ? 'danger' : 'bone'} center>
          {title}
        </T>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch + 4,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: color.marigold },
  secondary: { backgroundColor: color.raised },
  quiet: { backgroundColor: 'transparent', minHeight: touch },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.danger },
  pressed: { opacity: 0.75 },
  off: { opacity: 0.45 },
});
