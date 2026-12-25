import { after, test } from 'node:test';
import { newEvent } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, done, joinRoom, journey, phone, PHOTO, rpc, signIn, signUpAdmin, sql, uniqueEmail, until } from './lib.mjs';
after(done);

test('1. new person: sign up, close halfway, approval, join', { timeout: 90_000 }, journey('new person', async () => {
  const h = await phone('asha');
  const email = uniqueEmail('asha');
  await signIn(h, email); // six digits are enough, no button

  await h.see('When were you born?');
  await h.settle();
  await h.type('Day', '05');
  await h.type('Month', '03');
  await h.type('Year', '2003');
  await h.tap('Continue');
  await h.tap(/^Yes, I am/);
  await h.see('Your first name');
  await h.type('First name', 'Asha');
  await h.settle();
  await h.tap('Continue');
  await h.see('You and who you see');
  await h.settle();
  await h.pick('radio', 'Woman');
  await h.pick('checkbox', 'Men');
  await h.tap('Continue');
  await h.see('Add your photos');
  await h.settle();
  const chooser = h.p.waitForEvent('filechooser');
  await h.tap('Add main photo');
  await (await chooser).setFiles(PHOTO);
  await h.see('Being checked');

  // Closed and opened again halfway.
  await h.p.reload();
  await h.see('Add your photos');
  await h.see('Being checked');
  await h.settle();
  await h.tap('Continue');
  await h.see('Pick three vibes');
  await h.settle();
  for (const vibe of ['Music', 'Chai', 'Dance']) await h.tap(vibe);
  await h.tap('Continue');
  await h.see('What are you open to?');
  await h.settle();
  await h.pick('radio', 'Seeing where it goes');
  await h.tap('Continue');
  await h.see('Selfie check');
  await h.p.waitForTimeout(1200);
  await h.tap('Take selfie');
  await h.button('Send for checking').waitFor();
  await h.p.waitForTimeout(600);
  await h.tap('Send for checking');
  await h.see('Before you join in');
  await h.settle();
  await h.tap('I agree');

  await h.see('Hi, Asha');
  await h.see('We are checking your photos');
  assert.equal(await h.button('Scan to join').getAttribute('aria-disabled'), 'true');

  const [{ id }] = await sql('select id from auth.users where email=$1', [email]);
  const mod = await signUpAdmin();
  const item = await until('in the queue', async () => (await rpc(mod, 'admin_verification_queue')).find((v) => v.user_id === id));
  await rpc(mod, 'admin_review_verification', { p_id: item.id, p_approve: true, p_photo_ids: item.photo_ids });
  await h.see('You are ready'); // by itself, without a reload

  const event = await newEvent();
  await joinRoom(h, event);
  await h.see('You are early');
}));
