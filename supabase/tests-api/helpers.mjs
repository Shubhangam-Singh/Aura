// Drives the local stack the way the app does: real HTTP, real sign-in codes.
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

const root = new URL('../..', import.meta.url).pathname;
const status = JSON.parse(
  execFileSync('bash', ['scripts/supabase.sh', 'status', '-o', 'json'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString().match(/\{[\s\S]*\}/)[0],
);
export const API = status.API_URL;
export const ANON = status.ANON_KEY;
export const SERVICE = status.SERVICE_ROLE_KEY;
export const MAIL = status.MAILPIT_URL ?? status.INBUCKET_URL;

export const db = new pg.Pool({ connectionString: status.DB_URL, max: 4 });
export const sql = async (text, params) => (await db.query(text, params)).rows;

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const newClient = () => createClient(API, ANON, opts);
export const serviceClient = createClient(API, SERVICE, opts);

export const uniqueEmail = (name, domain = 'college.test') => `${name}-${randomUUID().slice(0, 8)}@${domain}`;

async function mailedCode(email) {
  // Up to 30 s: the mail server is slow just after it starts.
  for (let i = 0; i < 120; i++) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (found.messages?.length) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
      const code = (msg.Text || msg.HTML).match(/\b\d{6}\b/);
      if (code) return code[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no sign-in email arrived');
}

export async function signUpWithCode(email) {
  const client = newClient();
  const sent = await client.auth.signInWithOtp({ email });
  if (sent.error) throw sent.error;
  const { data, error } = await client.auth.verifyOtp({ email, token: await mailedCode(email), type: 'email' });
  if (error) throw error;
  return { client, id: data.user.id, email, token: data.session.access_token };
}

/** Fast path for tests that need many people: admin API plus direct SQL, no emails. */
export async function quickMember(name, gender = 'woman', domain = 'college.test') {
  const email = uniqueEmail(name, domain);
  const made = await serviceClient.auth.admin.generateLink({ type: 'magiclink', email });
  if (made.error) throw made.error;
  const id = made.data.user.id;
  await sql(`update public.profiles set first_name=$2, vibe_tags='{music,chai,film}', intent='open', status='active',
             verification_status='approved' where id=$1`, [id, name]);
  await sql(`update public.profile_private set date_of_birth='2000-01-01', gender=$2, show_me='{woman,man,nonbinary}',
             terms_version='1', terms_accepted_at=now() where user_id=$1`, [id, gender]);
  await sql(`insert into public.profile_photos (user_id, storage_path, position, moderation_status)
             values ($1::uuid, $1::uuid::text || '/main.jpg', 1, 'approved')`, [id]);
  const client = newClient();
  const login = await client.auth.verifyOtp({ email, token: made.data.properties.email_otp, type: 'email' });
  if (login.error) throw login.error;
  return { client, id, email };
}

export async function rpc(who, name, args) {
  const { data, error } = await who.client.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
}

export async function newEvent({ capacity = 500, domain = null } = {}) {
  const [e] = await sql(
    `insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, capacity, allowed_email_domain)
     values (private.code_from_bytes(extensions.gen_random_bytes(4), 4), 'API Fest', 'Quad',
             now() - interval '1 hour', now() + interval '6 hours', 'live', $1, $2) returning id`, [capacity, domain]);
  await sql('insert into private.event_secrets (event_id) values ($1)', [e.id]);
  return e.id;
}

export const currentCode = async (eventId) =>
  (await sql(`select short_code || private.window_token(id, private.current_window()) as c from public.events where id=$1`,
    [eventId]))[0].c;

export async function join(who, eventId, visibility = 'open', photo = 'photo') {
  const preview = await rpc(who, 'preview_event', { p_code: await currentCode(eventId) });
  if (!preview.ok) return preview;
  return rpc(who, 'join_event', { p_ticket: preview.ticket, p_visibility: visibility, p_photo_mode: photo });
}

export function totp(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...base32.replace(/=+$/, '')].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const h = createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export async function signUpAdmin() {
  const admin = await signUpWithCode(uniqueEmail('mod'));
  await sql('insert into private.admins (user_id) values ($1)', [admin.id]);
  const enrolled = await admin.client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'test' });
  if (enrolled.error) throw enrolled.error;
  const verified = await admin.client.auth.mfa.challengeAndVerify({
    factorId: enrolled.data.id, code: totp(enrolled.data.totp.secret),
  });
  if (verified.error) throw verified.error;
  return admin;
}

// A real 16x16 JPEG with an EXIF block carrying a marker string, like a phone photo with GPS.
export const EXIF_MARKER = 'GPS-12.9692N-79.1559E';
const PIXELS =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAfEAAABAcBAAAAAAAAAAAAAAAGERIUAAETFiRDUWH/xAAVAQEBAAAAAAAAAAAAAAAAAAAHCP/EACURAAABCgcAAAAAAAAAAAAAAAAREhUWJSYyM1LwU2RlgoOSk//aAAwDAQACEQMRAD8AsQqFbmdZTagnWtRn7LkBUFbZa5TmurWhJF7PsAqKrZdYrmunYhJH5PsBUKrma4ragrYtRl5LkE7MRmY3VdYbKKJfJctK4sL1m2aP/9k=';
export function photoWithExif() {
  const base = Buffer.from(PIXELS, 'base64');
  const body = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from(EXIF_MARKER)]);
  const head = Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]);
  return Buffer.concat([base.subarray(0, 2), head, body, base.subarray(2), Buffer.from('trailing-' + EXIF_MARKER)]);
}

export async function uploadRaw(who, bytes = photoWithExif()) {
  const path = `${who.id}/${randomUUID()}.jpg`;
  const { error } = await who.client.storage.from('uploads').upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function fn(who, name, body) {
  const { data, error } = await who.client.functions.invoke(name, { body });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    return detail ?? { ok: false, error: error.message };
  }
  return data;
}
