import { chatRows } from '../src/features/chat/rows';
import type { Line } from '../src/features/chat/outbox';
import { nextThing } from '../src/features/room/Home';
import { SCENARIOS, troubled } from '../src/demo/scenarios';
import { OfflineError } from '../src/lib/api';
import { router } from 'expo-router';
import { open } from '../src/lib/open';
import { dayName } from '../src/lib/format';
import { tidy } from '../src/ui/Text';
import { readConfig } from '../src/lib/config';
import { chunked, type KeyValue } from '../src/lib/chunkedStorage';
import { emptyMe, readyMe, demoApi, DEMO_CODE } from '../src/demo/demoApi';
import { nextStep, stepAfter, stepBefore, stepShown } from '../src/features/onboarding/steps';
import { coverSide, MATCH_OVERLAP, matchCircle } from '../src/ui/geometry';
import { addPending, chatLines, markFailed, markSent, restoreOutbox, settle } from '../src/features/chat/outbox';
import { authResult } from '../src/lib/authResult';
import { tabBarSize } from '../src/ui/tabBar';
import { errorMessage } from '@aura/shared';
import { splitRoom } from '../src/features/room/merge';
import { crashPlace } from '../src/lib/crash';
import { planMessage } from '../src/features/safety/Safety';
import { timeLeft } from '../src/lib/format';
import { parseJoinCode } from '@aura/shared';

describe('onboarding resume', () => {
  const photo = { id: 'p', path: 'x', position: 1, status: 'pending' as const };
  it('walks the steps from whatever the server already has', () => {
    let me = emptyMe();
    expect(nextStep(me, false)).toBe('birth_date');
    me = { ...me, has_birth_date: true };
    expect(nextStep(me, false)).toBe('name');
    me = { ...me, first_name: 'A' };
    expect(nextStep(me, false)).toBe('preferences');
    me = { ...me, gender: 'woman', show_me: ['man'] };
    expect(nextStep(me, false)).toBe('photos');
    me = { ...me, photos: [photo] };
    expect(nextStep(me, false)).toBe('photos');
    expect(nextStep(me, true)).toBe('tags');
    me = { ...me, vibe_tags: ['music', 'chai', 'film'] };
    expect(nextStep(me, false)).toBe('intent');
    me = { ...me, intent: 'open' };
    expect(nextStep(me, false)).toBe('selfie');
    expect(nextStep({ ...me, verification_status: 'rejected' }, false)).toBe('selfie');
    expect(nextStep({ ...me, verification_status: 'pending' }, false)).toBe('terms');
  });
  it('goes back to photos if they were all removed', () => {
    expect(nextStep({ ...readyMe(), state: 'onboarding', photos: [] }, true)).toBe('photos');
  });
});

describe('message retry', () => {
  const stored = { id: '1', client_id: 'c1', sender_id: 'me', body: 'hi', created_at: '' };
  it('shows sending, failed and sent without duplicates', () => {
    let box = addPending([], 'c1', 'hi');
    expect(chatLines([], box, 'me')[0]).toMatchObject({ status: 'sending' });
    box = markFailed(box, 'c1', 'offline');
    expect(chatLines([], box, 'me')[0]).toMatchObject({ status: 'failed', error: 'offline' });
    box = addPending(box, 'c1', 'hi');
    expect(box).toHaveLength(1);
    // The first try reached the server after all: show it once.
    expect(chatLines([stored], box, 'me')).toHaveLength(1);
    expect(settle(box, [stored], 'me')).toHaveLength(0);
  });
  it('keeps a delivered message on screen until the list has it', () => {
    const box = markSent(addPending([], 'c1', 'hi'), 'c1');
    expect(chatLines([], box, 'me')).toMatchObject([{ body: 'hi', status: 'sent' }]);
    expect(settle(box, [], 'me')).toBe(box);
  });
  it('offers an interrupted send again after the app is reopened', () => {
    expect(restoreOutbox(addPending([], 'c1', 'hi'))).toMatchObject([{ client_id: 'c1', status: 'failed' }]);
  });
  it('does not confuse another person’s client id with mine', () => {
    expect(chatLines([{ ...stored, sender_id: 'them' }], addPending([], 'c1', 'yo'), 'me')).toHaveLength(2);
  });
});

describe('room grid', () => {
  const m = (id: string) => ({ user_id: id });
  it('holds new people back and drops leavers at once', () => {
    const shown = new Set(['a', 'b']);
    expect(splitRoom([m('c'), m('a')], shown)).toEqual({ visible: [m('a')], waiting: 1 });
  });
  it('shows everyone when the grid is empty', () => {
    expect(splitRoom([m('c')], new Set(['a']))).toEqual({ visible: [m('c')], waiting: 0 });
    expect(splitRoom([m('c')], null).waiting).toBe(0);
  });
});

describe('configuration safety', () => {
  const env = { EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' };
  const identity = { bundleId: 'in.college.app', supportEmail: 'help@college.in' };
  it('refuses demo mode in a normal release', () => {
    expect(() => readConfig({ EXPO_PUBLIC_DEMO_MODE: '1' }, { dev: false, identity })).toThrow('Demo mode');
    expect(readConfig({ EXPO_PUBLIC_DEMO_MODE: '1' }, { dev: true }).demo).toBe(true);
  });
  it('the separate demo app never carries a server address or key', () => {
    expect(readConfig({}, { dev: false, demoBuild: true })).toMatchObject({ demo: true, url: '', key: '' });
    expect(() => readConfig(env, { dev: false, demoBuild: true })).toThrow('must not contain');
  });
  it('refuses a secret key and plain http', () => {
    expect(() => readConfig({ ...env, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }, { dev: true })).toThrow('secret');
    expect(() => readConfig({ ...env, EXPO_PUBLIC_SUPABASE_URL: 'http://x' }, { dev: false, identity })).toThrow('https');
    expect(readConfig(env, { dev: false, identity }).missing).toBe(false);
    expect(readConfig({}, { dev: true }).missing).toBe(true);
  });
  it('a release refuses placeholder identity values', () => {
    expect(() => readConfig(env, { dev: false, identity: { ...identity, supportEmail: 'support@example.invalid' } })).toThrow('supportEmail');
    expect(() => readConfig(env, { dev: false, identity: { ...identity, bundleId: 'com.example.aura' } })).toThrow('bundleId');
    expect(readConfig(env, { dev: true, identity: { bundleId: 'com.example.aura', supportEmail: 'x@y.invalid' } }).missing).toBe(false);
  });
});

describe('session storage', () => {
  const map = new Map<string, string>();
  const store: KeyValue = {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
  it('splits long sessions and cleans up', async () => {
    const s = chunked(store);
    const long = 'x'.repeat(5000);
    await s.setItem('auth', long);
    expect([...map.values()].every((v) => v.length <= 1800)).toBe(true);
    expect(await s.getItem('auth')).toBe(long);
    await s.setItem('auth', 'short');
    expect(await s.getItem('auth')).toBe('short');
    await s.removeItem('auth');
    expect(map.size).toBe(0);
  });
});

describe('small things', () => {
  it('a shared plan names the event and nobody else', () => {
    const text = planMessage({ name: 'Riviera', venue_label: 'Lawn', expires_at: new Date().toISOString() });
    expect(text).toContain('Riviera');
    expect(text).toContain('Lawn');
  });
  it('counts time down', () => {
    expect(timeLeft(new Date(Date.parse('2026-01-01T02:05:00Z')).toISOString(), Date.parse('2026-01-01T00:00:00Z'))).toBe('2h 5m left');
  });
  it('the demo code is a valid code', () => {
    expect(parseJoinCode(DEMO_CODE)).toBe(DEMO_CODE);
  });
  it('the demo behaves like the server for a pass and a second compliment', async () => {
    const api = demoApi({ signedIn: true, me: readyMe() });
    await api.joinEvent('t', 'open', 'photo');
    const [first] = await api.roomMembers('demo-event');
    await api.sendCompliment('demo-3', 1);
    expect(await api.sendCompliment('demo-3', 1)).toMatchObject({ error: 'already_sent' });
    await api.block(first!.user_id);
    expect(await api.sendCompliment(first!.user_id, 1)).toMatchObject({ error: 'unavailable' });
  });
});

describe('crash reports', () => {
  it('keep component names only', () => {
    const stack = '\n    at Card (http://localhost/x.js?user=a@b.com:1:2)\n    in RoomView\n    at div\n';
    expect(crashPlace(stack)).toBe('Card\nRoomView');
  });
});

describe('sign-in errors', () => {
  it('talk about the email code, never the QR code', () => {
    const result = authResult({ message: 'Token has expired', status: 403 }, 'wrong_email_code');
    expect(result).toEqual({ ok: false, error: 'wrong_email_code' });
    expect(errorMessage('wrong_email_code')).not.toMatch(/scan/i);
    expect(authResult({ message: 'Failed to fetch' }, 'x')).toMatchObject({ error: 'offline' });
    expect(authResult({ message: 'slow down', status: 429 }, 'x')).toMatchObject({ error: 'rate_limited' });
  });
});

describe('tab bar', () => {
  it('keeps its height above the phone’s own bar', () => {
    for (const inset of [0, 34, 48]) expect(tabBarSize(inset).height - tabBarSize(inset).paddingBottom).toBe(64);
  });
});

describe('shapes', () => {
  it('the turning aura covers every corner at every angle and shape', () => {
    for (const [w, h] of [[300, 400], [320, 640], [400, 300], [200, 200], [90, 400]] as const) {
      const half = coverSide(w, h) / 2;
      for (let degrees = 0; degrees < 360; degrees += 5) {
        const a = (degrees * Math.PI) / 180;
        for (const [x, y] of [[w / 2, h / 2], [-w / 2, h / 2]] as const) {
          // The corner seen from the turned square: inside means covered.
          expect(Math.abs(x * Math.cos(a) + y * Math.sin(a))).toBeLessThanOrEqual(half);
          expect(Math.abs(-x * Math.sin(a) + y * Math.cos(a))).toBeLessThanOrEqual(half);
        }
      }
    }
  });
  it('the match circles keep a margin on every phone', () => {
    for (const width of [280, 320, 390, 430, 800]) {
      const together = matchCircle(width) * (2 - MATCH_OVERLAP);
      expect((width - together) / 2).toBeGreaterThanOrEqual(31);
    }
  });
});

describe('going back in onboarding', () => {
  it('shows an earlier step, never one that is still ahead', () => {
    expect(stepBefore('birth_date')).toBeNull();
    expect(stepBefore('terms')).toBe('selfie');
    expect(stepShown('intent', 'name')).toBe('name');
    expect(stepShown('intent', 'terms')).toBe('intent');
    expect(stepShown('intent', null)).toBe('intent');
    expect(stepAfter('name')).toBe('preferences');
  });
});

describe('last words', () => {
  it('keeps two short ones together and leaves long ones free to wrap', () => {
    expect(tidy('Compliment someone, with one kind line.')).toBe('Compliment someone, with one kind\u00A0line.');
    expect(tidy('Two words')).toBe('Two words');
    expect(tidy('Write to someone@averylongcollege.example today')).toBe('Write to someone@averylongcollege.example today');
  });
});

describe('chat groups', () => {
  const now = new Date(2026, 0, 2, 15, 0);
  const line = (key: string, mine: boolean, minutesAgo: number): Line => ({ key, body: key, mine, status: 'sent', at: new Date(now.getTime() - minutesAgo * 60_000).toISOString() });
  it('puts a day above, the time under the last of a group only, and splits after five minutes', () => {
    const rows = chatRows([line('a', true, 60 * 24), line('b', false, 30), line('c', false, 28), line('d', false, 10), line('e', true, 9)], now);
    expect(rows.map((r) => ('day' in r ? r.day : `${r.line.key}${r.first ? '^' : ''}${r.time ? '$' : ''}`))).toEqual(['Yesterday', 'a^$', 'Today', 'b^', 'c$', 'd^$', 'e^$']);
  });
  it('a message still being sent has no time, and belongs to today', () => {
    const rows = chatRows([{ key: 'x', body: 'x', mine: true, status: 'sending' }], now);
    expect(rows).toMatchObject([{ day: 'Today' }, { time: null }]);
  });
  it('names days by the calendar where the phone is', () => {
    const at = (d: number, h: number) => new Date(2026, 0, d, h).toISOString();
    const late = new Date(2026, 0, 10, 0, 30);
    expect([at(10, 0), at(9, 23), at(2, 12)].map((x) => dayName(x, late))).toEqual(['Today', 'Yesterday', '2 Jan'].map((x, i) => (i === 2 ? new Date(at(2, 12)).toLocaleDateString([], { day: 'numeric', month: 'short' }) : x)));
  });
});

describe('what home says next', () => {
  const me = readyMe();
  const photo = me.photos[0]!;
  it.each([
    ['approved', me, 'You are ready', '/scan'],
    ['waiting', { ...me, verification_status: 'pending' as const }, 'We are checking your photos', undefined],
    ['photo refused', { ...me, photos: [{ ...photo, status: 'rejected' as const }] }, 'Your main photo needs replacing', '/edit'],
    ['selfie refused', { ...me, verification_status: 'rejected' as const, verification_note: 'Too dark ' }, 'Let’s try that selfie again', '/selfie'],
    ['selfie needed', { ...me, verification_status: 'none' as const }, 'One selfie to go', '/selfie'],
  ])('%s', (_name, person, title, to) => {
    const card = nextThing(person);
    expect(card.title).toBe(title);
    expect(card.to).toBe(to);
    // Either there is something to do, or it says what is being waited for.
    expect(!!card.to || !!card.missing).toBe(true);
  });
});

describe('the demo', () => {
  it('opens every state it promises, with nothing from a real server', async () => {
    for (const name of Object.keys(SCENARIOS)) {
      const api = demoApi(SCENARIOS[name]);
      if (await api.userId()) await api.me();
      expect(JSON.stringify(await api.roomMembers('demo-event'))).not.toMatch(/https?:/);
    }
  });
  it('can pretend to be offline, slow to answer, or refused', async () => {
    const api = demoApi(SCENARIOS.room);
    await expect(troubled(api, 'offline', null).matches()).rejects.toBeInstanceOf(OfflineError);
    expect(await troubled(api, null, 'room_full').joinEvent('t', 'open', 'photo')).toEqual({ ok: false, error: 'room_full' });
    expect(await troubled(api, null, 'verifyCode:wrong_email_code').sendCode('a@b.co')).toMatchObject({ ok: true });
    await api.signOut();
  });
});

describe('opening a screen', () => {
  it('ignores the second half of a double tap, never a tap on something else', () => {
    open('/person/1');
    open('/person/1');
    open('/compliment/1');
    expect((router.push as jest.Mock).mock.calls.map(([to]) => to)).toEqual(['/person/1', '/compliment/1']);
  });
});

describe('the build itself', () => {
  const placeholder = { name: 'Aura', slug: 'aura', bundleId: 'com.example.aura', scheme: 'aura', supportEmail: 'support@example.invalid' };
  const filled = { ...placeholder, bundleId: 'in.aura.app', supportEmail: 'help@aura.in' };
  // Not the real file, so that filling it in does not break these tests.
  const build = (env: Record<string, string>, identity = placeholder) => {
    const before = { ...process.env };
    Object.assign(process.env, env);
    try {
      let made: { name: string; android?: { package?: string; allowBackup?: boolean }; extra?: { demoBuild?: boolean } };
      jest.doMock('../../../packages/shared/src/identity.json', () => identity);
      // Read afresh each time, because it looks at the environment while loading.
      jest.isolateModules(() => { made = jest.requireActual('../app.config').default; });
      return made!;
    } finally {
      process.env = before;
    }
  };
  it('the real app never says demo, and the demo is another app beside it', () => {
    const [real, demo] = [build({ APP_VARIANT: '' }), build({ APP_VARIANT: 'demo' })];
    expect(real.extra?.demoBuild).toBeFalsy();
    expect(demo).toMatchObject({ name: 'Aura Demo', extra: { demoBuild: true } });
    expect(demo.android!.package).toBe(`${real.android!.package}.demo`);
    expect(real.android!.allowBackup).toBe(false);
  });
  it('a store build refuses the demo and placeholder values', () => {
    expect(() => build({ EAS_BUILD_PROFILE: 'production', APP_VARIANT: 'demo' })).toThrow('never built for a store');
    expect(() => build({ EAS_BUILD_PROFILE: 'production', APP_VARIANT: '' })).toThrow('identity.json');
    expect(() => build({ EAS_BUILD_PROFILE: 'production', APP_VARIANT: 'demo' }, filled)).toThrow('never built for a store');
    expect(build({ EAS_BUILD_PROFILE: 'production', APP_VARIANT: '' }, filled).android!.package).toBe('in.aura.app');
  });
});
