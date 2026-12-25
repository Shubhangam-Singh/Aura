// The real client class against a pretend network: what it sends, and how it reads the answers.
import { MESSAGE_PAGE, OfflineError } from '../src/lib/api';
import { startApp } from '../src/lib/startApp';
import { supabaseApi } from '../src/lib/supabaseApi';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));

type Call = { path: string; method: string; body: unknown; url: string };
let calls: Call[] = [];
let answer: (call: Call) => { status?: number; body?: unknown } | Error;

beforeEach(() => {
  calls = [];
  mockStore.clear();
  answer = () => ({ body: { ok: true } });
  global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const call = { url, path: new URL(url).pathname, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null };
    calls.push(call);
    const result = answer(call);
    if (result instanceof Error) throw result;
    return new Response(JSON.stringify(result.body ?? null), { status: result.status ?? 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
});
const make = () => supabaseApi('https://x.supabase.co', 'sb_publishable_x');

test('sends each request to the right function with the right names', async () => {
  const api = make();
  await api.joinEvent('t1', 'quiet', 'aura');
  await api.report({ userId: 'u', reason: 'threats', contextType: 'chat', contextId: 'c', details: 'd', block: true });
  await api.updateProfile({ bio: 'hi' });
  expect(calls.map((c) => [c.path, c.body])).toEqual([
    ['/rest/v1/rpc/join_event', { p_ticket: 't1', p_visibility: 'quiet', p_photo_mode: 'aura' }],
    ['/rest/v1/rpc/report_user', { p_reported_id: 'u', p_reason: 'threats', p_context_type: 'chat', p_context_id: 'c', p_details: 'd', p_block: true }],
    ['/rest/v1/rpc/update_profile', { p_bio: 'hi' }],
  ]);
});

test('a refusal from the server is passed on, not thrown', async () => {
  answer = () => ({ body: { ok: false, error: 'room_full' } });
  expect(await make().joinEvent('t', 'open', 'photo')).toEqual({ ok: false, error: 'room_full' });
});

test('no network and a broken server are told apart', async () => {
  answer = () => new TypeError('Network request failed');
  await expect(make().leaveEvent()).rejects.toBeInstanceOf(OfflineError);
  answer = () => ({ status: 500, body: { message: 'secret detail about a person' } });
  await expect(make().leaveEvent()).rejects.toThrow('request_failed');
});

test('messages: newest page first, then the ones before a time, oldest first on screen', async () => {
  answer = () => ({ body: [{ id: '2', created_at: 'b' }, { id: '1', created_at: 'a' }] });
  const api = make();
  expect((await api.messages('m')).map((m) => m.id)).toEqual(['1', '2']);
  await api.messages('m', '2026-01-01T00:00:00Z');
  expect(calls[0]!.url).not.toContain('created_at=lt');
  // Without this the oldest page would come first, and a long chat would never show its latest messages.
  for (const c of calls) expect(c.url).toContain('order=created_at.desc');
  expect(decodeURIComponent(calls[1]!.url)).toContain('created_at=lt.2026-01-01T00:00:00Z');
  expect(calls[1]!.url).toContain(`limit=${MESSAGE_PAGE}`);
});

test('sign-in problems are about the email code', async () => {
  answer = () => ({ status: 403, body: { code: 'otp_expired', msg: 'Token has expired' } });
  expect(await make().verifyCode('a@b.co', '123456')).toEqual({ ok: false, error: 'wrong_email_code' });
  answer = () => ({ status: 429, body: { msg: 'slow down' } });
  expect(await make().sendCode('a@b.co')).toEqual({ ok: false, error: 'rate_limited' });
});

test('signing out leaves the room first, and refuses when it cannot', async () => {
  const api = make();
  expect(await api.signOut()).toEqual({ ok: true });
  expect(calls[0]!.path).toBe('/rest/v1/rpc/leave_event');
  answer = () => new TypeError('Network request failed');
  expect(await api.signOut()).toEqual({ ok: false, error: 'offline_signout' });
});

test('photo links come back as full addresses', async () => {
  answer = () => ({ body: { ok: true, urls: { 'a/1.jpg': '/storage/v1/object/sign/photos/a/1.jpg?token=x' } } });
  expect(await make().mediaUrls(['a/1.jpg'])).toEqual({ 'a/1.jpg': 'https://x.supabase.co/storage/v1/object/sign/photos/a/1.jpg?token=x' });
});

test('the app talks to the real server unless the configuration says demo', async () => {
  const real = { demo: false, url: 'https://x.supabase.co', key: 'sb_publishable_x', webBaseUrl: '', emailDomain: 'college.test', missing: false };
  const started = startApp(() => real);
  if ('problem' in started) throw new Error(started.problem);
  expect(started.emailDomain).toBe('college.test');
  await started.api.leaveEvent();
  expect(calls[0]!.path).toBe('/rest/v1/rpc/leave_event');
  expect(startApp(() => ({ ...real, missing: true }))).toMatchObject({ problem: expect.stringContaining('no server address') });
  expect(startApp(() => { throw new Error('Demo mode cannot be used'); })).toEqual({ problem: 'Demo mode cannot be used' });
});

test('what to type is said only in the separate demo app', () => {
  const demo = { demo: true, url: '', key: '', webBaseUrl: '', emailDomain: '', missing: false };
  const hints = (app: boolean) => { const s = startApp(() => demo, app); return 'api' in s ? s.api.demoHints?.event : s.problem; };
  expect(hints(true)).toContain('PARTY NGHT7');
  expect(hints(false)).toBeUndefined();
  const real = startApp(() => ({ ...demo, demo: false, url: 'https://x.supabase.co', key: 'k' }), true);
  expect('api' in real && real.api.demoHints).toBeUndefined();
});
