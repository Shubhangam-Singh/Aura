import { useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { Icon } from './Icon';
import { T } from './Text';
import { color, control, font, radius, space } from './theme';
import { useFirstFocus } from './useFirstFocus';

export type InputRef = ComponentRef<typeof TextInput>;
type Props = Omit<TextInputProps, 'ref'> & { label: string; error?: string | null; hint?: string;
  /** Marks the field when the message itself is shown above the button. */
  bad?: boolean;
  /** The screen title already asks this. The label is then for screen readers only. */
  hideLabel?: boolean;
  ref?: Ref<InputRef> };

/** Our border shows the focus, so the browser's own ring would be a second one. */
export const noRing = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export function Field({ label, hideLabel, bad, error, hint, style, ref, editable = true, autoFocus = false, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const input = useRef<InputRef>(null);
  useImperativeHandle(ref, () => input.current!);
  const first = useFirstFocus(input, autoFocus && editable);
  return (
    <View style={{ gap: space.xs }}>
      {hideLabel ? null : <T variant="small" aria-hidden>{label}</T>}
      <View>
        <TextInput
          ref={input}
          autoFocus={first}
          accessibilityLabel={label}
          accessibilityHint={hint}
          accessibilityState={{ disabled: !editable }}
          editable={editable}
          placeholderTextColor={color.muted}
          selectionColor={color.marigold}
          {...rest}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, focused && styles.focused, (bad || !!error) && styles.bad, !editable && styles.locked, noRing, style]}
        />
        {!editable ? <View style={styles.lock} pointerEvents="none"><Icon name="lock" size={18} tint={color.muted} /></View> : null}
      </View>
      {error ? (
        <T variant="small" tone="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">{error}</T>
      ) : hint ? (
        <T variant="small">{hint}</T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: control,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: color.edge,
    backgroundColor: color.surface,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    color: color.bone,
    fontFamily: font.body,
    fontSize: 17,
  },
  focused: { borderColor: color.marigold },
  bad: { borderColor: color.danger },
  locked: { borderColor: color.surface, color: color.muted, paddingRight: 48 },
  lock: { position: 'absolute', right: space.lg, top: 0, bottom: 0, justifyContent: 'center' },
});
