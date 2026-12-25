import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { T } from './Text';
import { color, font, radius, space, touch } from './theme';

export type InputRef = ComponentRef<typeof TextInput>;
type Props = Omit<TextInputProps, 'ref'> & { label: string; error?: string | null; hint?: string; ref?: Ref<InputRef> };

export function Field({ label, error, hint, style, ref, ...rest }: Props) {
  return (
    <View style={{ gap: space.xs }}>
      <T variant="small">{label}</T>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={color.muted}
        selectionColor={color.marigold}
        {...rest}
        style={[styles.input, !!error && styles.bad, style]}
      />
      {error ? (
        <T variant="small" tone="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </T>
      ) : hint ? (
        <T variant="small">{hint}</T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    color: color.bone,
    fontFamily: font.body,
    fontSize: 17,
  },
  bad: { borderColor: color.danger },
});
