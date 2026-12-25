// Only a code sent to the address may prove who you are.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { db, newClient, serviceClient, signUpWithCode, sql, uniqueEmail } from './helpers.mjs';

after(() => db.end());

test('a password sign-up gets no session and keeps no password', async () => {
  const email = uniqueEmail('squatter');
  const client = newClient();
  const made = await client.auth.signUp({ email, password: 'a-long-password-123' });
  assert.equal(made.data.session, null, 'no session without proving the address');
  await new Promise((r) => setTimeout(r, 1200)); // one email per second per address
  const owner = await signUpWithCode(email);
  assert.ok((await owner.client.rpc('get_me')).data, 'the owner signs in by code');
  const attacker = await newClient().auth.signInWithPassword({ email, password: 'a-long-password-123' });
  assert.ok(attacker.error, 'the earlier password does not open the account');
  const [row] = await sql('select coalesce(encrypted_password, $2) as p from auth.users where email=$1', [email, '']);
  assert.equal(row.p, '');
});

test('a signed-in person cannot add a password to get another way in', async () => {
  const me = await signUpWithCode(uniqueEmail('setter'));
  await me.client.auth.updateUser({ password: 'another-long-password-1' });
  assert.ok((await newClient().auth.signInWithPassword({ email: me.email, password: 'another-long-password-1' })).error);
});

test('an account cannot move to another address and shed its history', async () => {
  const me = await signUpWithCode(uniqueEmail('mover'));
  // The admin API writes as the auth service, the same way a confirmed email change would.
  const changed = await serviceClient.auth.admin.updateUserById(me.id, { email: uniqueEmail('elsewhere') });
  assert.ok(changed.error, 'refused by the database');
  const [row] = await sql('select email from auth.users where id=$1', [me.id]);
  assert.equal(row.email, me.email);
});
