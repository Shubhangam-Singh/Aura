/**
 * A host code is accepted until the end of the next 30 second window. Stop showing it
 * well before that, so an expired code is never on screen if the connection drops.
 */
export const GRACE_SECONDS = 15;
export const codeExpiresAt = (fetchedAt: number, secondsLeft: number) => fetchedAt + (secondsLeft + GRACE_SECONDS) * 1000;

export type Shortcut = 'approve' | 'reject' | 'next' | 'previous' | null;

/** Keyboard shortcuts for the review queues. Ignored while typing. */
export function shortcut(key: string, typing: boolean, modified: boolean): Shortcut {
  if (typing || modified) return null;
  return ({ a: 'approve', r: 'reject', j: 'next', k: 'previous' } as const)[key.toLowerCase() as 'a'] ?? null;
}

export const clampIndex = (index: number, length: number) => Math.max(0, Math.min(index, length - 1));

/** "just now", "12 min", "3 h", "2 days": how long someone has been waiting. */
export function waited(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}
