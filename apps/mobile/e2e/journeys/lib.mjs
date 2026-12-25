// The app in a real browser against the real local Supabase. `phone()` is one device, `person()` is one member.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { currentCode, db, MAIL, quickMember, rpc, serviceClient, signUpAdmin, sql, uniqueEmail, photoWithExif } from '../../../../supabase/tests-api/helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
export { assert, currentCode, db, rpc, signUpAdmin, sql, uniqueEmail };
export const APP = process.env.APP_URL ?? 'http://localhost:8090';
export const PHOTO = fileURLToPath(new URL('../photo.jpg', import.meta.url));
const OUT = process.env.E2E_OUT ?? 'test-results/journeys';
mkdirSync(OUT, { recursive: true });

let browser;
const phones = [];

const helpers = (p, name) => {
  const seen = (l) => l.filter({ visible: true }).last();
  const named = (role, n) => seen(p.getByRole(role, { name: n, exact: typeof n === 'string' }));
  const me = {
    p, name,
    button: (n) => named('button', n),
    tap: (n) => named('button', n).click(),
    pick: (role, n) => named(role, n).click(),
    field: (label) => seen(p.getByLabel(label, { exact: true })),
    type: (label, value) => me.field(label).fill(value),
    see: (text) => seen(p.getByText(text, typeof text === 'string' ? { exact: true } : {})).waitFor(),
    gone: async (locator) => { await p.waitForFunction(([n]) => ![...document.querySelectorAll('[role=button]')].some((e) => e.getAttribute('aria-label') === n && e.offsetParent), [locator]); },
    tab: (n) => p.getByRole('tab', { name: new RegExp(`^${n}`) }).filter({ visible: true }).click(),
    open: (path) => p.goto(APP + path),
    /** What is on screen, with the no-break spaces that keep last words together read as spaces. */
    text: () => p.evaluate(() => document.body.innerText.replaceAll('\u00a0', ' ')),
    offline: (yes) => p.context().setOffline(yes),
    /** Waits for the next step of onboarding to take taps. */
    settle: () => p.waitForTimeout(450),
  };
  return me;
};

/** Anything the page prints is a failure, unless the journey itself breaks the network. */
export async function phone(name, { width = 390, height = 844, ignore, ...options } = {}) {
  browser ??= await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const context = await browser.newContext({ viewport: { width, height }, permissions: ['camera'], reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const problems = [];
  const note = (text) => {
    if (/Reduced motion setting|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(text) || ignore?.test(text)) return;
    problems.push(text.slice(0, 300));
  };
  page.on('pageerror', (e) => note(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && note(m.text()));
  page.on('response', (r) => r.status() >= 500 && problems.push(`server error ${r.status()} from ${new URL(r.url()).pathname}`));
  phones.push({ name, page, problems });
  return helpers(page, name);
}

/** An approved member who is already signed in on a phone, with a real photo in storage. */
export async function person(name, gender = 'woman', options = {}) {
  const who = await quickMember(name, gender);
  const { error } = await serviceClient.storage.from('photos').upload(`${who.id}/main.jpg`, photoWithExif(), { contentType: 'image/jpeg' });
  if (error) throw error;
  const h = await phone(name, options);
  await signInAs(h, who);
  return Object.assign(h, { who, id: who.id, email: who.email });
}

export async function signInAs(h, who, path = '/home') {
  const { data } = await who.client.auth.getSession();
  await h.p.addInitScript((session) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('sb-127-auth-token', session);
    }
  }, JSON.stringify(data.session));
  await h.open(path);
}

export async function mailCode(email, after = 0) {
  for (let i = 0; i < 80; i++) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const fresh = found.messages?.find((m) => Date.parse(m.Created) >= after);
    if (fresh) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${fresh.ID}`)).json();
      const code = (msg.Text || msg.HTML).match(/\b\d{6}\b/);
      if (code) return code[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no sign-in email arrived');
}

export async function signIn(h, email) {
  await h.open('/');
  await h.tap('Get started');
  await h.type('Email', email);
  const after = Date.now() - 1000;
  await h.tap('Send me a code');
  await h.see('Check your email');
  await h.type('Code', await mailCode(email, after));
}

/** Types the code from the host's screen and joins. */
export async function joinRoom(h, eventId, { visibility = 'Open', photo = 'Show my photo', eventName = 'API Fest' } = {}) {
  await h.tap('Type the event code');
  await h.type('Event code', await currentCode(eventId));
  await h.tap('Continue');
  await h.see('Join the room');
  await h.pick('radio', new RegExp(`^${visibility}`));
  await h.pick('radio', new RegExp(`^${photo}`));
  await h.tap('Join');
  await h.button('Leave').waitFor();
  await h.see(eventName);
}

export async function compliment(h, name, line = 'That outfit is a whole mood.') {
  await h.button(new RegExp(`^${name}, `)).click();
  await h.tap(`Compliment ${name}`);
  await h.pick('radio', line);
  await h.tap('Send');
  await h.see('Sent');
  await h.see(/^You said/); // back on their profile
  await h.tap('Back');
  await h.button('Leave').waitFor();
}

/** The answers of one server function, as this phone received them. */
export function answers(h, name) {
  const seen = [];
  h.p.on('response', async (r) => {
    if (r.url().endsWith(`/rpc/${name}`) && r.request().method() === 'POST') seen.push(await r.json().catch(() => null));
  });
  return seen;
}

export const until = async (what, check, ms = 15_000) => {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 200));
  }
};

/** Runs one journey, keeps a last picture of every phone if it fails, and fails on anything a page printed. */
export const journey = (title, work) => async (t) => {
  try {
    await work(t);
    const bad = phones.flatMap((x) => x.problems.map((text) => `${x.name}: ${text}`));
    assert.deepEqual([...new Set(bad)], [], 'nothing printed to the console');
  } catch (e) {
    for (const x of phones) await x.page.screenshot({ path: `${OUT}/${title.replace(/\W+/g, '-').slice(0, 50)}-${x.name}.png` }).catch(() => undefined);
    throw e;
  } finally {
    for (const x of phones.splice(0)) await x.page.context().close().catch(() => undefined);
  }
};
export const done = async () => {
  await browser?.close();
  await db.end();
};
