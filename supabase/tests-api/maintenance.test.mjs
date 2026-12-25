// The job that really removes files from storage.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { API, ANON, SERVICE, db, fn, signUpWithCode, sql, uniqueEmail, uploadRaw } from './helpers.mjs';

after(() => db.end());

const run = (token) =>
  fetch(`${API}/functions/v1/maintenance`, { method: 'POST', headers: { apikey: ANON, authorization: `Bearer ${token}` }, body: '{}' });
const files = async (userId) =>
  (await sql('select count(*)::int as n from storage.objects where name like $1', [`${userId}/%`]))[0].n;

test('only the service key can run it, and it removes queued files', async () => {
  const me = await signUpWithCode(uniqueEmail('cleaner'));
  assert.equal((await fn(me, 'register-photo', { upload_path: await uploadRaw(me), position: 1 })).ok, true);
  assert.equal((await fn(me, 'register-photo', { upload_path: await uploadRaw(me), position: 2 })).ok, true);
  assert.equal(await files(me.id), 4, 'two photos and their thumbnails');

  assert.equal((await run(me.token)).status, 401, 'a signed-in person cannot run it');
  assert.equal((await run(ANON)).status, 401);

  const [{ id }] = await sql('select id from public.profile_photos where user_id=$1 and position=2', [me.id]);
  assert.equal((await me.client.rpc('delete_photo', { p_id: id })).data.ok, true);
  assert.equal(await files(me.id), 4, 'still there until the job runs');
  const res = await run(SERVICE);
  assert.equal(res.status, 200);
  assert.equal(await files(me.id), 2, 'the removed photo and its thumbnail are gone');
});
