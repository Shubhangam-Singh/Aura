import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, done, journey, person, rpc, signIn, sql } from './lib.mjs';
after(done);

test('11. delete the account in the app, then sign up again', { timeout: 90_000 }, journey('delete', async () => {
  const event = await newEvent();
  const h = await person('Dee');
  const friend = await quickMember('Fay', 'man');
  await join(h.who, event);
  await join(friend, event);
  await rpc(friend, 'send_compliment', { p_receiver_id: h.id, p_template_id: 1 });
  await h.open('/me');
  await h.tap('Delete account');
  await h.see('Delete your account?');
  await h.tap('Cancel');
  await h.tap('Delete account');
  await h.tap('Delete everything');
  await h.button('Get started').waitFor();
  assert.equal((await sql('select count(*)::int as n from auth.users where id=$1', [h.id]))[0].n, 0);
  assert.equal((await sql('select count(*)::int as n from storage.objects where name like $1', [`${h.id}/%`]))[0].n, 0);
  assert.equal((await rpc(friend, 'get_room_members', { p_event_id: event })).length, 0);
  assert.deepEqual(await h.p.evaluate(() => Object.keys(localStorage).filter((k) => /auth-token|outbox/.test(k))), [], 'nothing private left on the device');
  // The website half of this journey is in apps/web/e2e/web-admin.mjs.
  await signIn(h, h.email);
  await h.see('When were you born?');
}));
