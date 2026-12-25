import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { answers, assert, compliment, done, joinRoom, journey, person, rpc, sql, until } from './lib.mjs';
after(done);

test('4. pass, expire and block look the same to the sender', { timeout: 90_000 }, journey('silence', async () => {
  const event = await newEvent();
  const sender = await person('Sid', 'man');
  // Pia passes, Exa lets it run out, Wai has not answered. Bea blocks, Lia simply leaves.
  const names = ['Pia', 'Exa', 'Wai', 'Bea', 'Lia'];
  const people = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await quickMember(n)])));
  for (const n of names) assert.equal((await join(people[n], event)).ok, true);
  await joinRoom(sender, event);
  const sent = answers(sender, 'get_sent_compliments');
  for (const n of names) await compliment(sender, n);
  const waiting = async (n) => (await rpc(people[n], 'get_inbox_compliments'))[0].id;
  await rpc(people.Pia, 'respond_to_compliment', { p_id: await waiting('Pia'), p_accept: false });
  await sql("update public.compliments set expires_at = now() - interval '1 minute' where receiver_id=$1", [people.Exa.id]);
  await sql('select private.run_maintenance()');
  await rpc(people.Bea, 'block_user', { p_user_id: sender.id });
  await rpc(people.Lia, 'leave_event');

  // The server's answers. The list of sent compliments is the same for all five.
  sent.length = 0;
  await sender.p.reload();
  const rows = await until('the sent list', () => sent.at(-1));
  const shape = (n) => ({ ...rows.find((r) => r.receiver_id === people[n].id), id: '', receiver_id: '', receiver_name: '' });
  for (const n of names) assert.deepEqual(shape(n), shape('Wai'), n);
  assert.deepEqual(await rpc(sender.who, 'get_matches'), []);
  assert.deepEqual(await rpc(sender.who, 'get_past_matches'), []);
  // Trying again gives one answer to those still in the room, and one to those who are not, whether they blocked or left.
  const again = {};
  for (const n of names) {
    const { ok, error } = await rpc(sender.who, 'send_compliment', { p_receiver_id: people[n].id, p_template_id: 2 });
    again[n] = JSON.stringify({ ok, error });
  }
  assert.deepEqual([again.Pia, again.Exa], [again.Wai, again.Wai]);
  assert.equal(again.Bea, again.Lia);

  // The screens. Someone who blocked is gone from the room exactly like someone who left.
  const profile = async (n) => {
    await sender.open(`/person/${people[n].id}`);
    await sender.see(/^You said|^No.longer.here/);
    return (await sender.text()).replaceAll(n, 'X');
  };
  const words = {};
  for (const n of names) words[n] = await profile(n);
  assert.deepEqual([words.Pia, words.Exa], [words.Wai, words.Wai]);
  assert.equal(words.Bea, words.Lia);
  await sender.open('/home');
  for (const n of ['Pia', 'Exa', 'Wai']) assert.match(await sender.button(new RegExp(`^${n}, `)).getAttribute('aria-label'), /Compliment sent/);
  for (const n of ['Bea', 'Lia']) assert.equal(await sender.p.getByRole('button', { name: new RegExp(`^${n}, `) }).count(), 0);
  await sender.tab('Inbox');
  await sender.see('Quiet so far');
}));

test('5. Quiet and Aura only: what the server really sends', { timeout: 90_000 }, journey('quiet', async () => {
  const event = await newEvent();
  const [looker, quiet, aura] = await Promise.all([person('Lea'), person('Quin', 'man'), person('Ari', 'man')]);
  const seen = answers(looker, 'get_room_members');
  await joinRoom(quiet, event, { visibility: 'Quiet' });
  await quiet.see(/You are Quiet/);
  await joinRoom(aura, event, { photo: 'Aura only' });
  await joinRoom(looker, event);
  await until('a room list', () => seen.at(-1)?.length);
  assert.deepEqual(seen.at(-1).map((m) => m.first_name), ['Ari'], 'a Quiet person is not in the answer at all');
  assert.equal(seen.at(-1)[0].photo_path, null);
  assert.equal(seen.at(-1)[0].thumb_path, null, 'no photo address for Aura only');
  const { data } = await looker.who.client.functions.invoke('media-urls', { body: { paths: [`${aura.id}/main.jpg`, `${quiet.id}/main.jpg`] } });
  assert.deepEqual(data.urls, {}, 'and a guessed address gives nothing');

  // A Quiet person becomes visible only to the one they compliment.
  await quiet.p.reload();
  await compliment(quiet, 'Lea');
  await looker.p.reload();
  await looker.button(/^Quin, /).waitFor();
  assert.ok(seen.at(-1).find((m) => m.first_name === 'Quin').photo_path);
  await aura.p.reload();
  await aura.button(/^Lea, /).waitFor();
  assert.equal(await aura.p.getByRole('button', { name: /^Quin, / }).count(), 0);
}));
