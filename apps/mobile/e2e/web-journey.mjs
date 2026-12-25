// Two people use the web build of the app against the local stack.
// Needs: `pnpm db:start`, `pnpm --filter @aura/mobile web`, and Playwright with Chromium.
// Run: node apps/mobile/e2e/web-journey.mjs <screenshot folder>
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { db, newEvent, currentCode, signUpAdmin, sql, rpc, uniqueEmail, MAIL, photoWithExif } from '../../../supabase/tests-api/helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL ?? 'http://localhost:8081';
const OUT = process.argv[2] ?? 'test-results/web';
mkdirSync(OUT, { recursive: true });
const PHOTO = `${OUT}/photo.jpg`;
writeFileSync(PHOTO, photoWithExif());

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const problems = [];

async function phone(name, size = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport: size, permissions: ['camera'] });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${name} console: ${m.text().slice(0, 200)}`));
  return page;
}
const visible = (locator) => locator.filter({ visible: true }).last();
const button = (p, name) => visible(p.getByRole('button', { name, exact: typeof name === 'string' }));
const tap = (p, name) => button(p, name).click();
const choose = (p, role, name) => visible(p.getByRole(role, { name, exact: typeof name === 'string' })).click();
const type = (p, label, value) => visible(p.getByLabel(label, { exact: true })).fill(value);
const see = (p, text) => visible(p.getByText(text)).waitFor();
let shots = 0;
const shot = async (p, name) => {
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${String(++shots).padStart(2, '0')}-${name}.png` });
};

async function code(email) {
  for (let i = 0; i < 60; i++) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (found.messages?.length) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
      return (msg.Text || msg.HTML).match(/\b\d{6}\b/)[0];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('no email');
}

async function signUp(page, name, gender, show, snap = false) {
  const email = uniqueEmail(name.toLowerCase());
  await page.goto(APP, { timeout: 180_000 });
  await button(page, 'Get started').waitFor({ timeout: 180_000 });
  if (snap) await shot(page, 'welcome');
  await tap(page, 'Get started');
  await type(page, 'Email', email);
  await tap(page, 'Send me a code');
  await see(page, /We sent a 6 digit code/);
  if (snap) await shot(page, 'code');
  await type(page, 'Code', await code(email));

  await see(page, 'When were you born?');
  await type(page, 'Day', '5');
  await type(page, 'Month', '3');
  await type(page, 'Year', '2003');
  if (snap) await shot(page, 'birth-date');
  await tap(page, 'Continue');
  await tap(page, /^Yes, I am/);
  await see(page, 'What is your first name?');
  await type(page, 'First name', name);
  await tap(page, 'Continue');
  await see(page, 'Who do you want to see?');
  await choose(page, 'radio', gender);
  await choose(page, 'checkbox', show);
  if (snap) await shot(page, 'preferences');
  await tap(page, 'Continue');
  await see(page, 'Add your photos');
  const chooser = page.waitForEvent('filechooser');
  await tap(page, 'Add main photo');
  await (await chooser).setFiles(PHOTO);
  await see(page, 'Waiting for a check');
  if (snap) await shot(page, 'photos');
  // Closing and reopening resumes at the same place.
  if (snap) {
    await page.reload();
    await see(page, 'Add your photos');
  }
  await tap(page, 'Continue');
  await see(page, 'Pick three vibes');
  for (const tag of ['Music', 'Chai', 'Dance']) await tap(page, tag);
  if (snap) await shot(page, 'tags');
  await tap(page, 'Continue');
  await see(page, 'What are you open to?');
  await choose(page, 'radio', 'Seeing where it goes');
  await tap(page, 'Continue');
  await see(page, 'Selfie check');
  await button(page, 'Take selfie').waitFor();
  await page.waitForTimeout(1500);
  await tap(page, 'Take selfie');
  await button(page, 'Send for checking').waitFor();
  if (snap) await shot(page, 'selfie');
  await tap(page, 'Send for checking');
  await see(page, 'Before you join in');
  if (snap) await shot(page, 'terms');
  await tap(page, 'I agree');
  await see(page, `Hi, ${name}`);
  await see(page, 'Photo check waiting');
  if (snap) await shot(page, 'home-pending');
  const [{ id }] = await sql('select id from auth.users where email=$1', [email]);
  return { id, email };
}

try {
  const asha = await phone('asha');
  const vik = await phone('vik', { width: 320, height: 640 });
  const a = await signUp(asha, 'Asha', 'Woman', 'Men', true);
  const v = await signUp(vik, 'Vik', 'Man', 'Women');

  const mod = await signUpAdmin();
  for (const item of await rpc(mod, 'admin_verification_queue')) {
    if ([a.id, v.id].includes(item.user_id)) await rpc(mod, 'admin_review_verification', { p_id: item.id, p_approve: true, p_photo_ids: item.photo_ids });
  }
  const event = await newEvent();

  for (const [page, snap] of [[asha, true], [vik, false]]) {
    await page.reload();
    await button(page, 'Enter code instead').click();
    await type(page, 'Event code', await currentCode(event));
    await tap(page, 'Continue');
    await see(page, 'Join the room');
    assert.equal(await button(page, 'Join').getAttribute('aria-disabled'), 'true', 'nothing preselected');
    await choose(page, 'radio', /^Open/);
    await choose(page, 'radio', 'Show my photo');
    if (snap) await shot(page, 'join');
    await tap(page, 'Join');
    await see(page, 'API Fest');
  }
  await asha.reload();
  await button(asha, /^Vik, /).waitFor();
  await shot(asha, 'room');
  await button(asha, /^Vik, /).click();
  await button(asha, 'Compliment').waitFor();
  await shot(asha, 'person');
  await tap(asha, 'Block, report and more for Vik');
  await shot(asha, 'safety-menu');
  await tap(asha, 'Close');
  await tap(asha, 'Compliment');
  await choose(asha, 'radio', 'That outfit is a whole mood.');
  await see(asha, /Vik will see your name, photo/);
  await shot(asha, 'compose');
  await tap(asha, 'Send');
  await see(asha, 'Sent');

  await vik.reload();
  await visible(vik.getByText('Inbox', { exact: true })).click();
  await button(vik, 'Say hi to Asha').waitFor();
  await shot(vik, 'inbox-small-phone');
  await tap(vik, 'Say hi to Asha');
  await see(vik, 'You and Asha');
  await vik.waitForTimeout(700);
  await vik.screenshot({ path: `${OUT}/${String(++shots).padStart(2, '0')}-match.png` });
  await visible(vik.getByLabel('Message', { exact: true })).waitFor();
  await type(vik, 'Message', 'Hey! Loved that. http://example.com');
  await tap(vik, 'Send');
  await see(vik, 'Sent');
  await shot(vik, 'chat-small-phone');

  await asha.goto(APP);
  await visible(asha.getByText('Inbox', { exact: true })).click();
  await button(asha, /^Chat with Vik/).click();
  await see(asha, /Loved that/);
  assert.equal(await asha.getByRole('link').count(), 0, 'links are not tappable');
  await type(asha, 'Message', 'See you at the food stalls?');
  await tap(asha, 'Send');
  await see(vik, /food stalls/); // arrives without a reload
  await shot(asha, 'chat');

  // Offline: a send fails, then retries once.
  await asha.context().setOffline(true);
  await type(asha, 'Message', 'sent while offline');
  await tap(asha, 'Send');
  await button(asha, /Not sent/).waitFor();
  await see(asha, /You are offline/);
  await shot(asha, 'chat-offline');
  await asha.context().setOffline(false);
  await button(asha, /Not sent/).click();
  await see(vik, 'sent while offline');
  const [{ n }] = await sql("select count(*)::int as n from public.messages where body='sent while offline'");
  assert.equal(n, 1);

  await asha.goto(`${APP}/me`);
  await button(asha, 'Delete account').waitFor();
  await shot(asha, 'me');
  await tap(asha, 'Safety centre');
  await see(asha, 'Stay safe');
  await shot(asha, 'safety-centre');

  // Report and block from the chat.
  await vik.goto(APP);
  await visible(vik.getByText('Inbox', { exact: true })).click();
  await button(vik, /^Chat with Asha/).click();
  await visible(vik.getByLabel('Message', { exact: true })).waitFor();
  await tap(vik, 'Block, report and more for Asha');
  await tap(vik, 'Report Asha');
  await choose(vik, 'radio', 'Harassment');
  await shot(vik, 'report');
  await tap(vik, 'Send report');
  await see(vik, 'Report received');
  await asha.goto(APP);
  await visible(asha.getByText('Inbox', { exact: true })).click();
  await see(asha, 'No chats yet');
  await shot(asha, 'after-block');

  await asha.goto(`${APP}/me`);
  await tap(asha, 'Delete account');
  await tap(asha, 'Delete everything');
  await button(asha, 'Get started').waitFor();
  assert.equal((await sql('select count(*)::int as n from auth.users where id=$1', [a.id]))[0].n, 0);
  console.log('JOURNEY PASSED', shots, 'screenshots');
} finally {
  if (problems.length) console.log('PAGE PROBLEMS:\n' + [...new Set(problems)].slice(0, 25).join('\n'));
  for (const [i, c] of browser.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${OUT}/zz-last-${i}.png` }).catch(() => {});
  await browser.close();
  await db.end();
}
