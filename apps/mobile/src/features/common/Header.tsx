import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, space, T } from '../../ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function Header({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Button title="‹" accessibilityLabel="Back" kind="quiet" onPress={goBack} style={{ paddingHorizontal: space.md, minWidth: 48, minHeight: 48 }} />
      <T variant="heading" style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </T>
      {right}
    </View>
  );
}
