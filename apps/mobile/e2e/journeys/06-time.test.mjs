import { after, test } from 'node:test';
import { newEvent } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, currentCode, done, joinRoom, journey, person, rpc, signUpAdmin, sql } from './lib.mjs';
after(done);

test('6. time runs out, the event ends, and on to a second one', { timeout: 90_000 }, journey('time', async () => {
  const [first, second] = [await newEvent(), await newEvent()];
  await sql("update public.events set name='Second Fest' where id=$1", [second]);
  const [a, b] = await Promise.all([person('Tia'), person('Om', 'man')]);
  await joinRoom(a, first);
  await joinRoom(b, first);

  // The session runs out while the screen is open.
  await sql("update public.room_sessions set expires_at = now() + interval '3 seconds' where user_id=$1 and left_at is null", [a.id]);
  await a.p.reload();
  await a.see('Your time in API Fest is up'); // by itself, and says why
  assert.equal((await rpc(b.who, 'get_room_members', { p_event_id: first })).length, 0, 'gone for the others too');

  // A moderator ends the event while someone is looking at the room.
  const mod = await signUpAdmin();
  await rpc(mod, 'admin_end_event', { p_event_id: first });
  await b.p.getByText('Your time in API Fest is up').waitFor({ timeout: 40_000 }); // by itself, at the next check
  assert.equal(await b.p.getByRole('button', { name: 'Leave' }).count(), 0);

  // The code of an event that is over does not work.
  await b.tap('Type the event code');
  await b.type('Event code', await currentCode(first));
  await b.tap('Continue');
  await b.see('That code did not work');
  await b.tap('Back');

  await joinRoom(b, second, { eventName: 'Second Fest' });
  await b.tap('Leave');
  await b.see('You are ready');
  const [{ n }] = await sql('select count(*)::int as n from public.room_sessions where user_id=$1 and left_at is null', [b.id]);
  assert.equal(n, 0);
}));
