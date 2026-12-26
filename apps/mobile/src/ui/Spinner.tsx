import { ActivityIndicator, View } from 'react-native';

/** The turning circle. What it waits for is said by what it stands in: a button, a photo, "Loading". */
export const Spinner = ({ tint, large }: { tint: string; large?: boolean }) => (
  <View aria-hidden importantForAccessibility="no-hide-descendants">
    <ActivityIndicator color={tint} size={large ? 'large' : 'small'} />
  </View>
);
