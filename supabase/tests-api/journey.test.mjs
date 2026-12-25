// The whole journey through the public API with two people and a moderator.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API, EXIF_MARKER, db, fn, join, newClient, rpc, signUpAdmin, signUpWithCode, sql, uniqueEmail, uploadRaw,
} from './helpers.mjs';

const clients = [];
after(async () => {
  for (const c of clients) await c.removeAllChannels();
  await db.end();
});

async function register(name, gender, show) {
  const me = await signUpWithCode(uniqueEmail(name.toLowerCase()));
  clients.push(me.client);
  assert.equal((await rpc(me, 'set_birth_date', { p_date: '2001-05-05' })).ok, true);
  assert.equal((await rpc(me, 'update_profile', { p_first_name: name, p_vibe_tags: ['music', 'dance', 'chai'], p_intent: 'open' })).ok, true);
  assert.equal((await rpc(me, 'set_preferences', { p_gender: gender, p_show_me: show })).ok, true);
  { const r = await fn(me, 'register-photo', { upload_path: await uploadRaw(me), position: 1 }); assert.equal(r.ok, true, JSON.stringify(r)); }
  const started = await rpc(me, 'start_verification');
  assert.equal(started.ok, true);
  assert.equal((await fn(me, 'register-selfie', { upload_path: await uploadRaw(me), request_id: started.id })).ok, true);
  assert.equal((await rpc(me, 'accept_terms', { p_version: '1' })).ok, true);
  assert.equal((await rpc(me, 'complete_onboarding')).ok, true);
  return me;
}

const signedUrl = async (who, path) => (await fn(who, 'media-urls', { paths: [path] })).urls[path];
const photoPath = async (userId) =>
  (await sql('select storage_path from public.profile_photos where user_id=$1 and position=1', [userId]))[0].storage_path;

function listen(who, topic) {
  return new Promise((resolve) => {
    let signals = 0;
    who.client.realtime.setAuth().then(() => {
      const channel = who.client.channel(topic, { config: { private: true } });
      channel.on('broadcast', { event: 'changed' }, (m) => { signals++; channel.lastPayload = m.payload; });
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') resolve({ ok: true, count: () => signals, channel });
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') resolve({ ok: false });
      });
    });
  });
}
const waitFor = async (check, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
};

test('sign up, approve, join, compliment, match, chat, block, report, delete', { timeout: 120_000 }, async () => {
  const asha = await register('Asha', 'woman', ['man']);
  const vik = await register('Vik', 'man', ['woman']);
  const mod = await signUpAdmin();
  clients.push(mod.client);

  // Photos are stripped on the server and nothing else can reach them.
  const vikPhoto = await photoPath(vik.id);
  const own = await signedUrl(vik, vikPhoto);
  const bytes = Buffer.from(await (await fetch(API + own)).arrayBuffer());
  assert.equal(bytes[0], 0xff);
  assert.ok(!bytes.includes(EXIF_MARKER), 'EXIF and trailing data removed');
  assert.equal((await sql(`select count(*)::int as n from storage.objects where bucket_id='uploads' and name like $1`, [`${vik.id}/%`]))[0].n, 0);
  assert.ok((await vik.client.storage.from('photos').download(vikPhoto)).error, 'no direct download, even own');
  assert.ok((await vik.client.storage.from('photos').upload(`${vik.id}/swap.jpg`, bytes, { contentType: 'image/jpeg' })).error, 'cannot write photos');
  assert.ok((await vik.client.storage.from('uploads').upload(`${asha.id}/x.jpg`, bytes, { contentType: 'image/jpeg' })).error, 'cannot write another folder');
  assert.equal(await signedUrl(asha, vikPhoto), undefined, 'a stranger gets no link');
  assert.equal((await fn(asha, 'register-photo', { upload_path: `${vik.id}/x.jpg` })).error, 'bad_path');
  for (const position of [1.5, 1e12, -1, '1']) {
    assert.equal((await fn(asha, 'register-photo', { upload_path: await uploadRaw(asha), position })).error, 'invalid');
  }
  const junk = `${asha.id}/junk.jpg`;
  await asha.client.storage.from('uploads').upload(junk, Buffer.from('<html>not a picture</html>'), { contentType: 'image/jpeg' });
  assert.equal((await fn(asha, 'register-photo', { upload_path: junk })).error, 'image_not_jpeg');
  assert.ok((await newClient().functions.invoke('media-urls', { body: { paths: [vikPhoto] } })).error, 'signed out');

  // Moderator reviews the selfies.
  const queue = await rpc(mod, 'admin_verification_queue');
  const mine = queue.filter((q) => [asha.id, vik.id].includes(q.user_id));
  assert.equal(mine.length, 2);
  assert.ok(await signedUrl(mod, mine[0].selfie_path), 'moderator can see a selfie');
  assert.equal(await signedUrl(asha, mine[0].selfie_path), undefined, 'nobody else can, not even its owner');
  for (const q of mine) assert.equal((await rpc(mod, 'admin_review_verification', { p_id: q.id, p_approve: true, p_photo_ids: q.photo_ids })).ok, true);

  // Event and host code.
  const saved = await rpc(mod, 'admin_save_event', {
    p_id: null, p_name: 'Journey Night', p_venue_label: 'Main lawn',
    p_starts_at: new Date(Date.now() - 3600e3).toISOString(), p_ends_at: new Date(Date.now() + 4 * 3600e3).toISOString(),
    p_status: 'live', p_capacity: 100, p_join_mode: 'rotating', p_allowed_email_domain: 'college.test', p_max_session_minutes: 240,
  });
  assert.equal(saved.ok, true);
  const host = await rpc(mod, 'host_get_code', { p_event_id: saved.id });
  assert.equal(host.code.length, 10);
  await assert.rejects(rpc(asha, 'host_get_code', { p_event_id: saved.id }), /host access/);

  assert.equal((await join(asha, saved.id)).ok, true);
  assert.equal((await join(vik, saved.id)).ok, true);
  const room = await rpc(asha, 'get_room_members', { p_event_id: saved.id });
  assert.deepEqual(room.map((r) => r.first_name), ['Vik']);
  assert.ok(await signedUrl(asha, room[0].photo_path), 'photo visible in the room');
  const small = Buffer.from(await (await fetch(API + (await signedUrl(asha, room[0].thumb_path)))).arrayBuffer());
  assert.equal(small[0], 0xff, 'the server made a thumbnail');
  assert.ok(!small.includes(EXIF_MARKER));
  assert.ok(small.length < 40_000);

  // Realtime: only your own channel, and signals carry no data.
  const ashaLive = await listen(asha, `user:${asha.id}`);
  assert.equal(ashaLive.ok, true, 'can listen to own channel');
  assert.equal((await listen(vik, `user:${asha.id}`)).ok, false, 'cannot listen to someone else');

  const sent = await rpc(vik, 'send_compliment', { p_receiver_id: asha.id, p_template_id: 1 });
  assert.equal(sent.ok, true);
  assert.ok(await waitFor(() => ashaLive.count() > 0), 'receiver was signalled');
  assert.equal(JSON.stringify(ashaLive.channel.lastPayload).includes(vik.id), false, 'signal has no data');

  const [c] = await rpc(asha, 'get_inbox_compliments');
  assert.equal(c.first_name, 'Vik');
  const accepted = await rpc(asha, 'respond_to_compliment', { p_id: c.id, p_accept: true });
  assert.equal(accepted.ok, true);
  const match = accepted.match_id;

  const clientId = crypto.randomUUID();
  const first = await rpc(asha, 'send_message', { p_match_id: match, p_client_id: clientId, p_body: 'Hi! http://example.com' });
  const retry = await rpc(asha, 'send_message', { p_match_id: match, p_client_id: clientId, p_body: 'Hi! http://example.com' });
  assert.equal(first.id, retry.id);
  const thread = await vik.client.from('messages').select('id,body,sender_id').eq('match_id', match);
  assert.equal(thread.data.length, 1);
  assert.equal((await listen(vik, `match:${match}`)).ok, true, 'member can listen to the match');
  const stranger = await register('Zed', 'man', ['woman']);
  assert.equal((await listen(stranger, `match:${match}`)).ok, false, 'a third person cannot');
  assert.equal((await stranger.client.from('messages').select('id').eq('match_id', match)).data.length, 0);

  // Report and block.
  assert.equal((await rpc(asha, 'report_user', { p_reported_id: vik.id, p_reason: 'harassment', p_context_type: 'chat', p_context_id: match, p_block: true })).ok, true);
  assert.equal((await rpc(asha, 'get_matches')).length, 0);
  assert.equal((await rpc(vik, 'get_matches')).length, 0);
  assert.equal(await signedUrl(vik, await photoPath(asha.id)), undefined);
  // The block must not show here either: it looks like any compliment that was never answered.
  const [ended] = await rpc(vik, 'get_sent_compliments');
  assert.deepEqual([ended.state, ended.match_id], ['sent', null]);
  const reports = await rpc(mod, 'admin_report_queue');
  const report = reports.find((r) => r.reported_id === vik.id);
  const detail = await rpc(mod, 'admin_report_detail', { p_id: report.id });
  assert.equal(detail.evidence.messages.length, 1);

  // Download, then delete.
  const exported = await rpc(asha, 'export_my_data');
  assert.equal(exported.messages_sent.length, 1);
  assert.equal((await fn(asha, 'delete-account', {})).ok, true);
  assert.equal((await sql('select count(*)::int as n from auth.users where id=$1', [asha.id]))[0].n, 0);
  assert.equal((await sql('select count(*)::int as n from storage.objects where name like $1', [`${asha.id}/%`]))[0].n, 0, 'every file gone');
  assert.equal((await sql('select count(*)::int as n from public.messages where match_id=$1', [match]))[0].n, 0);
  assert.equal((await sql('select count(*)::int as n from public.reports where reporter_id=$1', [asha.id]))[0].n, 1, 'report kept');
});
