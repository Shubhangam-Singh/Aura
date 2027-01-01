// Moderator, host and a person deleting their account, in a real browser against the local stack.
// Needs: `pnpm db:start`, `pnpm --filter @aura/web build && pnpm --filter @aura/web start`, Playwright with Chromium.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { db, fn, join, rpc, signUpWithCode, sql, totp, uniqueEmail, uploadRaw, MAIL } from '../../../supabase/tests-api/helpers.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = require.resolve('axe-core/axe.min.js');
const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const code4 = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTVWXYZ23456789'[Math.floor(Math.random() * 30)]).join('');
const OUT = process.argv[2] ?? 'test-results/admin';
mkdirSync(OUT, { recursive: true });

async function register(name, gender) {
  const me = await signUpWithCode(uniqueEmail(name.toLowerCase()));
  await rpc(me, 'set_birth_date', { p_date: '2001-05-05' });
  await rpc(me, 'update_profile', { p_first_name: name, p_vibe_tags: ['music', 'dance', 'chai'], p_intent: 'open' });
  await rpc(me, 'set_preferences', { p_gender: gender, p_show_me: ['woman', 'man'] });
  await fn(me, 'register-photo', { upload_path: await uploadRaw(me), position: 1 });
  const v = await rpc(me, 'start_verification');
  await fn(me, 'register-selfie', { upload_path: await uploadRaw(me), request_id: v.id });
  await rpc(me, 'accept_terms', { p_version: '1' });
  assert.equal((await rpc(me, 'complete_onboarding')).ok, true);
  return me;
}

async function mailCode(email, after) {
  for (let i = 0; i < 60; i++) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const fresh = found.messages?.find((m) => Date.parse(m.Created) >= after);
    if (fresh) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${fresh.ID}`)).json();
      return (msg.Text || msg.HTML).match(/\b\d{6}\b/)[0];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('no email');
}

async function webSignIn(page, email) {
  await new Promise((r) => setTimeout(r, 1100)); // one code per second per address
  const after = Date.now() - 500;
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabel('Code').fill(await mailCode(email, after));
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const browser = await chromium.launch();
const problems = [];
let shots = 0;
const shot = async (page, name) => {
  await page.waitForTimeout(400);
  const base = `${OUT}/${String(++shots).padStart(2, '0')}-${name}`;
  await page.screenshot({ path: `${base}.png`, fullPage: true });
  await page.addScriptTag({ path: axe });
  const found = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 120)).join(' | ')}`));
  for (const f of found) problems.push(`${name}: ${f}`);
  // The same screen on a phone, checked for anything that sticks out sideways.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 1) problems.push(`${name}: ${wide}px too wide on a phone`);
  await page.screenshot({ path: `${base}-phone.png`, fullPage: true });
  await page.setViewportSize(size);
};
async function tab() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text()) && problems.push(m.text()));
  return page;
}

try {
  await sql("update public.verification_requests set status='cancelled' where status='pending'");
  await sql("update public.reports set status='reviewed' where status='received'");
  const asha = await register('Asha', 'woman');
  const vik = await register('Vik', 'man');
  const modEmail = uniqueEmail('mod');
  const mod = await signUpWithCode(modEmail);

  // Not on the list: nothing.
  const admin = await tab();
  await admin.goto(`${WEB}/admin`);
  await admin.getByLabel('Email').waitFor();
  await shot(admin, 'sign-in');
  await webSignIn(admin, modEmail);
  await admin.getByText(/This account is not a moderator/).waitFor();
  await sql('insert into private.admins (user_id) values ($1)', [mod.id]);
  await admin.reload();

  await admin.getByText('Scan this with an authenticator app').waitFor();
  await shot(admin, 'authenticator');
  const secret = await admin.locator('code').innerText();
  await admin.getByLabel('Authenticator code').fill(totp(secret));
  await admin.getByRole('button', { name: 'Continue' }).click();

  await admin.getByText('No open reports').waitFor();
  await shot(admin, 'reports-empty');
  await admin.getByRole('tab', { name: /Selfie checks/ }).click();
  await admin.getByText(/1 of 2 waiting/).waitFor();
  await admin.getByAltText('Selfie', { exact: true }).waitFor();
  await admin.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  await shot(admin, 'selfie-queue');
  await admin.keyboard.press('r');
  await admin.getByText('Write a reason first.').waitFor();
  assert.equal(await admin.locator('#reason').inputValue(), '', 'the shortcut is not typed into the reason');
  await admin.getByRole('heading', { name: 'Moderation' }).click();
  const ready = () => admin.locator('button:not([disabled])', { hasText: 'Approve' }).waitFor();
  await ready();
  // A decision that fails keeps the same person on screen, so trying again cannot approve somebody else.
  await admin.route('**/rpc/admin_review_verification', (r) => r.abort(), { times: 1 });
  const name = await admin.locator('.card h2').first().innerText();
  await admin.keyboard.press('a');
  await admin.getByText(/That did not work/).waitFor();
  assert.equal(await admin.locator('.card h2').first().innerText(), name);
  // A key held down decides about one person only.
  await admin.keyboard.down('a');
  for (let i = 0; i < 8; i++) { await admin.waitForTimeout(100); await admin.keyboard.down('a'); }
  await admin.keyboard.up('a');
  await admin.getByText(/1 of 1 waiting/).waitFor();
  await ready();
  await admin.keyboard.press('a');
  await admin.getByText('Nothing waiting').waitFor();
  await admin.getByText(/: approved/).waitFor();

  await admin.getByRole('tab', { name: 'Events' }).click();
  await admin.getByRole('button', { name: 'New event' }).click();
  const eventName = `Web Night ${Date.now() % 100000}`;
  await admin.getByLabel('Name', { exact: true }).fill(eventName);
  await shot(admin, 'event-form');
  await admin.getByLabel('Venue').fill('Open air theatre');
  const local = (ms) => new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await admin.getByLabel('Starts').fill(local(Date.now() - 600000));
  await admin.getByLabel('Status').selectOption('live');
  assert.equal(await admin.getByLabel('Only this email domain').inputValue(), 'college.test', 'pilot domain prefilled');
  await admin.getByRole('button', { name: 'Save' }).click();
  const card = admin.locator('.card', { hasText: eventName });
  await card.locator('summary').click();
  await card.waitFor();
  await card.getByLabel('Add a host by email').fill(asha.email);
  await card.getByRole('button', { name: 'Add host' }).click();
  await card.getByRole('button', { name: `Remove host ${asha.email}` }).waitFor();
  await card.getByRole('button', { name: 'Totals' }).click();
  await card.getByText('People who joined').waitFor();
  await shot(admin, 'events');
  const [{ id: eventId }] = await sql('select id from public.events where name=$1', [eventName]);

  const [{ id: posterId }] = await sql(`insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, capacity, join_mode, allowed_email_domain)
    values ('${code4()}', 'Poster Night', 'Hall', now(), now()+interval '3 hours', 'draft', 50, 'poster', 'college.test') returning id`);
  await sql('insert into private.event_secrets (event_id) values ($1)', [posterId]);
  await sql('insert into private.event_hosts (event_id, user_id) select $1, id from auth.users where email=$2', [posterId, asha.email]);

  // The host sees a code and a count, never names.
  const host = await tab();
  await host.goto(`${WEB}/host/${eventId}`);
  await webSignIn(host, asha.email);
  await host.getByAltText('QR code to join the event').waitFor();
  const code = (await host.locator('.code').innerText()).replace(/\s/g, '');
  const preview = await rpc(vik, 'preview_event', { p_code: code });
  assert.equal(preview.ok, true, 'the code on screen joins');
  assert.equal((await rpc(vik, 'join_event', { p_ticket: preview.ticket, p_visibility: 'open', p_photo_mode: 'photo' })).ok, true);
  await host.getByText('1 in the room').waitFor();
  assert.ok(!(await host.content()).includes('Vik'), 'no names on the host screen');
  await shot(host, 'host');
  await host.context().setOffline(true);
  await host.getByText('Waiting for a new code…').waitFor({ timeout: 60_000 });
  await host.getByText(/Connection lost/).waitFor();
  assert.equal(await host.getByAltText('QR code to join the event').count(), 0, 'no expired code left up');
  await shot(host, 'host-offline');
  await host.context().setOffline(false);
  await host.getByAltText('QR code to join the event').waitFor();

  // A report, handled.
  const preview2 = await join(asha, eventId);
  assert.equal(preview2.ok, true);
  assert.equal((await rpc(asha, 'report_user', { p_reported_id: vik.id, p_reason: 'threats', p_details: 'Said something scary', p_block: false })).ok, true);
  await admin.getByRole('tab', { name: /Reports/ }).click();
  await admin.getByText('URGENT').waitFor();
  await shot(admin, 'report-queue');
  await admin.getByRole('button', { name: /^Review: Threats/ }).click();
  await admin.getByText('“Said something scary”').waitFor();
  // The numbers refresh every 20 seconds. Someone who is writing further down, here on a phone, stays where they are.
  const wide = admin.viewportSize();
  await admin.setViewportSize({ width: 390, height: 600 });
  await admin.getByLabel('What you decided').scrollIntoViewIfNeeded();
  await admin.getByLabel('What you decided').fill('Still writing');
  const writingAt = await admin.evaluate(() => window.scrollY);
  assert.ok(writingAt > 200, `the note is further down (${writingAt})`);
  await admin.waitForResponse((r) => r.url().includes('/rpc/admin_counts'), { timeout: 30_000 });
  await admin.waitForTimeout(400);
  assert.equal(await admin.evaluate(() => window.scrollY), writingAt, 'the page stays where it was while the numbers refresh');
  await admin.setViewportSize(wide);
  await admin.getByRole('button', { name: 'Suspend' }).click();
  await admin.getByText('Write a reason first.').waitFor();
  await admin.getByLabel('Reason (needed for every action)').fill('Threat confirmed');
  await admin.getByRole('button', { name: 'Suspend' }).click();
  await shot(admin, 'confirm-suspend');
  assert.equal(await admin.evaluate(() => document.activeElement?.textContent), 'Cancel', 'the safe answer has the focus');
  await admin.getByRole('dialog').getByRole('button', { name: 'Suspend' }).click();
  await admin.getByText('Suspended: Vik').waitFor();
  await admin.getByRole('heading', { name: 'Vik · suspended' }).waitFor();
  await shot(admin, 'report-detail');
  await admin.getByLabel('What you decided').fill('Suspended');
  await admin.getByRole('button', { name: 'Mark reviewed' }).click();
  await admin.getByText('No open reports').waitFor();

  // The suspended account can be found again.
  await admin.getByRole('tab', { name: 'People' }).click();
  await admin.getByText(/Vik · suspended/).first().waitFor();
  await shot(admin, 'people');

  // A poster is printed before the event. Its code must not look as if it works already.
  await sql("update public.events set status='draft', starts_at=now()+interval '3 hours', ends_at=now()+interval '6 hours', join_mode='poster' where id=$1", [posterId]);
  const poster = await tab();
  await poster.goto(`${WEB}/host/${posterId}`);
  await webSignIn(poster, asha.email);
  await poster.getByText(/^This event is not live yet/).waitFor();
  await poster.getByRole('button', { name: 'New poster code' }).click();
  await poster.getByRole('dialog').getByRole('button', { name: 'Make a new code' }).click();
  await poster.getByText(/This code does not work yet\. This event is not live yet/).waitFor();
  const posterCode = (await poster.locator('.code').innerText()).replace(/\s/g, '');
  assert.equal((await rpc(vik, 'preview_event', { p_code: posterCode })).error, 'invalid_code');
  const [qr, words] = await Promise.all([poster.locator('.qr').boundingBox(), poster.locator('.side').boundingBox()]);
  assert.ok(words.x >= qr.x + qr.width || words.y >= qr.y + qr.height, 'nothing lies on the QR code');
  await shot(poster, 'host-poster-early');
  await sql("update public.events set status='live' where id=$1", [posterId]);
  await poster.getByText(/This code does not work yet\. People can join from/).waitFor();
  assert.equal((await rpc(vik, 'preview_event', { p_code: posterCode })).error, 'invalid_code');
  await sql('update public.events set starts_at=now() where id=$1', [posterId]);
  await poster.getByText(/does not work yet/).waitFor({ state: 'detached' });
  assert.equal((await rpc(vik, 'preview_event', { p_code: posterCode })).ok, true);

  // The end of the event: the room empties, and the host screen says so.
  assert.equal((await sql('select count(*)::int as n from public.room_sessions where event_id=$1 and left_at is null', [eventId]))[0].n, 1);
  await admin.getByRole('tab', { name: 'Events' }).click();
  await admin.locator('.card', { hasText: eventName }).getByRole('button', { name: 'End now' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'End the event' }).click();
  await admin.getByText('Event ended').waitFor();
  await host.getByText('This event has ended').waitFor();
  assert.equal(await host.getByAltText('QR code to join the event').count(), 0);
  await shot(host, 'host-ended');
  assert.equal((await sql('select count(*)::int as n from public.room_sessions where event_id=$1 and left_at is null', [eventId]))[0].n, 0);

  // Deleting an account from the web.
  const bye = await tab();
  await bye.goto(`${WEB}/delete-account`);
  await webSignIn(bye, asha.email);
  await bye.getByLabel('Type DELETE to confirm').fill('DELETE');
  await shot(bye, 'delete-account');
  await bye.getByRole('button', { name: 'Delete my account' }).click();
  await bye.getByText('Your account and data have been deleted.').waitFor();
  assert.equal((await sql('select count(*)::int as n from auth.users where id=$1', [asha.id]))[0].n, 0);
  // The same address can start again, as a new person.
  await new Promise((r) => setTimeout(r, 1100));
  const back = await signUpWithCode(asha.email);
  assert.notEqual(back.id, asha.id);
  assert.equal((await rpc(back, 'get_me')).state, 'onboarding');

  await bye.goto(`${WEB}/legal/privacy`);
  await bye.getByText(/DRAFT: needs review by a lawyer/).waitFor();
  await shot(bye, 'privacy');
  await bye.goto(WEB);
  await shot(bye, 'landing');
  await bye.goto(`${WEB}/nothing-here`);
  await shot(bye, 'not-found');
  console.log('ADMIN JOURNEY PASSED', shots, 'screenshots');
} finally {
  if (problems.length) {
    console.log('PAGE PROBLEMS:\n' + [...new Set(problems)].join('\n'));
    process.exitCode = 1;
  }
  for (const [i, c] of browser.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${OUT}/zz-last-${i}.png` }).catch(() => {});
  await browser.close();
  await db.end();
}
