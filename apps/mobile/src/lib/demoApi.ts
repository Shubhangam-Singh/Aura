// Made-up data with no server, for showing the app around and for screen tests.
// Development builds only (see config.ts). Everyone here is invented.
import { TERMS_VERSION, VIBE_TAGS } from '@aura/shared';
import { MESSAGE_PAGE } from './api';
import type { Api, Match, Me, Member, Message, Result, RoomSession, Template } from './api';

export const DEMO_CODE = 'PARTYNGHT7';

const NAMES = ['Riya', 'Kabir', 'Ananya', 'Arjun', 'Meera', 'Dev', 'Isha', 'Rohan', 'Tara', 'Nikhil', 'Sana', 'Vikram'];
const LINES: [string, string][] = [
  ['Outfit', 'That outfit is a whole mood.'],
  ['Outfit', 'Best jacket in the room.'],
  ['Energy', 'You have the best energy here.'],
  ['Dance', 'Teach me that move?'],
  ['Taste', 'Great taste in tags. We’d get along.'],
  ['Hello', 'Chai after this set?'],
];

const person = (name: string, i: number): Member => ({
  user_id: `demo-${i}`,
  first_name: name,
  age: 19 + (i % 5),
  vibe_tags: [0, 1, 2].map((k) => VIBE_TAGS[(i * 5 + k * 4) % VIBE_TAGS.length]!.id),
  photo_path: null,
  thumb_path: null,
});

const ok = async <T extends object = object>(extra?: T) => ({ ok: true, ...(extra ?? {}) }) as Result<T>;
const no = async (error: string) => ({ ok: false as const, error });

export function emptyMe(): Me {
  return {
    id: 'me',
    state: 'onboarding',
    underage: false,
    first_name: null,
    bio: '',
    vibe_tags: [],
    intent: null,
    has_birth_date: false,
    age: null,
    gender: null,
    show_me: [],
    terms_version: null,
    verification_status: 'none',
    verification_note: null,
    photos: [],
  };
}

export function readyMe(): Me {
  return {
    ...emptyMe(),
    state: 'active',
    first_name: 'You',
    vibe_tags: ['music', 'chai', 'film'],
    intent: 'open',
    has_birth_date: true,
    age: 21,
    gender: 'woman',
    show_me: ['man', 'woman', 'nonbinary'],
    terms_version: TERMS_VERSION,
    verification_status: 'approved',
    photos: [{ id: 'p1', path: 'demo/me.jpg', position: 1, status: 'approved' }],
  };
}

export function demoApi(options: { signedIn?: boolean; me?: Me; people?: number } = {}): Api {
  let userId: string | null = options.signedIn ? 'me' : null;
  let me = options.me ?? emptyMe();
  let session: RoomSession | null = null;
  const members = Array.from({ length: options.people ?? NAMES.length }, (_, i) =>
    person(NAMES[i % NAMES.length]!, i),
  );
  const templates: Template[] = LINES.map(([category, text], i) => ({ id: i + 1, category, text }));
  const sent = new Map<string, { id: string; name: string; text: string; match: string | null }>();
  let inbox: { id: string; from: Member; text: string }[] = [];
  const matches: Match[] = [];
  const messages = new Map<string, Message[]>();
  const blocked = new Map<string, string>();
  const listeners = new Set<(id: string | null) => void>();
  const topics = new Set<() => void>();
  const changed = () => topics.forEach((t) => t());
  const setUser = (id: string | null) => {
    userId = id;
    listeners.forEach((l) => l(id));
  };

  const match = (who: Member, text: string, fromMe: boolean) => {
    const id = `match-${who.user_id}`;
    matches.unshift({
      match_id: id,
      other_id: who.user_id,
      first_name: who.first_name,
      age: who.age,
      vibe_tags: who.vibe_tags,
      photo_path: null,
      compliment_text: text,
      compliment_from_me: fromMe,
      last_body: null,
      last_at: new Date().toISOString(),
      last_from_me: null,
      unread: false,
    });
    messages.set(id, []);
    return id;
  };
  const endMatch = (userIdToDrop: string) => {
    const at = matches.findIndex((m) => m.other_id === userIdToDrop);
    if (at >= 0) matches.splice(at, 1);
  };

  return {
    userId: async () => userId,
    onAuthChange(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    sendCode: () => ok(),
    async verifyCode(_email, code) {
      if (!/^\d{6}$/.test(code)) return no('invalid_code');
      setUser('me');
      return ok();
    },
    async signOut() {
      session = null;
      setUser(null);
      return ok();
    },
    async signInWithPassword() {
      return no('invalid_code');
    },
    reportCrash: async () => undefined,

    me: async () => structuredClone(me),
    async setBirthDate(date) {
      const age = Math.floor((Date.now() - Date.parse(date)) / (365.25 * 86400e3));
      if (age < 18) {
        me = { ...me, underage: true };
        return no('underage');
      }
      me = { ...me, has_birth_date: true, age };
      return ok();
    },
    async updateProfile(patch) {
      me = { ...me, ...patch };
      return ok();
    },
    async setPreferences(gender, show_me) {
      if (session) return no('in_room');
      me = { ...me, gender, show_me };
      return ok();
    },
    async acceptTerms(v) {
      me = { ...me, terms_version: v };
      return ok();
    },
    async completeOnboarding() {
      me = { ...me, state: 'active' };
      return ok();
    },
    async addPhoto(uri, position) {
      const photos = me.photos.filter((p) => p.position !== position);
      photos.push({ id: `p${position}`, path: uri, position, status: 'approved' });
      me = { ...me, photos: photos.sort((a, b) => a.position - b.position) };
      return ok();
    },
    async deletePhoto(id) {
      if (me.photos.length <= 1) return no('last_photo');
      me = { ...me, photos: me.photos.filter((p) => p.id !== id).map((p, i) => ({ ...p, position: i + 1 })) };
      return ok();
    },
    startVerification: () => ok({ id: 'v1', pose_code: 'thumbs_up' }),
    async submitSelfie() {
      // The demo approves at once. The real app waits for a human.
      me = { ...me, verification_status: 'approved' };
      return ok();
    },
    mediaUrls: async (paths) => Object.fromEntries(paths.map((p) => [p, p])),

    async previewEvent(code) {
      if (code !== DEMO_CODE) return no('invalid_code');
      return ok({
        ticket: 't',
        event_id: 'demo-event',
        name: 'Demo Fest',
        venue_label: 'Main lawn',
        visible_until: new Date(Date.now() + 3 * 3600e3).toISOString(),
      });
    },
    async joinEvent(_ticket, visibility, photo_mode) {
      session = {
        event_id: 'demo-event',
        name: 'Demo Fest',
        venue_label: 'Main lawn',
        expires_at: new Date(Date.now() + 3 * 3600e3).toISOString(),
        visibility,
        photo_mode,
      };
      if (!inbox.length && !matches.length) inbox = [{ id: 'c-in', from: members[0]!, text: LINES[2]![1] }];
      return ok();
    },
    async leaveEvent() {
      session = null;
      return ok();
    },
    async updateSession(visibility, photo_mode) {
      if (!session) return no('not_in_room');
      session = { ...session, visibility, photo_mode };
      return ok();
    },
    mySession: async () => session,
    roomMembers: async () => (session ? members.filter((m) => !blocked.has(m.user_id)) : []),
    watchRoom: () => ok(),

    templates: async () => templates,
    allowance: async () => ({ hour_left: Math.max(0, 5 - sent.size), event_left: Math.max(0, 15 - sent.size), next_at: null }),
    async sendCompliment(receiverId, templateId) {
      const who = members.find((m) => m.user_id === receiverId);
      const text = templates.find((t) => t.id === templateId)?.text;
      if (!who || !text || blocked.has(receiverId)) return no('unavailable');
      if (sent.has(receiverId)) return no('already_sent');
      if (sent.size >= 5) return no('hour_limit');
      const mutual = inbox.find((c) => c.from.user_id === receiverId);
      const matchId = mutual ? match(who, mutual.text, false) : null;
      if (mutual) inbox = inbox.filter((c) => c !== mutual);
      sent.set(receiverId, { id: `s-${receiverId}`, name: who.first_name, text, match: matchId });
      changed();
      return ok({ matched: !!matchId, match_id: matchId });
    },
    inboxCompliments: async () =>
      inbox.map((c) => ({
        id: c.id,
        sender_id: c.from.user_id,
        first_name: c.from.first_name,
        age: c.from.age,
        vibe_tags: c.from.vibe_tags,
        photo_path: null,
        text: c.text,
      })),
    async respond(id, accept) {
      const c = inbox.find((x) => x.id === id);
      if (!c) return no('unavailable');
      inbox = inbox.filter((x) => x !== c);
      const match_id = accept ? match(c.from, c.text, false) : undefined;
      changed();
      return ok({ match_id });
    },
    sentCompliments: async () =>
      [...sent.entries()].map(([receiver_id, s]) => ({
        id: s.id,
        receiver_id,
        receiver_name: s.name,
        text: s.text,
        state: s.match ? ('matched' as const) : ('sent' as const),
        match_id: s.match,
        this_event: true,
      })),

    matches: async () => matches.map((m) => ({ ...m })),
    async matchProfile(matchId) {
      const m = matches.find((x) => x.match_id === matchId);
      if (!m) return null;
      return {
        user_id: m.other_id,
        first_name: m.first_name,
        age: m.age,
        vibe_tags: m.vibe_tags,
        bio: 'Here for the music and the food stalls.',
        intent: 'open',
        photo_paths: [],
      };
    },
    messages: async (matchId, before) =>
      (messages.get(matchId) ?? []).filter((m) => !before || m.created_at < before).slice(-MESSAGE_PAGE),
    async sendMessage(matchId, clientId, body) {
      const list = messages.get(matchId);
      if (!list) return no('unavailable');
      if (list.some((m) => m.client_id === clientId)) return ok();
      list.push({ id: clientId, client_id: clientId, sender_id: 'me', body: body.trim(), created_at: new Date().toISOString() });
      const m = matches.find((x) => x.match_id === matchId)!;
      m.last_body = body.trim();
      m.last_from_me = true;
      changed();
      return ok();
    },
    markRead: () => ok(),
    async unmatch(matchId) {
      const m = matches.find((x) => x.match_id === matchId);
      if (m) endMatch(m.other_id);
      return ok();
    },

    async block(id) {
      blocked.set(id, members.find((m) => m.user_id === id)?.first_name ?? 'Someone');
      endMatch(id);
      inbox = inbox.filter((c) => c.from.user_id !== id);
      changed();
      return ok();
    },
    async unblock(id) {
      blocked.delete(id);
      return ok();
    },
    blocked: async () => [...blocked].map(([user_id, first_name]) => ({ user_id, first_name })),
    pastMatches: async () => [],
    async report(input) {
      if (input.block) await this.block(input.userId);
      return ok();
    },
    myReports: async () => [],

    exportData: async () => ({ profile: me }),
    async deleteAccount() {
      me = emptyMe();
      session = null;
      setUser(null);
      return ok();
    },
    registerPushToken: () => ok(),
    removePushTokens: () => ok(),
    subscribe(_topic, onChange) {
      topics.add(onChange);
      return () => topics.delete(onChange);
    },
  };
}
