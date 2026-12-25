import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, currentCode, done, journey, person, rpc, sql, until } from './lib.mjs';
after(done);
const ignore = /offline|request_failed|Failed to fetch|WebSocket/i;

test('10. airplane mode while joining, sending a compliment and chatting', { timeout: 90_000 }, journey('airplane', async () => {
  const event = await newEvent();
  const other = await quickMember('Ivy');
  await join(other, event);
  const h = await person('Max', 'man', { ignore });

  await h.tap('Type the event code');
  await h.type('Event code', await currentCode(event));
  await h.tap('Continue');
  await h.see('Join the room');
  await h.pick('radio', /^Open/);
  await h.pick('radio', /^Show my photo/);
  await h.offline(true);
  await h.tap('Join');
  await h.see(/offline/);
  await h.offline(false);
  await h.tap('Join');
  await h.button(/^Ivy, /).waitFor();

  await h.button(/^Ivy, /).click();
  await h.tap('Compliment Ivy');
  await h.pick('radio', 'That outfit is a whole mood.');
  await h.offline(true);
  await h.tap('Send');
  await h.see(/offline/);
  assert.equal((await sql('select count(*)::int as n from public.compliments where sender_id=$1', [h.id]))[0].n, 0);
  await h.offline(false);
  await h.tap('Send');
  await h.see('Sent');
  const [c] = await rpc(other, 'get_inbox_compliments');
  const { match_id } = await rpc(other, 'respond_to_compliment', { p_id: c.id, p_accept: true });

  await h.open(`/chat/${match_id}`);
  await h.field('Message').waitFor();
  await h.offline(true);
  await h.type('Message', 'written in a tunnel');
  await h.tap('Send');
  await h.button(/^Not sent/).waitFor();
  // It is still there after closing the app, and is sent once.
  await h.offline(false);
  await h.p.reload();
  await h.button(/^Not sent/).click();
  await h.p.waitForFunction(() => !document.body.innerText.includes('Not sent'));
  assert.equal((await sql('select count(*)::int as n from public.messages where match_id=$1', [match_id]))[0].n, 1);
  // Someone who only looks around offline still sees their chats, is told that they are offline, and it comes back by itself.
  await h.open('/inbox');
  await h.button(/^Chat with Ivy/).waitFor();
  await h.offline(true);
  await h.see(/You are offline/);
  await h.tab('Me');
  await h.tab('Inbox');
  await h.button(/^Chat with Ivy/).waitFor();
  await h.offline(false);
  await h.p.waitForFunction(() => !document.body.innerText.includes('You are offline'));
}));

test('the answer to Join never comes: Home does not claim that nobody can see them', { timeout: 90_000 }, journey('hanging', async () => {
  const event = await newEvent();
  const h = await person('Kit', 'man', { ignore });
  await h.tap('Type the event code');
  await h.type('Event code', await currentCode(event));
  await h.tap('Continue');
  await h.see('Join the room');
  await h.pick('radio', /^Open/);
  await h.pick('radio', /^Show my photo/);
  // The server does its part, then the line goes silent.
  await h.p.route('**/rpc/join_event', async (r) => { await r.fetch(); });
  await h.p.route('**/rpc/get_my_session', (r) => r.abort());
  await h.tap('Join');
  await until('joined', async () => (await sql('select count(*)::int as n from public.room_sessions where user_id=$1 and left_at is null', [h.id]))[0].n === 1);
  await h.tap('Back');
  await h.see('Checking if you are in the room');
  assert.ok(!/nobody can see you/i.test(await h.text()));
  await h.p.unroute('**/rpc/get_my_session');
  await h.button('Leave').waitFor(); // within seconds, by itself
}));

test('the answer to a compliment is lost: trying again says it was sent, once', { timeout: 90_000 }, journey('lost compliment', async () => {
  const event = await newEvent();
  const other = await quickMember('Una');
  await join(other, event);
  const h = await person('Lee', 'man', { ignore });
  await join(h.who, event);
  await h.open('/home');
  await h.button(/^Una, /).click();
  await h.tap('Compliment Una');
  await h.pick('radio', 'That outfit is a whole mood.');
  await h.p.route('**/rpc/send_compliment', async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
  await h.tap('Send');
  await h.see(/offline|did not work|try again/i);
  await h.tap('Send');
  await h.see(/^You said/);
  assert.equal((await sql('select count(*)::int as n from public.compliments where sender_id=$1', [h.id]))[0].n, 1);
}));
