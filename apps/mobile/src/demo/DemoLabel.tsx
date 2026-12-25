import { StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { T } from '../ui/Text';
import { color, font } from '../ui/theme';

export const isDemoApp = Constants.expoConfig?.extra?.demoBuild === true;

/**
 * On every screen and sheet of the separate demo app, so nobody takes it for the real one. It stands in the margin and
 * covers nothing. Everywhere else it does not exist.
 */
export function DemoLabel() {
  if (!isDemoApp) return null;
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
