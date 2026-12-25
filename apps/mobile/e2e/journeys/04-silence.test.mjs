import { after, test } from 'node:test';
import { join, newEvent, quickMember } from '../../../../supabase/tests-api/helpers.mjs';
import { answers, assert, compliment, done, joinRoom, journey, person, rpc, sql, until } from './lib.mjs';
after(done);

test('4. pass, expire and block look the same to the sender', { timeout: 90_000 }, journey('silence', async () => {
  const event = await newEvent();
  const sender = await person('Sid', 'man');
  const names = ['Pia', 'Exa', 'Bea', 'Wai'];
  const [pia, exa, bea, wai] = await Promise.all(names.map((n) => quickMember(n)));
  for (const w of [pia, exa, bea, wai]) assert.equal((await join(w, event)).ok, true);
  await joinRoom(sender, event);
  const sent = answers(sender, 'get_sent_compliments');
  for (const n of names) {
    await compliment(sender, n);
    await sender.see('Sent');
    await sender.button('Leave').waitFor();
  }
  const inbox = async (w) => (await rpc(w, 'get_inbox_compliments'))[0].id;
  await rpc(pia, 'respond_to_compliment', { p_id: await inbox(pia), p_accept: false });
  await sql("update public.compliments set expires_at = now() - interval '1 minute' where receiver_id=$1", [exa.id]);
  await rpc(bea, 'block_user', { p_user_id: sender.id });

  sent.length = 0;
  await sender.p.reload();
  const rows = await until('the sent list', () => sent.at(-1));
  const shape = (id) => { const { id: _i, receiver_id: _r, receiver_name: _n, ...rest } = rows.find((r) => r.receiver_id === id); return rest; };
  for (const w of [pia, exa, bea]) assert.deepEqual(shape(w.id), shape(wai.id), 'same as someone who has not answered');
  // On screen: the three who are still in the room show the same mark, and the profile the same words.
  const words = [];
  for (const n of ['Pia', 'Exa', 'Wai']) {
    assert.match(await sender.button(new RegExp(`^${n}, `)).getAttribute('aria-label'), /Compliment sent/);
    await sender.button(new RegExp(`^${n}, `)).click();
    await sender.see(/^You said/);
    words.push((await sender.text()).replaceAll(n, 'X'));
    await sender.tap('Back');
    await sender.button('Leave').waitFor();
  }
  assert.deepEqual(new Set(words).size, 1);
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
  await compliment(quiet, 'Lea');
  await quiet.see('Sent');
  await looker.p.reload();
  await looker.button(/^Quin, /).waitFor();
  assert.ok(seen.at(-1).find((m) => m.first_name === 'Quin').photo_path);
  await aura.p.reload();
  await aura.button(/^Lea, /).waitFor();
  assert.equal(await aura.p.getByRole('button', { name: /^Quin, / }).count(), 0);
}));
