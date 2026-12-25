import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { IconButton, space, T } from '../../ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Back sits on the screen edge, so titles line up from screen to screen. */
export function Header({ title, right, onBack = goBack }: { title: string; right?: React.ReactNode; onBack?: (() => void) | null }) {
  return (
    <View style={styles.row}>
      {onBack ? <IconButton icon="back" label="Back" onPress={onBack} style={styles.back} /> : null}
      <T variant="heading" style={{ flex: 1 }} numberOfLines={1}>{title}</T>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 48 },
  back: { marginLeft: -space.md },
});
