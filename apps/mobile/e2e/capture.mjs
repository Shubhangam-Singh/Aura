// Pictures of every screen in every state, from the demo. Also reports console problems and content that sticks out sideways.
// Needs: EXPO_PUBLIC_DEMO_MODE=1 pnpm --filter @aura/mobile exec expo start --web --port 8082
// Set SHARP=2 for pictures people will look at.
// Set AXE=1 to also run the accessibility checks on every state, contrast included.
// Run:   node apps/mobile/e2e/capture.mjs <folder> [390x844,320x640] [part of a name] [text scale, such as 2]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = process.env.AXE ? require.resolve('axe-core/axe.min.js') : null;
const [out = 'test-results/screens', sizes = '390x844,320x640', only = '', scale = '1'] = process.argv.slice(2);
const APP = process.env.APP_URL ?? 'http://localhost:8082';
export const PHOTO = fileURLToPath(new URL('./photo.jpg', import.meta.url));

const helpers = (p) => {
  const seen = (l) => l.filter({ visible: true }).last();
  const named = (role, name) => seen(p.getByRole(role, { name, exact: typeof name === 'string' }));
  return {
    p,
    button: (name) => named('button', name),
    tap: (name) => named('button', name).click(),
    pick: (role, name) => named(role, name).click(),
    type: (label, value) => seen(p.getByLabel(label, { exact: true })).fill(value),
    see: (text) => seen(p.getByText(text)).waitFor(),
    wait: (ms) => p.waitForTimeout(ms),
    scroll: async (y) => { await p.mouse.move(100, 320); await p.mouse.wheel(0, y); },
  };
};

const code = async (h) => { await h.type('Email', 'asha@college.test'); await h.tap('Send me a code'); await h.see('Check your email'); };
const signedUp = async (h) => { await code(h); await h.type('Code', '123456'); await h.see('When were you born?'); };
const join = '/join?code=PARTYNGHT7&demo=home';

/** [name, link, what to do before the picture] */
const SHOTS = [
  ['welcome', '/'],
  ['email', '/sign-in'],
  ['email-wrong', '/sign-in', async (h) => h.type('Email', 'asha@')],
  ['email-busy', '/sign-in?net=slow', async (h) => { await h.type('Email', 'asha@college.test'); await h.tap('Send me a code'); await h.wait(300); }],
  ['code', '/sign-in', code],
  ['code-wrong', '/sign-in?refuse=verifyCode:wrong_email_code', async (h) => { await code(h); await h.type('Code', '123456'); }],
  ['birth-locked', '/onboarding?demo=part-way', async (h) => { for (let i = 0; i < 2; i++) { await h.wait(400); await h.tap('Back'); } }],
  ['tags', '/onboarding?demo=tags', async (h) => { await h.wait(500); await h.tap('Continue'); }],
  ['tags-two', '/onboarding?demo=tags', async (h) => { await h.wait(500); await h.tap('Continue'); await h.wait(400); await h.tap('Music'); await h.tap('Chai'); }],
  ['intent', '/onboarding?demo=intent'],
  ['selfie', '/onboarding?demo=selfie', async (h) => h.wait(1200)],
  ['selfie-taken', '/onboarding?demo=selfie', async (h) => { await h.wait(1500); await h.tap('Take selfie'); await h.see('Take it again'); }],
  ['selfie-help', '/onboarding?demo=selfie', async (h) => { await h.wait(800); await h.pick('link', 'How this works'); }],
  ['selfie-sent', '/onboarding?demo=terms', async (h) => { await h.wait(400); await h.tap('Back'); }],
  ['terms', '/onboarding?demo=terms'],
  ['step-menu', '/onboarding?demo=part-way', async (h) => { await h.wait(400); await h.tap('More'); }],
  ['birth', '/sign-in', signedUp],
  ['birth-confirm', '/sign-in', async (h) => { await signedUp(h); await h.type('Day', '5'); await h.type('Month', '3'); await h.type('Year', '2003'); await h.tap('Continue'); }],
  ['preferences', '/onboarding?demo=part-way'],
  ['photos', '/onboarding?demo=part-way', async (h) => { await h.pick('radio', 'Woman'); await h.pick('checkbox', 'Men'); await h.tap('Continue'); await h.see('Add your photos'); }],
  ['photos-two', '/onboarding?demo=part-way', async (h) => {
    await h.pick('radio', 'Woman'); await h.pick('checkbox', 'Men'); await h.tap('Continue');
    for (const n of [/main photo/i, /photo 2/i]) { const c = h.p.waitForEvent('filechooser'); await h.tap(n); await (await c).setFiles(PHOTO); await h.wait(500); }
  }],
  ['selfie-rejected', '/onboarding?demo=selfie-rejected', async (h) => h.wait(1200)],
  ['home', '/home?demo=home'],
  ['home-waiting', '/home?demo=waiting'],
  ['home-selfie-needed', '/home?demo=selfie-needed'],
  ['home-rejected', '/home?demo=home-rejected'],
  ['home-photo-rejected', '/home?demo=photo-rejected'],
  ['home-loading', '/home?demo=home&net=loading'],
  ['home-offline', '/home?demo=home&net=offline', async (h) => h.see('No connection')],
  ['enter-code', '/scan?demo=home'],
  ['enter-code-wrong', '/scan?demo=home', async (h) => { await h.type('Event code', 'nope'); await h.tap('Continue'); }],
  ['join', join],
  ['join-chosen', join, async (h) => { await h.pick('radio', /^Quiet/); await h.pick('radio', /^Aura only/); }],
  ['join-photo', join, async (h) => { await h.pick('radio', /^Open/); await h.pick('radio', /^Show my photo/); await h.scroll(900); }],
  ['join-bad-code', '/join?code=ABCDEFGHJK&demo=home'],
  ['join-full', `${join}&refuse=room_full`],
  ['room', '/home?demo=room'],
  ['room-scrolled', '/home?demo=room', async (h) => { await h.button(/^Riya, /).waitFor(); await h.scroll(600); }],
  ['room-quiet', '/home?demo=quiet'],
  ['room-few', '/home?demo=few'],
  ['room-one', '/home?demo=one'],
  ['room-empty', '/home?demo=empty'],
  ['room-many', '/home?demo=many', async (h) => { await h.button(/^Riya, /).waitFor(); await h.scroll(5000); }],
  ['room-long', '/home?demo=long'],
  ['room-loading', '/home?demo=room&net=slow', async (h) => h.wait(3600)],
  ['room-visibility', '/home?demo=room', async (h) => h.tap(/^You are Open|^Open\./)],
  ['person', '/person/demo-3?demo=room'],
  ['person-matched', '/person/demo-1?demo=room'],
  ['person-aura', '/person/demo-5?demo=room'],
  ['person-long', '/person/demo-0?demo=long'],
  ['person-sent', '/person/demo-11?demo=room'],
  ['person-gone', '/person/nobody?demo=room'],
  ['person-menu', '/person/demo-1?demo=room', async (h) => h.tap(/^Block, report/)],
  ['compliment', '/compliment/demo-1?demo=room'],
  ['compliment-chosen', '/compliment/demo-1?demo=room', async (h) => h.pick('radio', 'That outfit is a whole mood.')],
  ['compliment-limit', '/compliment/demo-1?demo=limit'],
  ['compliment-offline', '/compliment/demo-1?demo=room&net=offline', async (h) => h.see('No connection')],
  ['compliment-refused', '/compliment/demo-1?demo=room&refuse=unavailable', async (h) => { await h.pick('radio', 'That outfit is a whole mood.'); await h.tap('Send'); }],
  ['compliment-sent', '/compliment/demo-1?demo=room', async (h) => { await h.pick('radio', 'That outfit is a whole mood.'); await h.tap('Send'); await h.see('Sent'); }],
  ['inbox', '/inbox?demo=room'],
  ['inbox-many', '/inbox?demo=many'],
  ['inbox-long', '/inbox?demo=long'],
  ['inbox-empty', '/inbox?demo=empty'],
  ['inbox-loading', '/inbox?demo=room&net=loading'],
  ['inbox-offline', '/inbox?demo=room&net=offline', async (h) => h.see('No connection')],
  ['match', '/match/match-demo-1?demo=room', async (h) => h.wait(500)],
  ['chat', '/chat/match-demo-1?demo=room'],
  ['chat-top', '/chat/match-demo-1?demo=room', async (h) => { await h.see(/said/); await h.scroll(-3000); }],
  ['chat-typing', '/chat/match-demo-1?demo=room', async (h) => h.type('Message', 'Meet by the stage after this set? I will be on the left side near the lights.')],
  ['chat-failed', '/chat/match-demo-1?demo=room&refuse=not_allowed', async (h) => { await h.type('Message', 'hello'); await h.tap('Send'); }],
  ['chat-ended', '/chat/match-demo-1?demo=ended', async (h) => h.see(/ended/)],
  ['chat-loading', '/chat/match-demo-1?demo=room&net=loading'],
  ['chat-menu', '/chat/match-demo-1?demo=room', async (h) => h.tap(/^Block, report/)],
  ['match-profile', '/profile/match-demo-1?demo=room'],
  ['report', '/report?demo=room&userId=demo-1&name=Kabir'],
  ['report-urgent', '/report?demo=room&userId=demo-1&name=Kabir', async (h) => h.pick('radio', 'Seems under 18')],
  ['report-done', '/report?demo=room&userId=demo-1&name=Kabir', async (h) => { await h.pick('radio', 'Harassment'); await h.tap('Send report'); await h.see('Report received'); }],
  ['me', '/me?demo=room'],
  ['me-bottom', '/me?demo=room', async (h) => { await h.wait(300); await h.scroll(3000); }],
  ['me-defaults', '/me?demo=room', async (h) => h.tap(/^When I join a room/)],
  ['edit-leave', '/me?demo=room', async (h) => { await h.tap('Edit profile'); await h.type('Bio', 'Something new'); await h.tap('Back'); await h.see('Leave without saving?'); }],
  ['edit-left', '/me?demo=room', async (h) => { await h.tap('Edit profile'); await h.type('Bio', 'Something new'); await h.tap('Back'); await h.tap('Leave without saving'); await h.see('Account'); }],
  ['me-delete', '/me?demo=room', async (h) => h.tap(/^Delete account/)],
  ['edit', '/edit?demo=home'],
  ['edit-bottom', '/edit?demo=home', async (h) => { await h.wait(300); await h.scroll(5000); }],
  ['safety', '/safety?demo=room'],
  ['safety-empty', '/safety?demo=empty'],
  ['safety-offline', '/safety?demo=room&net=offline', async (h) => h.see('No connection')],
  ['selfie-again', '/selfie?demo=selfie-needed', async (h) => h.wait(1200)],
  ['room-expired', '/home?demo=expiring', async (h) => h.see(/is.up/)],
  ['chat-blocked', '/chat/match-demo-1?demo=room', async (h) => { await h.tap(/^Block, report/); await h.wait(200); await h.tap('Block Kabir'); }],
  ['person-offline', '/person/demo-1?demo=room&net=offline', async (h) => h.see('No connection')],
  ['match-profile-offline', '/profile/match-demo-1?demo=room&net=offline', async (h) => h.see('No connection')],
  ['server-error', '/inbox?demo=room&net=error', async (h) => h.see(/our side/)],
  ['suspended', '/account?demo=suspended'],
  ['banned', '/account?demo=banned'],
  ['underage', '/account?demo=underage'],
  ['legal', '/legal/privacy'],
  ['legal-missing', '/legal/nothing'],
].filter(([name]) => name.includes(only));

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const problems = [];

async function take(size, [name, link, act], context) {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const note = (text) => problems.push(`${size} ${name}: ${text.slice(0, 220)}`);
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/net=|Failed to load resource|Reduced motion setting is enabled/.test(m.text()) && note(m.text()));
  page.on('pageerror', (e) => note(`page error: ${e.message}`));
  if (scale !== '1') {
    // The closest a browser gets to a phone's text size setting: every size and line height is multiplied.
    await page.addInitScript((k) => { window.__TEXT_SCALE__ = k; }, Number(scale));
  }
  try {
    await page.goto(APP + link, { waitUntil: 'load', timeout: 60_000 });
    await page.locator('#root *').first().waitFor();
    await page.waitForFunction(() => document.body.innerText.trim().length > 0 || document.querySelector('[role=progressbar]'));
    await page.waitForTimeout(350);
    await act?.(helpers(page));
    await page.waitForTimeout(350);
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll('#root *')].filter((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width || r.right <= w + 1 || !e.textContent?.trim() || e.children.length) return false;
        for (let up = e.parentElement; up; up = up.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(up).overflowX) && up.getBoundingClientRect().right <= w + 1 && up.scrollWidth > up.clientWidth && getComputedStyle(up).overflowX !== 'hidden') return false;
        return true;
      }).map((e) => e.textContent.slice(0, 40));
    });
    if (axe) {
      await page.addScriptTag({ path: axe });
      const found = await page.evaluate(async () => {
        // Left out: headings and landmarks of web pages, which an app has no use for; names that add punctuation or a detail
        // to the visible words; and scrolling with the Tab key, which browsers now do by themselves.
        const { violations } = await window.axe.run(document, { resultTypes: ['violations'], rules: { 'page-has-heading-one': { enabled: false }, region: { enabled: false }, 'landmark-one-main': { enabled: false }, 'label-content-name-mismatch': { enabled: false }, 'scrollable-region-focusable': { enabled: false } } });
        return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => `${n.html.slice(0, 90)} ${(n.any[0] ?? n.all[0] ?? n.none[0])?.message.slice(0, 120) ?? ''}`).join(' | ')}`);
      });
      found.forEach(note);
    }
    if (wide.length) note(`sticks out sideways: ${wide.slice(0, 3).join(' | ')}`);
  } catch (e) {
    note(`could not finish: ${e.message.split('\n')[0]}`);
  }
  await page.screenshot({ path: `${out}/${size}/${name}.png` });
  await page.close();
}

// The development server builds the app on the first visit, so wait for that before timing anything.
const warm = await browser.newPage();
for (let i = 0; i < 20; i++) {
  await warm.goto(APP, { waitUntil: 'load', timeout: 60_000 });
  if (await warm.locator('#root *').first().waitFor({ timeout: 5000 }).then(() => true, () => false)) break;
}
await warm.close();

await Promise.all(sizes.split(',').map(async (size) => {
  const [width, height] = size.split('x').map(Number);
  mkdirSync(`${out}/${size}`, { recursive: true });
  const queue = [...SHOTS];
  const worker = async () => {
    // A context each, so nothing saved by one state shows up in another.
    while (queue.length) {
      const shot = queue.shift();
      const context = await browser.newContext({ viewport: { width, height }, permissions: ['camera'], reducedMotion: 'reduce', deviceScaleFactor: Number(process.env.SHARP) || 1 });
      await take(size, shot, context);
      await context.close();
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
}));
await browser.close();
console.log(`${SHOTS.length} states at ${sizes}. ${problems.length ? `${problems.length} problems:` : 'No problems.'}`);
for (const p of problems) console.log(' -', p);
