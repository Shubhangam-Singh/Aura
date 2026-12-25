import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import type { InputRef } from './Field';
import { T } from './Text';
import { color, space } from './theme';

const LENGTH = 6;

/** Six boxes drawn behind one real field, so paste, autofill and screen readers all work normally. */
export function CodeInput({ value, onChange, bad }: { value: string; onChange: (digits: string) => void; bad?: boolean }) {
  const input = useRef<InputRef>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false} style={{ height: 60 }}>
      <View style={styles.row} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: LENGTH }, (_, i) => (
          <View key={i} style={[styles.box, focused && i === Math.min(value.length, LENGTH - 1) && styles.active, bad && styles.bad]}>
            <T variant="heading">{value[i] ?? ''}</T>
          </View>
        ))}
      </View>
      <TextInput ref={input} value={value} accessibilityLabel="Code" autoFocus keyboardType="number-pad" autoComplete="one-time-code"
        textContentType="oneTimeCode" caretHidden selectionColor="transparent" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        // Pasting "123 456" works too.
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, LENGTH))} style={[styles.input, noRing]} />
    </Pressable>
  );
}

// The boxes show the focus, so the browser's own ring would be a second one.
const noRing = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', gap: space.sm },
  box: {
    flex: 1, borderRadius: 12, borderWidth: 2, borderColor: color.line, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  active: { borderColor: color.marigold },
  bad: { borderColor: color.danger },
  input: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 1 },
});
