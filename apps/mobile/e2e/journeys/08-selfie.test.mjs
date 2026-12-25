import { after, test } from 'node:test';
import { join, newEvent } from '../../../../supabase/tests-api/helpers.mjs';
import { assert, done, journey, person, PHOTO, rpc, signUpAdmin, sql, until } from './lib.mjs';
after(done);

test('8. main photo changed in a room, selfie refused, new selfie, approved', { timeout: 90_000 }, journey('selfie', async () => {
  const event = await newEvent();
  const h = await person('Noor');
  assert.equal((await join(h.who, event)).ok, true);
  await h.open('/edit');
  await h.tap(/^Main photo/);
  const chooser = h.p.waitForEvent('filechooser');
  await h.tap('Replace photo');
  await h.tap('Change it'); // says first what it costs
  await (await chooser).setFiles(PHOTO);
  await h.see(/needs a new selfie/);
  await until('out of the room', async () => (await sql('select count(*)::int as n from public.room_sessions where user_id=$1 and left_at is null', [h.id]))[0].n === 0);
  await h.open('/home');
  await h.see('One selfie to go');

  const mod = await signUpAdmin();
  const selfie = async (button) => {
    await h.tap(button);
    await h.see('Selfie check');
    await h.p.waitForTimeout(1200);
    await h.tap('Take selfie');
    await h.button('Send for checking').waitFor();
    await h.p.waitForTimeout(600);
    await h.tap('Send for checking');
    await h.see('We are checking your photos');
    return until('in the queue', async () => (await rpc(mod, 'admin_verification_queue')).find((v) => v.user_id === h.id));
  };
  const first = await selfie('Take a selfie');
  await rpc(mod, 'admin_review_verification', { p_id: first.id, p_approve: false, p_reason: 'Your face is too dark', p_photo_ids: [] });
  await h.see('Let’s try that selfie again');
  await h.see(/^Your face is too dark\./);
  const next = await selfie('Take a new selfie');
  await rpc(mod, 'admin_review_verification', { p_id: next.id, p_approve: true, p_photo_ids: next.photo_ids });
  await h.see('You are ready');
}));
