import { after, test } from 'node:test';
import { join, newEvent } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, done, journey, person, rpc, signInAs, signUpAdmin, sql, phone } from './lib.mjs';
after(done);

async function chat(a, b, event) {
  await join(a.who, event);
  await join(b.who, event);
  await rpc(a.who, 'send_compliment', { p_receiver_id: b.id, p_template_id: 1 });
  const [c] = await rpc(b.who, 'get_inbox_compliments');
  return (await rpc(b.who, 'respond_to_compliment', { p_id: c.id, p_accept: true })).match_id;
}

test('7. block, unmatch and report, with the other person online', { timeout: 90_000 }, journey('online', async () => {
  const event = await newEvent();
  const [a, b, c] = await Promise.all([person('Ada'), person('Ben', 'man'), person('Cal', 'man')]);
  const [withBen, withCal] = [await chat(a, b, event), await chat(a, c, event)];
  await b.open(`/chat/${withBen}`);
  await b.field('Message').waitFor();
  await c.open(`/chat/${withCal}`);
  await c.field('Message').waitFor();

  // Block: two taps.
  await a.open(`/chat/${withBen}`);
  await a.tap('Block, report and more for Ben');
  await a.tap('Block Ben');
  await a.see('Ben is blocked');
  await b.type('Message', 'hello?');
  await b.tap('Send');
  await b.button(/Not sent/).or(b.p.getByText('This chat has ended')).first().waitFor();
  assert.ok(!/block/i.test((await b.text()).replace(/Block, report.*/g, '')), 'nothing says they were blocked');

  // Unmatch looks the same from the other side.
  await a.open(`/chat/${withCal}`);
  await a.tap('Block, report and more for Cal');
  await a.tap('Unmatch');
  await a.tap('Unmatch');
  await a.p.waitForTimeout(500);
  await c.p.reload();
  await c.see('This chat has ended');

  // Report from the list of ended chats, then a moderator acts while Cal is online.
  await a.open('/safety');
  await a.tap('Report Cal');
  await a.pick('radio', 'Harassment');
  await a.type('What happened? (optional)', 'Would not stop');
  await a.tap('Send report');
  await a.see('Report received');
  const mod = await signUpAdmin();
  const row = (await rpc(mod, 'admin_report_queue')).find((r) => r.reported_id === c.id);
  assert.ok(row);
  await rpc(mod, 'admin_user_action', { p_user_id: c.id, p_action: 'suspend', p_reason: 'x' });
  await c.see('Your account is suspended'); // by itself
  await rpc(mod, 'admin_resolve_report', { p_id: row.id, p_reason: 'done' });
  await a.open('/safety');
  await a.see('Reviewed');
}));

test('9. suspended, banned and restored accounts', { timeout: 90_000 }, journey('standing', async () => {
  const h = await person('Sam', 'man');
  await h.see('You are ready');
  const mod = await signUpAdmin();
  const act = (what) => rpc(mod, 'admin_user_action', { p_user_id: h.id, p_action: what, p_reason: 'x' });
  await act('suspend');
  await h.see('Your account is suspended');
  // Nothing else opens, but the data can be downloaded.
  await h.open('/inbox');
  await h.see('Your account is suspended');
  const file = h.p.waitForEvent('download');
  await h.tap('Download my data');
  assert.match((await file).suggestedFilename(), /\.json$/);
  await act('ban');
  await h.see('Your account is banned');
  await act('restore');
  await h.see('You are ready');
  // Being reported and hidden shows nothing at all.
  await sql("update public.profiles set status='under_review' where id=$1", [h.id]);
  await h.p.reload();
  await h.see('You are ready');

  // The same account on a second device.
  const second = await phone('Sam-2');
  await signInAs(second, h.who);
  await second.see('You are ready');
  const event = await newEvent();
  assert.equal((await join(h.who, event)).ok, true);
  for (const x of [h, second]) {
    await x.p.reload();
    await x.see('API Fest');
  }
  await second.tap('Leave');
  await second.see('You are ready');
  await h.p.reload();
  await h.see('You are ready');
}));
