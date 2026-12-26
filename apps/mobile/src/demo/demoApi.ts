// Made-up data with no server, for showing the app around and for screen tests.
// Development builds only (see config.ts). Everyone here is invented.
import { TERMS_VERSION, VIBE_TAGS } from '@aura/shared';
import { MESSAGE_PAGE } from '../lib/api';
import type { Api, Match, Me, Member, Message, Result, RoomSession, Template } from '../lib/api';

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

const LONG_NAMES = ['Venkatanarasimharajuvaripeta', 'Anne-Marie Christabel Jo', 'Sri Lakshmi Priyadarshini', 'मेघनाप्रियदर्शिनी'];
/** What the made-up people write. Enough lines that a chat does not repeat itself. */
const REPLIES = [
  'Hey! Glad you said hi.', 'I am near the food stalls. You?', 'This next set is supposed to be good.', 'Ha, same here.',
  'Did you catch the opening act?', 'The queue for chai is endless.', 'What do you study?', 'I came for the last band, mostly.',
  'That bass was loud!', 'My friends are all at the front.', 'I will be here till the end.',
];

/** About two thirds show a drawn portrait; the rest are there as Aura only. */
const face = (i: number) => (i % 3 === 2 ? null : `demo/${i}`);

const person = (name: string, i: number): Member => ({
  user_id: `demo-${i}`,
  first_name: name,
  age: 19 + (i % 5),
  vibe_tags: [0, 1, 2].map((k) => VIBE_TAGS[(i * 5 + k * 4) % VIBE_TAGS.length]!.id),
  photo_path: face(i),
  thumb_path: face(i),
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
    first_name: 'Asha',
    vibe_tags: ['music', 'chai', 'film'],
    intent: 'open',
    has_birth_date: true,
    age: 21,
    gender: 'woman',
    show_me: ['man', 'woman', 'nonbinary'],
    terms_version: TERMS_VERSION,
    verification_status: 'approved',
    photos: [{ id: 'p1', path: 'demo/me', position: 1, status: 'approved' }],
  };
}

export type DemoOptions = {
  signedIn?: boolean;
  me?: Me;
  people?: number;
  longNames?: boolean;
  /** Start inside the room, with this many minutes left. */
  inRoom?: number;
  visibility?: RoomSession['visibility'];
  /** Waiting compliments, chats, and compliments already sent this hour. */
  compliments?: number;
  chats?: number;
  sent?: number;
  /** Messages already in each chat. */
  messages?: number;
  history?: boolean;
  /** People answer by themselves after a moment, so the demo feels like a real night. */
  alive?: boolean;
  /** Someone ends every chat after this many milliseconds. */
  endChatsAfter?: number;
  /** Everyone leaves the room after this many milliseconds. */
  emptyAfter?: number;
};

export function demoApi(options: DemoOptions = {}): Api {
  let userId: string | null = options.signedIn ? 'me' : null;
  let me = options.me ?? emptyMe();
  let session: RoomSession | null = null;
  const members = Array.from({ length: options.people ?? NAMES.length }, (_, i) =>
    person((options.longNames ? LONG_NAMES : NAMES)[i % (options.longNames ? LONG_NAMES : NAMES).length]!, i),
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
      photo_path: who.photo_path,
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

  const later = (ms: number, work: () => void) => void (options.alive && setTimeout(() => { work(); changed(); }, ms));
  const say = (matchId: string, sender: string, body: string, at = new Date()) =>
    messages.get(matchId)?.push({ id: `${matchId}-${messages.get(matchId)!.length}`, client_id: `${matchId}-${messages.get(matchId)!.length}`, sender_id: sender, body, created_at: at.toISOString() });
  const enter = (minutes: number, visibility: RoomSession['visibility'], photo_mode: RoomSession['photo_mode']) => {
    session = {
      event_id: 'demo-event', name: options.longNames ? 'Riviera Closing Night with the Whole Campus' : 'Demo Fest', venue_label: 'Main lawn',
      expires_at: new Date(Date.now() + minutes * 60_000).toISOString(), visibility, photo_mode,
    };
  };

  if (options.inRoom) enter(options.inRoom, options.visibility ?? 'open', 'photo');
  for (let i = 0; i < (options.compliments ?? 0); i++) inbox.push({ id: `c-${i}`, from: members[i % members.length]!, text: LINES[(i + 2) % LINES.length]![1] });
  for (let i = 0; i < (options.sent ?? 0); i++) {
    const to = members[members.length - 1 - i]!;
    sent.set(to.user_id, { id: `s-${to.user_id}`, name: to.first_name, text: LINES[i % LINES.length]![1], match: null });
  }
  for (let i = 0; i < (options.chats ?? 0); i++) {
    const who = members[(i + 1) % members.length]!;
    const id = match(who, LINES[i % LINES.length]![1], i % 2 === 0);
    const count = options.messages ?? 0;
    for (let k = 0; k < count; k++) {
      // Spread over yesterday and today, so day headings and groups can be seen.
      const at = new Date(Date.now() - (count - k) * (k < count / 2 ? 9 : 2) * 60_000 - (k < count / 2 ? 86400e3 : 0));
      say(id, k % 5 < 2 ? 'me' : who.user_id, k === count - 5 ? 'I was at the front for the whole of the second set, right by the speakers. My ears are still ringing!' : REPLIES[(k + i * 3) % REPLIES.length]!, at);
    }
    const m = matches.find((x) => x.match_id === id)!;
    const last = messages.get(id)!.at(-1);
    if (last) Object.assign(m, { last_body: last.body, last_at: last.created_at, last_from_me: last.sender_id === 'me', unread: last.sender_id !== 'me' && i < 2 });
  }
  if (options.history) blocked.set('demo-90', 'Someone else');
  if (options.endChatsAfter) setTimeout(() => { matches.length = 0; changed(); }, options.endChatsAfter);
  if (options.emptyAfter) setTimeout(() => { members.length = 0; }, options.emptyAfter);

  return {
    userId: async () => userId,
    onAuthChange(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    sendCode: () => ok(),
    async verifyCode(_email, code) {
      if (!/^\d{6}$/.test(code)) return no('wrong_email_code');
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
    mediaUrls: async (paths) => Object.fromEntries(paths.map((p) => [p, p.startsWith('demo/') ? `demo-face:${p === 'demo/me' ? 6 : p.slice(5)}` : p])),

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
      enter(180, visibility, photo_mode);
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
    mySession: async () => {
      if (session && Date.parse(session.expires_at) <= Date.now()) session = null;
      return session;
    },
    roomMembers: async () => (session ? members.filter((m) => !blocked.has(m.user_id)) : []),
    watchRoom: () => ok(),

    templates: async () => templates,
    allowance: async () => ({ hour_left: Math.max(0, 5 - sent.size), event_left: Math.max(0, 15 - sent.size), next_at: sent.size >= 5 ? new Date(Date.now() + 23 * 60_000).toISOString() : null }),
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
      if (!matchId && Number(receiverId.slice(5)) % 2 === 1) {
        later(6000, () => {
          const id = match(who, text, true);
          sent.get(receiverId)!.match = id;
          matches[0]!.unread = true;
        });
      }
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
        photo_path: c.from.photo_path,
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
        photo_paths: m.photo_path ? [m.photo_path, `${m.photo_path}0`] : [],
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
      later(2500, () => {
        const reply = REPLIES[(list.length - 1) % REPLIES.length]!;
        say(matchId, m.other_id, reply);
        Object.assign(m, { last_body: reply, last_from_me: false, last_at: new Date().toISOString(), unread: true });
      });
      changed();
      return ok();
    },
    async markRead(matchId) {
      const m = matches.find((x) => x.match_id === matchId);
      if (m) m.unread = false;
      return ok();
    },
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
    pastMatches: async () => (options.history ? [{ match_id: 'old', other_id: 'demo-91', first_name: 'Rahul' }] : []),
    async report(input) {
      if (input.block) await this.block(input.userId);
      return ok();
    },
    myReports: async () =>
      options.history
        ? [
            { id: 'r1', reason: 'harassment', status: 'received', created_at: new Date().toISOString() },
            { id: 'r2', reason: 'spam_scam', status: 'reviewed', created_at: new Date(Date.now() - 3 * 86400e3).toISOString() },
          ]
        : [],

    exportData: async () => ({ profile: me }),
    async deleteAccount() {
      me = emptyMe();
      session = null;
      setUser(null);
      return ok();
    },
    registerPushToken: () => ok(),
    removePushTokens: () => ok(),
    hasPushToken: async () => false,
    subscribe(_topic, onChange) {
      topics.add(onChange);
      return () => topics.delete(onChange);
    },
  };
}
