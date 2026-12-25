import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const quietly = (work: () => Promise<void>) => {
  if (Platform.OS !== 'web') void work().catch(() => undefined);
};
/** Something was picked. */
export const tick = () => quietly(() => Haptics.selectionAsync());
/** Joined, sent, matched, scanned. */
export const success = () => quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
