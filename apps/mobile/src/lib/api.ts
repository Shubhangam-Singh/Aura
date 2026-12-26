import type { Gender, Intent, ReportReason } from '@aura/shared';

export type Result<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; next_at?: string; missing?: string[] };

export type Photo = { id: string; path: string; position: number; status: 'pending' | 'approved' | 'rejected' };

export type Me = {
  id: string;
  state: 'onboarding' | 'active' | 'paused' | 'suspended' | 'banned' | 'gone';
  underage: boolean;
  first_name: string | null;
  bio: string;
  vibe_tags: string[];
  intent: Intent | null;
  has_birth_date: boolean;
  age: number | null;
  gender: Gender | null;
  show_me: Gender[];
  terms_version: string | null;
  verification_status: 'none' | 'pending' | 'approved' | 'rejected';
  verification_note: string | null;
  photos: Photo[];
};

export type Visibility = 'open' | 'quiet';
export type PhotoMode = 'photo' | 'aura';

export type EventPreview = { ticket: string; event_id: string; name: string; venue_label: string; visible_until: string };
export type RoomSession = {
  event_id: string;
  name: string;
  venue_label: string;
  expires_at: string;
  visibility: Visibility;
  photo_mode: PhotoMode;
  server_now?: string;
  /** Server time minus phone time, in milliseconds. */
  clock_offset?: number;
};
export type Member = {
  user_id: string;
  first_name: string;
  age: number;
  vibe_tags: string[];
  photo_path: string | null;
  /** Small copy for the grid. */
  thumb_path: string | null;
};
export type Template = { id: number; category: string; text: string };
export type Allowance = { hour_left: number; event_left: number; next_at: string | null };
export type InboxCompliment = {
  id: string;
  sender_id: string;
  first_name: string;
  age: number;
  vibe_tags: string[];
  photo_path: string | null;
  text: string;
};
export type SentCompliment = {
  id: string;
  receiver_id: string;
  receiver_name: string;
  text: string;
  state: 'sent' | 'matched';
  match_id: string | null;
  /** Sent in the room you are in now. One per person per event. */
  this_event: boolean;
};
export type Match = {
  match_id: string;
  other_id: string;
  first_name: string;
  age: number;
  vibe_tags: string[];
  photo_path: string | null;
  compliment_text: string;
  compliment_from_me: boolean;
  last_body: string | null;
  last_at: string;
  last_from_me: boolean | null;
  unread: boolean;
};
export type MatchProfile = {
  user_id: string;
  first_name: string;
  age: number;
  vibe_tags: string[];
  bio: string;
  intent: Intent;
  photo_paths: string[];
};
export type Message = { id: string; client_id: string; sender_id: string; body: string; created_at: string };
export type Person = { user_id: string; first_name: string };
export type PastMatch = { match_id: string; other_id: string; first_name: string };
export type MyReport = { id: string; reason: ReportReason; status: 'received' | 'reviewed'; created_at: string };

export type ReportInput = {
  userId: string;
  reason: ReportReason;
  contextType: 'profile' | 'compliment' | 'chat';
  contextId?: string;
  details: string;
  block: boolean;
};

export const MESSAGE_PAGE = 50;

export class OfflineError extends Error {
  constructor() {
    super('offline');
  }
}

/** Everything the app can ask the server for. The server enforces every rule. */
export interface Api {
  /** Only in the separate demo app: what to type, because there is no email and no host screen. */
  demoHints?: { email: string; code: string; event: string; photos: string; selfie: string; report: string };
  userId(): Promise<string | null>;
  onAuthChange(listener: (userId: string | null) => void): () => void;
  sendCode(email: string): Promise<Result>;
  verifyCode(email: string, code: string): Promise<Result>;
  /** Leaves the room first. Fails if that cannot be done, because you would stay visible. */
  signOut(): Promise<Result>;
  /** Store reviewers only: addresses ending in @review.invalid. */
  signInWithPassword(email: string, password: string): Promise<Result>;
  /** An error class and component names. Never a message or anything about a person. */
  reportCrash(name: string, place: string): Promise<void>;

  me(): Promise<Me>;
  setBirthDate(date: string): Promise<Result>;
  updateProfile(patch: { first_name?: string; bio?: string; vibe_tags?: string[]; intent?: Intent }): Promise<Result>;
  setPreferences(gender: Gender, showMe: Gender[]): Promise<Result>;
  acceptTerms(version: string): Promise<Result>;
  completeOnboarding(): Promise<Result>;
  addPhoto(uri: string, position: number): Promise<Result>;
  deletePhoto(id: string): Promise<Result>;
  startVerification(): Promise<Result<{ id: string; pose_code: string }>>;
  submitSelfie(uri: string, requestId: string): Promise<Result>;
  mediaUrls(paths: string[]): Promise<Record<string, string>>;

  previewEvent(code: string): Promise<Result<EventPreview>>;
  joinEvent(ticket: string, visibility: Visibility, photoMode: PhotoMode): Promise<Result>;
  leaveEvent(): Promise<Result>;
  updateSession(visibility: Visibility, photoMode: PhotoMode): Promise<Result>;
  mySession(): Promise<RoomSession | null>;
  roomMembers(eventId: string): Promise<Member[]>;
  watchRoom(): Promise<Result>;

  templates(): Promise<Template[]>;
  allowance(): Promise<Allowance>;
  sendCompliment(receiverId: string, templateId: number): Promise<Result<{ matched: boolean; match_id: string | null }>>;
  inboxCompliments(): Promise<InboxCompliment[]>;
  respond(complimentId: string, accept: boolean): Promise<Result<{ match_id?: string }>>;
  sentCompliments(): Promise<SentCompliment[]>;

  matches(): Promise<Match[]>;
  matchProfile(matchId: string): Promise<MatchProfile | null>;
  /** One page, oldest first: the newest messages, or the ones just before a time. */
  messages(matchId: string, before?: string): Promise<Message[]>;
  sendMessage(matchId: string, clientId: string, body: string): Promise<Result>;
  markRead(matchId: string): Promise<Result>;
  unmatch(matchId: string): Promise<Result>;

  block(userId: string): Promise<Result>;
  unblock(userId: string): Promise<Result>;
  blocked(): Promise<Person[]>;
  pastMatches(): Promise<PastMatch[]>;
  report(input: ReportInput): Promise<Result>;
  myReports(): Promise<MyReport[]>;

  exportData(): Promise<unknown>;
  deleteAccount(): Promise<Result>;
  registerPushToken(token: string, platform: 'android' | 'ios'): Promise<Result>;
  removePushTokens(): Promise<Result>;
  hasPushToken(): Promise<boolean>;

  /** Calls back when something changed. Signals carry no data. */
  subscribe(topic: string, onChange: () => void): () => void;
}
