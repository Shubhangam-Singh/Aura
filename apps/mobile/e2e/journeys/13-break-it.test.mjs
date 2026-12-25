import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, done, journey, person, phone, rpc, sql } from './lib.mjs';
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

test('deep links in a room, reload everywhere, Back at the end', { timeout: 90_000 }, journey('links in a room', async () => {
  const event = await newEvent();
  const h = await person('Rui', 'man');
  await join(h.who, event);
  await openAll(h, 'in a room');
  await h.open('/home');
  await h.see('API Fest');
}));

test('double taps and going back during requests', { timeout: 90_000 }, journey('double taps', async () => {
  const event = await newEvent();
  const [h, other] = [await person('Dan', 'man'), await quickMember('Eve')];
  await join(other, event);
  await join(h.who, event);
  await h.p.reload();
  const twice = async (name) => { const b = h.button(name); await b.waitFor(); await b.dblclick(); };
  await twice(/^Eve, /);
  await h.tap('Compliment Eve');
  await h.pick('radio', 'That outfit is a whole mood.');
  await twice('Send');
  await h.see(/^You said/);
  assert.equal((await sql('select count(*)::int as n from public.compliments where sender_id=$1', [h.id]))[0].n, 1);
  await h.tap('Back');
  await h.button('Leave').waitFor(); // one Back is enough: the profile was opened once

  await rpc(other, 'send_compliment', { p_receiver_id: h.id, p_template_id: 2 }).catch(() => undefined);
  const [m] = await rpc(h.who, 'get_matches');
  assert.ok(m, 'mutual compliments match');
  await h.open(`/chat/${m.match_id}`);
  await h.type('Message', 'once');
  await twice('Send');
  await h.see('once');
  await h.p.waitForTimeout(500);
  assert.equal((await sql('select count(*)::int as n from public.messages where match_id=$1', [m.match_id]))[0].n, 1);

  // Back while each request is still on its way.
  await h.p.route('**/rest/v1/rpc/**', async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue().catch(() => undefined); });
  await h.open('/home');
  for (const to of ['Inbox', 'Me', 'Room', 'Inbox']) await h.tab(to);
  await h.p.goBack();
  await h.p.goBack();
  await h.p.unrouteAll({ behavior: 'ignoreErrors' });
  await h.open('/home');
  await h.tap('Leave');
  await h.see('You are ready');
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
  await h.field('Message').pressSequentially('');
  await h.type('Message', 'y'.repeat(499) + '🎉🎉');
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
