/**
 * A host code is accepted until the end of the next 30 second window. Stop showing it
 * well before that, so an expired code is never on screen if the connection drops.
 */
export const GRACE_SECONDS = 15;
export const codeExpiresAt = (fetchedAt: number, secondsLeft: number) => fetchedAt + (secondsLeft + GRACE_SECONDS) * 1000;

/** The server lets people in this long before the start. */
const EARLY_MS = 30 * 60_000;
/** When people can first join, or null if that is already so. */
export function opensAt(startsAt: string, now = Date.now()): string | null {
  const at = Date.parse(startsAt) - EARLY_MS;
  return at > now ? new Date(at).toISOString() : null;
}

/** Why a code would be refused right now, in words for the host. Null: it works. */
export function notOpen(status: string, startsAt: string | undefined, when: (iso: string) => string, now = Date.now()): string | null {
  if (status === 'ended') return 'This event has ended.';
  if (status !== 'live') return 'This event is not live yet. A moderator can set it to Live.';
  const at = startsAt ? opensAt(startsAt, now) : null;
  return at ? `People can join from ${when(at)}.` : null;
}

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
