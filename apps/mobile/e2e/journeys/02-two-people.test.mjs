import { after, test } from 'node:test';
import { newEvent } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, compliment, done, joinRoom, journey, person, sql } from './lib.mjs';
after(done);

test('2. two people: see each other, compliment, say hi, chat both ways', { timeout: 90_000 }, journey('two people', async () => {
  const event = await newEvent();
  const [asha, vik] = await Promise.all([person('Asha'), person('Vik', 'man', { width: 320, height: 640 })]);
  await joinRoom(asha, event);
  await joinRoom(vik, event);
  await asha.p.reload();
  await compliment(asha, 'Vik');
  await asha.see('Sent');
  await asha.button(/^Vik, .*Compliment sent/).waitFor(); // back in the room, marked

  await vik.button(/^Inbox, something new|^Inbox/).first().waitFor().catch(() => undefined);
  await vik.tab('Inbox');
  await vik.see('“That outfit is a whole mood.”');
  await vik.tap('Say hi to Asha');
  await vik.see('You and Asha');
  await vik.field('Message').waitFor();
  await vik.type('Message', 'Hey! Loved that. http://example.com');
  await vik.tap('Send');

  await asha.tab('Inbox');
  await asha.button(/^Chat with Vik\. New message/).click();
  await asha.see(/Loved that/);
  assert.equal(await asha.p.getByRole('link').count(), 0, 'links are never tappable');
  await asha.type('Message', 'See you at the food stalls?');
  await asha.tap('Send');
  await vik.see(/food stalls/); // arrives by itself
  await vik.see(/said/); // the compliment stays on top
}));

test('3. both compliment each other at the same moment: exactly one match', { timeout: 90_000 }, journey('same moment', async () => {
  const event = await newEvent();
  const [a, b] = await Promise.all([person('Mina'), person('Ravi', 'man')]);
  await joinRoom(a, event);
  await joinRoom(b, event);
  await a.p.reload();
  for (const [h, name] of [[a, 'Ravi'], [b, 'Mina']]) {
    await h.button(new RegExp(`^${name}, `)).click();
    await h.tap(`Compliment ${name}`);
    await h.pick('radio', 'That outfit is a whole mood.');
  }
  await Promise.all([a.tap('Send'), b.tap('Send')]);
  const [{ n }] = await sql('select count(*)::int as n from public.matches where user_a in ($1,$2) and user_b in ($1,$2)', [a.id, b.id]);
  assert.equal(n <= 1, true);
  for (const [h, name] of [[a, 'Ravi'], [b, 'Mina']]) {
    await h.p.waitForTimeout(2500); // the match moment, or "Sent", passes by itself
    await h.open('/inbox');
    await h.button(new RegExp(`^Chat with ${name}`)).waitFor();
    assert.equal(await h.p.getByRole('button', { name: /^Chat with/ }).count(), 1);
    assert.equal(await h.p.getByRole('button', { name: /^Say hi/ }).count(), 0, 'no compliment left waiting');
  }
  const [{ m }] = await sql('select count(*)::int as m from public.matches where user_a in ($1,$2) and user_b in ($1,$2)', [a.id, b.id]);
  assert.equal(m, 1);
}));
