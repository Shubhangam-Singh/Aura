import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@aura/shared/src/database';
import { chunked } from './chunkedStorage';
import { authResult, looksOffline } from './authResult';
import { readBytes } from './files';
import { type Api, type Me, MESSAGE_PAGE, OfflineError, type Result } from './api';

type Functions = Database['public']['Functions'];

const secureStorage = chunked({
  getItem: (k) => SecureStore.getItemAsync(k),
  setItem: (k, v) => SecureStore.setItemAsync(k, v),
  removeItem: (k) => SecureStore.deleteItemAsync(k),
});


function fail(error: { message: string }): never {
  if (looksOffline(error.message)) throw new OfflineError();
  // Deliberately no details: server messages must not reach logs or screens.
  throw new Error('request_failed');
}

const TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 90_000;
/** On crowded event Wi-Fi a request can hang for ever. After this long it counts as no connection. */
const patient: typeof fetch = (input, init) => {
  const stop = new AbortController();
  // Pictures, and the functions that work on them.
  const long = (typeof init?.body === 'object' && init.body !== null) || String(input instanceof Request ? input.url : input).includes('/functions/');
  const t = setTimeout(() => stop.abort(), long ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  init?.signal?.addEventListener('abort', () => stop.abort());
  return fetch(input, { ...init, signal: stop.signal })
    .catch((e: unknown) => {
      throw stop.signal.aborted && !init?.signal?.aborted ? new TypeError('Network request failed') : e;
    })
    .finally(() => clearTimeout(t));
};

export function supabaseApi(url: string, key: string): Api {
  const db = createClient<Database>(url, key, {
    global: { fetch: patient },
    auth: {
      storage: Platform.OS === 'web' ? undefined : secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (s) => {
      if (s === 'active') db.auth.startAutoRefresh();
      else db.auth.stopAutoRefresh();
    });
  }

  // Names and arguments are checked against the database types; T is the shape written in api.ts.
  async function call<T, N extends keyof Functions = keyof Functions>(name: N, args?: Functions[N]['Args']): Promise<T> {
    const { data, error } = await (db as unknown as SupabaseClient).rpc(name, args as Record<string, unknown>);
    if (error) fail(error);
    return data as T;
  }

  async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await db.functions.invoke(name, { body });
    if (!error) return data as T;
    const context = (error as { context?: Response }).context;
    const detail = await context?.json?.().catch(() => null);
    if (detail?.error) return detail as T;
    if (looksOffline(error.message) || !context?.status) throw new OfflineError();
    throw new Error('request_failed');
  }

  async function uploadImage(uri: string) {
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('sign_in');
    const path = `${id}/${randomUUID()}.jpg`;
    const { error } = await db.storage.from('uploads').upload(path, await readBytes(uri), { contentType: 'image/jpeg' });
    if (error) fail(error);
    return path;
  }

  return {
    async userId() {
      return (await db.auth.getSession()).data.session?.user.id ?? null;
    },
    onAuthChange(listener) {
      const { data } = db.auth.onAuthStateChange((_e, session) => listener(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },
    async sendCode(email) {
      return authResult((await db.auth.signInWithOtp({ email })).error, 'send_failed');
    },
    async verifyCode(email, token) {
      return authResult((await db.auth.verifyOtp({ email, token, type: 'email' })).error, 'wrong_email_code');
    },
    async signInWithPassword(email, password) {
      return authResult((await db.auth.signInWithPassword({ email, password })).error, 'wrong_password');
    },
    async reportCrash(name, place) {
      await db.rpc('report_crash', { p_platform: Platform.OS, p_version: Constants.expoConfig?.version ?? '', p_name: name, p_place: place });
    },
    async signOut() {
      const left = await db.rpc('leave_event');
      // A refusal means this session can do nothing anyway. No connection means still visible.
      if (left.error && looksOffline(left.error.message)) return { ok: false, error: 'offline_signout' };
      await db.rpc('remove_push_tokens').then(undefined, () => undefined);
      await db.removeAllChannels();
      await db.auth.signOut({ scope: 'local' });
      return { ok: true };
    },

    me: () => call<Me>('get_me'),
    setBirthDate: (p_date) => call('set_birth_date', { p_date }),
    updateProfile: (p) =>
      call('update_profile', {
        p_first_name: p.first_name,
        p_bio: p.bio,
        p_vibe_tags: p.vibe_tags,
        p_intent: p.intent,
      }),
    setPreferences: (p_gender, p_show_me) => call('set_preferences', { p_gender, p_show_me }),
    acceptTerms: (p_version) => call('accept_terms', { p_version }),
    completeOnboarding: () => call('complete_onboarding'),
    async addPhoto(uri, position) {
      return invoke('register-photo', { upload_path: await uploadImage(uri), position });
    },
    deletePhoto: (p_id) => call('delete_photo', { p_id }),
    startVerification: () => call('start_verification'),
    async submitSelfie(uri, requestId) {
      return invoke('register-selfie', { upload_path: await uploadImage(uri), request_id: requestId });
    },
    async mediaUrls(paths) {
      const res = await invoke<{ urls?: Record<string, string> }>('media-urls', { paths });
      return Object.fromEntries(Object.entries(res.urls ?? {}).map(([p, u]) => [p, url + u]));
    },

    previewEvent: (p_code) => call('preview_event', { p_code }),
    joinEvent: (p_ticket, p_visibility, p_photo_mode) => call('join_event', { p_ticket, p_visibility, p_photo_mode }),
    leaveEvent: () => call('leave_event'),
    updateSession: (p_visibility, p_photo_mode) => call('update_session', { p_visibility, p_photo_mode }),
    mySession: () => call('get_my_session'),
    roomMembers: (p_event_id) => call('get_room_members', { p_event_id }),
    watchRoom: () => call('watch_room'),

    async templates() {
      const { data, error } = await db.from('compliment_templates').select('id,category,text').order('id');
      if (error) fail(error);
      return data;
    },
    allowance: () => call('get_compliment_allowance'),
    sendCompliment: (p_receiver_id, p_template_id) => call('send_compliment', { p_receiver_id, p_template_id }),
    inboxCompliments: () => call('get_inbox_compliments'),
    respond: (p_id, p_accept) => call('respond_to_compliment', { p_id, p_accept }),
    sentCompliments: () => call('get_sent_compliments'),

    matches: () => call('get_matches'),
    matchProfile: (p_match_id) => call('get_match_profile', { p_match_id }),
    async messages(matchId, before) {
      let query = db.from('messages').select('id,client_id,sender_id,body,created_at').eq('match_id', matchId);
      if (before) query = query.lt('created_at', before);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(MESSAGE_PAGE);
      if (error) fail(error);
      return data.reverse();
    },
    sendMessage: (p_match_id, p_client_id, p_body) => call('send_message', { p_match_id, p_client_id, p_body }),
    markRead: (p_match_id) => call('mark_read', { p_match_id }),
    unmatch: (p_match_id) => call('unmatch', { p_match_id }),

    block: (p_user_id) => call('block_user', { p_user_id }),
    unblock: (p_user_id) => call('unblock_user', { p_user_id }),
    blocked: () => call('get_blocked'),
    pastMatches: () => call('get_past_matches'),
    report: (r) =>
      call('report_user', {
        p_reported_id: r.userId,
        p_reason: r.reason,
        p_context_type: r.contextType,
        p_context_id: r.contextId,
        p_details: r.details,
        p_block: r.block,
      }),
    myReports: () => call('get_my_reports'),

    exportData: () => call('export_my_data'),
    async deleteAccount() {
      const res = await invoke<Result>('delete-account', {});
      if (res.ok) await db.auth.signOut({ scope: 'local' });
      return res;
    },
    registerPushToken: (p_token, p_platform) => call('register_push_token', { p_token, p_platform }),
    removePushTokens: () => call('remove_push_tokens'),
    async hasPushToken() {
      const { count, error } = await db.from('push_tokens').select('token', { count: 'exact', head: true });
      if (error) fail(error);
      return !!count;
    },

    subscribe(topic, onChange) {
      let channel: ReturnType<typeof db.channel> | null = null;
      let closed = false;
      void db.realtime.setAuth().then(() => {
        if (closed) return;
        channel = db
          .channel(topic, { config: { private: true } })
          .on('broadcast', { event: 'changed' }, onChange)
          // Catch up after every (re)connection: realtime is only a speed-up.
          .subscribe((status) => status === 'SUBSCRIBED' && onChange());
      });
      return () => {
        closed = true;
        if (channel) void db.removeChannel(channel);
      };
    },
  };
}
