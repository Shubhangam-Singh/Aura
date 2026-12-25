// Races: parallel requests must not beat limits or create duplicates.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { db, join, newEvent, quickMember, rpc, signUpAdmin, sql } from './helpers.mjs';

after(() => db.end());

const many = (n, prefix, gender) => Promise.all(Array.from({ length: n }, (_, i) => quickMember(`${prefix}${i}`, gender)));

test('20 parallel compliments: only 5 succeed', async () => {
  const event = await newEvent();
  const sender = await quickMember('Sender', 'man');
  const others = await many(20, 'R');
  for (const p of [sender, ...others]) assert.equal((await join(p, event)).ok, true);
  const results = await Promise.all(others.map((o) => rpc(sender, 'send_compliment', { p_receiver_id: o.id, p_template_id: 1 })));
  assert.equal(results.filter((r) => r.ok).length, 5);
  assert.equal(results.filter((r) => r.error === 'hour_limit').length, 15);
  const [{ n }] = await sql('select count(*)::int as n from public.compliments where sender_id=$1', [sender.id]);
  assert.equal(n, 5);
});

test('simultaneous accepts and simultaneous mutual sends make exactly one match', async () => {
  const event = await newEvent();
  const [a, b, c, d] = await Promise.all([quickMember('A'), quickMember('B'), quickMember('C'), quickMember('D')]);
  for (const p of [a, b, c, d]) await join(p, event);

  await rpc(a, 'send_compliment', { p_receiver_id: b.id, p_template_id: 1 });
  const [inbox] = await rpc(b, 'get_inbox_compliments');
  const accepts = await Promise.all(Array.from({ length: 10 }, () => rpc(b, 'respond_to_compliment', { p_id: inbox.id, p_accept: true })));
  assert.equal(new Set(accepts.map((r) => r.match_id)).size, 1);
  assert.ok(accepts.every((r) => r.ok));

  const both = await Promise.all([
    rpc(c, 'send_compliment', { p_receiver_id: d.id, p_template_id: 1 }),
    rpc(d, 'send_compliment', { p_receiver_id: c.id, p_template_id: 2 }),
  ]);
  assert.ok(both.every((r) => r.ok));
  assert.equal(both.filter((r) => r.matched).length, 1);

  const [{ n }] = await sql('select count(*)::int as n from public.matches where user_a in ($1,$2,$3,$4) or user_b in ($1,$2,$3,$4)', [a.id, b.id, c.id, d.id]);
  assert.equal(n, 2);
});

test('capacity holds when many join at once', async () => {
  const event = await newEvent({ capacity: 5 });
  const people = await many(20, 'J');
  const results = await Promise.all(people.map((p) => join(p, event)));
  assert.equal(results.filter((r) => r.ok).length, 5);
  assert.equal(results.filter((r) => r.error === 'room_full').length, 15);
});

test('retrying a message in parallel stores it once', async () => {
  const event = await newEvent();
  const [a, b] = await Promise.all([quickMember('M'), quickMember('N')]);
  await join(a, event);
  await join(b, event);
  await rpc(a, 'send_compliment', { p_receiver_id: b.id, p_template_id: 1 });
  const { match_id } = await rpc(b, 'send_compliment', { p_receiver_id: a.id, p_template_id: 1 });
  const id = crypto.randomUUID();
  const sends = await Promise.all(Array.from({ length: 10 }, () => rpc(a, 'send_message', { p_match_id: match_id, p_client_id: id, p_body: 'once' })));
  assert.equal(new Set(sends.map((s) => s.id)).size, 1);
});

test('three reports at the same moment are all counted', async () => {
  for (let round = 0; round < 3; round++) {
    const event = await newEvent();
    const [target, ...reporters] = await many(4, `Rep${round}`);
    for (const p of [target, ...reporters]) await join(p, event);
    await Promise.all(reporters.map((r) => rpc(r, 'report_user', { p_reported_id: target.id, p_reason: 'harassment' })));
    const [{ status }] = await sql('select status from public.profiles where id=$1', [target.id]);
    assert.equal(status, 'under_review');
  }
});

test('two moderators closing the last two reports at once never leave someone hidden with nothing to review', async () => {
  const event = await newEvent();
  const [target, a, b] = await Promise.all(['Tara', 'Ann', 'Bo'].map((n) => quickMember(n)));
  for (const p of [target, a, b]) assert.equal((await join(p, event)).ok, true);
  assert.equal((await rpc(a, 'report_user', { p_reported_id: target.id, p_reason: 'under_18' })).ok, true);
  assert.equal((await rpc(b, 'report_user', { p_reported_id: target.id, p_reason: 'other' })).ok, true);
  const mods = await Promise.all([signUpAdmin(), signUpAdmin()]);
  const ids = (await sql('select id from public.reports where reported_id=$1', [target.id])).map((r) => r.id);
  const answers = await Promise.all(ids.map((id, i) => rpc(mods[i], 'admin_resolve_report', { p_id: id, p_reason: 'x' })));
  assert.deepEqual(answers.map((r) => r.error ?? 'closed').sort(), ['closed', 'decide_account_first']);
  assert.equal((await rpc(mods[0], 'admin_user_action', { p_user_id: target.id, p_action: 'restore', p_reason: 'x' })).ok, true);
});
