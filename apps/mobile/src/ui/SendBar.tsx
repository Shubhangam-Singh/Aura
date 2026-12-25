import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { noRing } from './Field';
import { IconButton } from './IconButton';
import { T } from './Text';
import { color, control, font, gutter, space } from './theme';

/** A browser field does not grow with its text unless told to. */
const grows = Platform.OS === 'web' ? ({ fieldSizing: 'content' } as object) : null;

/** One neat bar: the field and the round send button share a height, and grow together. */
export function SendBar({ value, onChange, onSend, max }: { value: string; onChange: (text: string) => void; onSend: () => void; max: number }) {
  const [focused, setFocused] = useState(false);
  const left = max - value.length;
  const ready = !!value.trim();
  return (
    <View style={styles.wrap}>
      {left <= 50 ? <T variant="small" style={{ textAlign: 'right' }} accessibilityLiveRegion="polite">{left} left</T> : null}
      <View style={[styles.bar, focused && { borderColor: color.marigold }]}>
        <TextInput accessibilityLabel="Message" value={value} onChangeText={onChange} maxLength={max} multiline placeholder="Message"
          placeholderTextColor={color.muted} selectionColor={color.marigold} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          rows={1} style={[styles.input, noRing, grows]} />
        <IconButton icon="send" label="Send" disabled={!ready} tint={color.ink} onPress={onSend}
          style={[styles.send, { backgroundColor: ready ? color.marigold : color.muted }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs },
  bar: {
    flexDirection: 'row', alignItems: 'flex-end', minHeight: control, borderRadius: control / 2, borderWidth: 1.5, borderColor: color.edge,
    backgroundColor: color.surface, paddingLeft: space.lg,
  },
  input: { flex: 1, maxHeight: 132, minHeight: control - 3, paddingTop: 13, paddingBottom: 13, color: color.bone, fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  send: { width: control - 3, height: control - 3 },
});
