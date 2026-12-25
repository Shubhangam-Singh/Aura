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
