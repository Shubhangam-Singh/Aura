'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { errorMessage } from '@aura/shared';

export const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!URL_BASE || !KEY) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  if (KEY.startsWith('sb_secret_')) throw new Error('A secret key must never be in the browser.');
  // The session lasts only as long as the tab: these are staff and deletion pages.
  client ??= createClient(URL_BASE, KEY, {
    auth: { storage: typeof window === 'undefined' ? undefined : window.sessionStorage, detectSessionInUrl: false },
  });
  return client;
}

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(name, args);
  if (error) throw new Error(error.code === '42501' ? 'You do not have access to this.' : 'That did not work. Check your connection and try again.');
  const result = data as { ok?: boolean; error?: string } | null;
  if (result && result.ok === false) throw new Error(adminError(result.error));
  return data as T;
}

const ADMIN_ERRORS: Record<string, string> = {
  reason_required: 'Write a reason first.',
  already_reviewed: 'Someone else already handled this.',
  no_such_account: 'No account has that email.',
  letters_only: 'Use letters and spaces only for Latin terms.',
  decide_account_first: 'This is the last open report about a hidden account. Suspend, ban or restore them first.',
  report_required: 'This needs a report about that person.',
};
export const adminError = (code?: string) => (code && ADMIN_ERRORS[code]) || errorMessage(code);

export async function mediaUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await supabase().functions.invoke('media-urls', { body: { paths } });
  if (error) throw new Error('The pictures did not load. Check your connection and reload the page.');
  return Object.fromEntries(Object.entries((data.urls ?? {}) as Record<string, string>).map(([p, u]) => [p, URL_BASE + u]));
}
