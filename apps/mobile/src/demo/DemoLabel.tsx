import { StyleSheet, View } from 'react-native';
import { color, font, T } from '../ui';

/** On every screen of the separate demo app, in the margin, so it covers nothing and nobody takes it for the real one. */
export function DemoLabel() {
  return (
    <View style={styles.place} pointerEvents="none">
      <View style={styles.tab}>
        <T maxFontSizeMultiplier={1} style={styles.word}>Demo</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', right: 0, top: '42%', width: 17, height: 58, zIndex: 100 },
  tab: { flex: 1, backgroundColor: color.vermilion, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, alignItems: 'center', justifyContent: 'center' },
  word: { width: 58, textAlign: 'center', fontFamily: font.strong, fontSize: 12, lineHeight: 16, color: color.ink, transform: [{ rotate: '-90deg' }] },
});
