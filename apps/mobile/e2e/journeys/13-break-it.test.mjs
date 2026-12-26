import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, currentCode, done, joinRoom, journey, person, phone, rpc, sql, until } from './lib.mjs';
after(done);

const ROUTES = ['/', '/sign-in', '/onboarding', '/home', '/inbox', '/me', '/scan', '/join', '/join?code=ABCDEFGHJK', '/person/nobody', '/compliment/nobody',
  '/match/nothing', '/chat/nothing', '/profile/nothing', '/report', '/safety', '/edit', '/selfie', '/account', '/legal/privacy', '/legal/nothing', '/nowhere'];

/** Every address opens something with words and a way on, whoever opens it. */
async function openAll(h, state) {
  for (const route of ROUTES) {
    await h.open(route);
    await h.p.waitForFunction(() => document.body.innerText.trim().length > 12);
    await h.p.waitForTimeout(150);
    const text = await h.text();
    assert.ok(!/Something broke|undefined|\[object|NaN|null,/.test(text), `${state} ${route}: ${text.slice(0, 120)}`);
    const ways = await h.p.getByRole('button').or(h.p.getByRole('tab')).or(h.p.getByRole('link')).filter({ visible: true }).count();
    assert.ok(ways > 0, `${state} ${route} is a dead end`);
  }
}

test('deep links: signed out, waiting, suspended', { timeout: 90_000 }, journey('links', async () => {
  const out = await phone('out');
  const [waiting, suspended] = await Promise.all([person('Wes', 'man'), person('Sue')]);
  await sql("update public.profiles set verification_status='pending' where id=$1", [waiting.id]);
  await sql("update public.profiles set status='suspended' where id=$1", [suspended.id]);
  await Promise.all([openAll(out, 'signed out'), openAll(waiting, 'waiting'), openAll(suspended, 'suspended')]);
  assert.ok(!(await suspended.text()).includes('Inbox'));
}));

test('deep links in a room', { timeout: 90_000 }, journey('links in a room', async () => {
  const event = await newEvent();
  const h = await person('Rui', 'man');
  await join(h.who, event);
  await openAll(h, 'in a room');
  await h.open('/home');
  await h.see('API Fest');
}));

/** Slows every request down, does something, goes back at once, and lets it finish. */
async function backDuring(h, act) {
  await h.p.route('**/rest/v1/rpc/**', async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue().catch(() => undefined); });
  await act();
  await h.p.waitForTimeout(150);
  await h.p.goBack();
  await h.p.waitForTimeout(1600);
  await h.p.unrouteAll({ behavior: 'ignoreErrors' });
}
const count = async (query, ...params) => (await sql(`select count(*)::int as n from ${query}`, params))[0].n;

test('every main button tapped twice does its work once', { timeout: 90_000 }, journey('double taps', async () => {
  const event = await newEvent();
  const [h, eve, fay] = [await person('Dan', 'man'), await quickMember('Eve'), await quickMember('Fay')];
  await join(eve, event);
  await join(fay, event);
  const twice = async (name) => { const b = h.button(name); await b.waitFor(); await b.dblclick(); };
  // Join
  await twice('Type the event code');
  await h.type('Event code', await currentCode(event));
  await twice('Continue');
  await h.see('Join the room');
  await h.pick('radio', /^Open/);
  await h.pick('radio', /^Show my photo/);
  await twice('Join');
  await h.button('Leave').waitFor();
  assert.equal(await count('public.room_sessions where user_id=$1', h.id), 1);
  // Compliment
  await twice(/^Eve, /);
  await h.tap('Compliment Eve');
  await h.pick('radio', 'That outfit is a whole mood.');
  await twice('Send');
  await h.see(/^You said/);
  assert.equal(await count('public.compliments where sender_id=$1', h.id), 1);
  await h.tap('Back');
  await h.button('Leave').waitFor(); // one Back is enough: the profile was opened once
  // Say hi
  await rpc(fay, 'send_compliment', { p_receiver_id: h.id, p_template_id: 2 });
  await h.tab('Inbox');
  await twice('Say hi to Fay');
  await h.field('Message').waitFor();
  assert.equal(await count('public.matches where $1 in (user_a, user_b)', h.id), 1);
  // Message
  await h.type('Message', 'once');
  await twice('Send');
  await h.see('once');
  await h.p.waitForTimeout(500);
  assert.equal(await count('public.messages where sender_id=$1', h.id), 1);
  // Report
  await h.tap('Block, report and more for Fay');
  await h.tap('Report Fay');
  await h.pick('radio', 'Something else');
  await twice('Send report');
  await h.see('Report received');
  assert.equal(await count('public.reports where reporter_id=$1', h.id), 1);
  await twice('Done');
  // Save, and leave
  await h.open('/edit');
  await h.type('Bio', 'twice');
  await twice('Save changes');
  await h.see('Nothing to save yet.');
  await h.open('/home');
  await twice('Leave');
  await h.see('You are ready');
}));

test('going back while a request is on its way', { timeout: 90_000 }, journey('back during', async () => {
  const event = await newEvent();
  const [h, other] = [await person('Gia'), await quickMember('Hal', 'man')];
  await join(other, event);
  await h.tap('Type the event code');
  await h.type('Event code', await currentCode(event));
  await h.tap('Continue');
  await h.see('Join the room');
  await h.pick('radio', /^Open/);
  await h.pick('radio', /^Show my photo/);
  await backDuring(h, () => h.tap('Join'));
  await h.button('Leave').waitFor(); // it went through, and the app knows
  assert.equal(await count('public.room_sessions where user_id=$1 and left_at is null', h.id), 1);

  await h.button(/^Hal, /).click();
  await h.tap('Compliment Hal');
  await h.pick('radio', 'That outfit is a whole mood.');
  await backDuring(h, () => h.tap('Send'));
  await h.open('/home');
  await h.button(/^Hal, .*Compliment sent/).waitFor();
  assert.equal(await count('public.compliments where sender_id=$1', h.id), 1);

  await h.button(/^Hal, /).click();
  await h.tap('Block, report and more for Hal');
  await h.tap('Report Hal');
  await h.pick('radio', 'Something else');
  await backDuring(h, () => h.tap('Send report'));
  assert.equal(await count('public.reports where reporter_id=$1', h.id), 1);

  await h.open('/home');
  await h.button('Leave').waitFor();
  await h.tab('Me');
  await h.tap('Edit profile');
  await h.type('Bio', 'saved on the way out');
  await backDuring(h, () => h.tap('Save changes'));
  await until('the bio', async () => (await sql('select bio from public.profiles where id=$1', [h.id]))[0].bio === 'saved on the way out');

  await h.open('/home');
  await h.button('Leave').or(h.button('Type the event code')).first().waitFor();
  await h.tab('Me');
  await h.tap('Delete account');
  await backDuring(h, () => h.tap('Delete everything'));
  await until('the account to be gone', async () => (await count('auth.users where id=$1', h.id)) === 0);
  await h.open('/');
  await h.button('Get started').waitFor();
}));

test('the Me tab knows the choice made while joining', { timeout: 60_000 }, journey('choices', async () => {
  const event = await newEvent();
  const h = await person('Kim');
  await h.tab('Me'); // stays in memory from here on
  await h.button(/^When I join a room\. Last choice/).waitFor();
  await h.tab('Room');
  await joinRoom(h, event, { visibility: 'Quiet', photo: 'Aura only' });
  await h.tab('Me');
  await h.button(/^When I join a room\. Quiet, aura only/).click();
  await h.pick('radio', 'Show my photo');
  await h.tap('Close When I join a room');
  await h.button(/^When I join a room\. Quiet, photo/).waitFor(); // and not Open
}));

test('words from everywhere, too long, and only spaces', { timeout: 90_000 }, journey('words', async () => {
  const event = await newEvent();
  const [h, other] = [await person('Mei'), await quickMember('Jo', 'man')];
  await join(h.who, event);
  await join(other, event);
  await rpc(other, 'send_compliment', { p_receiver_id: h.id, p_template_id: 1 });
  const [c] = await rpc(h.who, 'get_inbox_compliments');
  const { match_id } = await rpc(h.who, 'respond_to_compliment', { p_id: c.id, p_accept: true });
  await h.open(`/chat/${match_id}`);
  const lines = ['👩🏽‍🎤🔥 see you there', 'आज रात मिलते हैं, मंच के पास', 'மேடைக்கு அருகில் சந்திப்போம்', `long ${'word '.repeat(80)}`.trim(), 'x'.repeat(120), '<b>not bold</b> & "quoted"'];
  for (const line of lines) {
    await h.type('Message', line);
    await h.tap('Send');
    await h.see(line);
  }
  await h.type('Message', '   \n  ');
  assert.equal(await h.button('Send').getAttribute('aria-disabled'), 'true', 'spaces are not a message');
  await h.type('Message', 'y'.repeat(700));
  assert.equal((await h.field('Message').inputValue()).length, 500, 'no more than the server takes');
  await h.see('0 left');
  await h.type('Message', '');
  const stored = await sql('select body from public.messages where match_id=$1 order by created_at', [match_id]);
  assert.deepEqual(stored.map((r) => r.body), lines, 'stored exactly as written');
  assert.ok(await h.p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'a long word does not widen the page');

  // The profile takes the same words.
  await h.open('/edit');
  await h.type('Bio', 'नमस्ते 👋 ஹலோ');
  await h.tap('Save changes');
  await h.see('Nothing to save yet.');
  assert.equal((await sql('select bio from public.profiles where id=$1', [h.id]))[0].bio, 'नमस्ते 👋 ஹலோ');
}));

for (const [title, timezoneId, hours] of [['two hours fast, in Auckland', 'Pacific/Auckland', 2], ['three hours slow, in Los Angeles', 'America/Los_Angeles', -3]]) {
  test(`a phone with the wrong clock: ${title}`, { timeout: 90_000 }, journey(`clock ${hours}`, async () => {
    const event = await newEvent();
    const [h, other] = [await person('Tim', 'man', { timezoneId }), await quickMember('Una')];
    await join(other, event);
    await join(h.who, event);
    await h.p.addInitScript((shift) => { const real = Date.now.bind(Date); const D = Date; globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(real() + shift); } static now() { return real() + shift; } }; }, hours * 3600_000);
    await h.open('/home');
    await h.button(/^Una, /).waitFor();
    assert.match(await h.text(), /5h 5\dm left|6h 0m left/, 'the time left comes from the server');
  }));
}

test('keyboard only: a sheet takes the focus, Escape closes it, and the focus goes back', { timeout: 90_000 }, journey('focus', async () => {
  const event = await newEvent();
  const [h, other] = [await person('Pat'), await quickMember('Roy', 'man')];
  await join(other, event);
  await join(h.who, event);
  await h.open('/home');
  await h.button(/^Roy, /).click();
  const menu = h.button('Block, report and more for Roy');
  await menu.focus();
  await h.p.keyboard.press('Enter');
  await h.button('Block Roy').waitFor();
  await h.p.waitForTimeout(500); // it holds the focus once it has opened
  // Nothing behind the sheet can be reached: only the sheet itself, or the empty stops at both ends of it.
  const reached = () => h.p.evaluate(() => {
    const e = document.activeElement;
    return e === document.body || e?.closest('[role=dialog]') ? null : (e?.getAttribute('aria-label') ?? e?.textContent) || null;
  });
  for (let i = 0; i < 8; i++) {
    await h.p.keyboard.press('Tab');
    assert.equal(await reached(), null, 'Tab stays inside the sheet');
  }
  await h.p.keyboard.press('Escape');
  await h.p.waitForFunction(() => !document.querySelector('[role=dialog]'));
  assert.equal(await h.p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Block, report and more for Roy');
}));
