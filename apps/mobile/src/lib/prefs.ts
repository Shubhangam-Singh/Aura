import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PhotoMode, Visibility } from './api';

export type JoinDefaults = { visibility: Visibility; photo: PhotoMode };

export async function loadJoinDefaults(userId: string): Promise<JoinDefaults | null> {
  const raw = await AsyncStorage.getItem(`join:${userId}`);
  return raw ? (JSON.parse(raw) as JoinDefaults) : null;
}
export const saveJoinDefaults = (userId: string, d: JoinDefaults) => AsyncStorage.setItem(`join:${userId}`, JSON.stringify(d));

export const chatTipSeen = async () => (await AsyncStorage.getItem('chatTip')) === '1';
export const dismissChatTip = () => AsyncStorage.setItem('chatTip', '1');
