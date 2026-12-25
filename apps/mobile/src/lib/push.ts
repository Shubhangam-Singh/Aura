import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { Api } from './api';

export type PushState = 'on' | 'off' | 'denied' | 'unavailable';

/** Needs a development or store build with an EAS project id (an owner task). */
const projectId = () =>
  Platform.OS === 'web' ? undefined : (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;

/** What is really true now: this phone allows it, and the server has somewhere to send to. */
export async function pushState(api: Api): Promise<PushState> {
  if (!projectId()) return 'unavailable';
  try {
    const Notifications = await import('expo-notifications');
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return permission.canAskAgain ? 'off' : 'denied';
    return (await api.hasPushToken()) ? 'on' : 'off';
  } catch {
    return 'unavailable';
  }
}

export async function enablePush(api: Api): Promise<PushState> {
  const id = projectId();
  if (!id || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return 'unavailable';
  try {
    const Notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Updates', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return 'denied';
    const token = await Notifications.getExpoPushTokenAsync({ projectId: id });
    return (await api.registerPushToken(token.data, Platform.OS)).ok ? 'on' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
