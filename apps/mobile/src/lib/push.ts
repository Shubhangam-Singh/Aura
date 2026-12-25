import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { Api } from './api';

export type PushState = 'on' | 'denied' | 'unavailable';

/** Needs a development or store build with an EAS project id (an owner task). */
export async function enablePush(api: Api): Promise<PushState> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return 'unavailable';
  try {
    const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
    if (!projectId) return 'unavailable';
    const Notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Updates', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return 'denied';
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return (await api.registerPushToken(token.data, Platform.OS)).ok ? 'on' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
