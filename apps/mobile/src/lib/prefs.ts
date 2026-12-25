import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PhotoMode, Visibility } from './api';

export type JoinDefaults = { visibility?: Visibility; photo?: PhotoMode };

export async function loadJoinDefaults(userId: string): Promise<JoinDefaults | null> {
  const raw = await AsyncStorage.getItem(`join:${userId}`);
  return raw ? (JSON.parse(raw) as JoinDefaults) : null;
}
export const saveJoinDefaults = (userId: string, d: JoinDefaults) => AsyncStorage.setItem(`join:${userId}`, JSON.stringify(d));

type Saved = { client_id: string; body: string; status: 'sending' | 'sent' | 'failed'; error?: string };
const outboxKey = (userId: string, matchId: string) => `outbox:${userId}:${matchId}`;
export async function loadOutbox(userId: string, matchId: string): Promise<Saved[]> {
  const raw = await AsyncStorage.getItem(outboxKey(userId, matchId));
  return raw ? (JSON.parse(raw) as Saved[]) : [];
}
export const saveOutbox = (userId: string, matchId: string, box: Saved[]) =>
  box.length
    ? AsyncStorage.setItem(outboxKey(userId, matchId), JSON.stringify(box))
    : AsyncStorage.removeItem(outboxKey(userId, matchId));
/** Unsent messages are private: they leave the phone's storage with the account. */
export async function forgetPrivateDrafts() {
  const keys = await AsyncStorage.getAllKeys();
  await Promise.all(keys.filter((k) => k.startsWith('outbox:')).map((k) => AsyncStorage.removeItem(k)));
}

export const chatTipSeen = async () => (await AsyncStorage.getItem('chatTip')) === '1';
export const dismissChatTip = () => AsyncStorage.setItem('chatTip', '1');
