import type { Result } from './api';

export const looksOffline = (message: string) => /network|fetch failed|failed to fetch|timed? ?out|load failed/i.test(message);

export function authResult(error: { message: string; status?: number } | null, fallback: string): Result {
  if (!error) return { ok: true };
  if (looksOffline(error.message)) return { ok: false, error: 'offline' };
  return { ok: false, error: error.status === 429 ? 'rate_limited' : fallback };
}
