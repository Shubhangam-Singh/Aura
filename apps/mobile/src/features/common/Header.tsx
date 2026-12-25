import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { forgetOpen } from '../../lib/open';
import { IconButton, space, T } from '../../ui';

export function goBack() {
  forgetOpen();
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Back sits on the screen edge, so titles line up from screen to screen. */
export function Header({ title, before, right, onBack = goBack }: {
  title: string;
  /** Between Back and the title, such as a small portrait. */
  before?: React.ReactNode;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  return (
    <View style={styles.row}>
      <IconButton icon="back" label="Back" onPress={onBack} style={styles.back} />
      {before}
      {title ? <T variant="heading" style={{ flex: 1 }} numberOfLines={2}>{title}</T> : <View style={{ flex: 1 }} />}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 48 },
  back: { marginLeft: -space.md },
});
