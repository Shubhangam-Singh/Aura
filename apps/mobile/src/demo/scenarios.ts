// Opens any state directly, in development and in the demo app only.
// Browser: http://localhost:8081/?demo=chat   Add &net=offline, loading, slow or error, or &refuse=room_full
// (or &refuse=verifyCode:wrong_email_code for one call only).
import { type Api, OfflineError } from '../lib/api';
import { demoApi, emptyMe, readyMe, type DemoOptions } from './demoApi';

const me = readyMe();
const inside: DemoOptions = { signedIn: true, me, inRoom: 154, compliments: 1, chats: 2, messages: 14, sent: 1, history: true };

export const SCENARIOS: Record<string, DemoOptions> = {
  new: { alive: true },
  'part-way': { signedIn: true, me: { ...emptyMe(), has_birth_date: true, age: 21, first_name: 'Asha' } },
  tags: { signedIn: true, me: { ...me, state: 'onboarding', verification_status: 'none', vibe_tags: [], intent: null } },
  intent: { signedIn: true, me: { ...me, state: 'onboarding', verification_status: 'none', intent: null } },
  selfie: { signedIn: true, me: { ...me, state: 'onboarding', verification_status: 'none' } },
  terms: { signedIn: true, me: { ...me, state: 'onboarding', verification_status: 'pending' } },
  'selfie-rejected': { signedIn: true, me: { ...me, state: 'onboarding', verification_status: 'rejected', verification_note: 'Your face was too dark to see' } },
  home: { signedIn: true, me },
  waiting: { signedIn: true, me: { ...me, verification_status: 'pending', photos: [{ ...me.photos[0]!, status: 'pending' }] } },
  'selfie-needed': { signedIn: true, me: { ...me, verification_status: 'none' } },
  'home-rejected': { signedIn: true, me: { ...me, verification_status: 'rejected', verification_note: 'The selfie did not match your photos' } },
  'photo-rejected': { signedIn: true, me: { ...me, photos: [{ ...me.photos[0]!, status: 'rejected' }] } },
  room: inside,
  quiet: { ...inside, visibility: 'quiet' },
  few: { ...inside, people: 3 },
  one: { ...inside, people: 1, chats: 0, sent: 0, compliments: 1 },
  empty: { ...inside, people: 0, chats: 0, sent: 0, compliments: 0, history: false },
  many: { ...inside, people: 300, compliments: 12, chats: 30 },
  long: { ...inside, longNames: true, people: 8, me: { ...me, first_name: 'Venkatanarasimharajuvaripeta' } },
  limit: { ...inside, sent: 5 },
  expiring: { ...inside, inRoom: 0.05 },
  ended: { ...inside, endChatsAfter: 2500 },
  left: { ...inside, emptyAfter: 1500 },
  suspended: { signedIn: true, me: { ...me, state: 'suspended' } },
  banned: { signedIn: true, me: { ...me, state: 'banned' } },
  underage: { signedIn: true, me: { ...emptyMe(), underage: true } },
};

const READS = new Set<keyof Api>(['mySession', 'roomMembers', 'templates', 'allowance', 'inboxCompliments', 'sentCompliments', 'matches',
  'matchProfile', 'messages', 'blocked', 'pastMatches', 'myReports', 'mediaUrls', 'exportData', 'previewEvent']);
const ALWAYS = new Set<keyof Api>(['userId', 'onAuthChange', 'subscribe', 'me', 'reportCrash']);

/** Makes a working demo behave like a bad network or a server that says no. */
export function troubled(api: Api, net: string | null, refuse: string | null): Api {
  return new Proxy(api, {
    get(target, name) {
      const real = Reflect.get(target, name) as unknown;
      const key = name as keyof Api;
      if (typeof real !== 'function' || ALWAYS.has(key)) return real;
      return async (...args: unknown[]) => {
        if (net === 'offline') throw new OfflineError();
        if (net === 'error') throw new Error('request_failed');
        if (net === 'loading' && READS.has(key)) return new Promise(() => undefined);
        if (net === 'slow') await new Promise((r) => setTimeout(r, 3000));
        const [only, code] = refuse?.includes(':') ? refuse.split(':') : [null, refuse];
        if (code && (only ? only === key : !READS.has(key) || key === 'previewEvent')) return { ok: false, error: code };
        return (real as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}

export function demoFromLink(search: string): Api {
  const params = new URLSearchParams(search);
  const api = demoApi(SCENARIOS[params.get('demo') ?? ''] ?? SCENARIOS.new);
  const net = params.get('net');
  const refuse = params.get('refuse');
  return net || refuse ? troubled(api, net, refuse) : api;
}
