// Runs the Maestro flows on a connected emulator or phone against local Supabase, and plays everyone else.
// Run: node apps/mobile/e2e/android.mjs --prepare        once, before the emulator starts: compiling and booting together is too
//                                                         much for a small machine. Leaves the code server running.
//      node apps/mobile/e2e/android.mjs <debug.apk>     Results: apps/mobile/test-results/android
import { spawn } from 'node:child_process';
import { openSync, readFileSync } from 'node:fs';
import { ANON, API, currentCode, db, join, MAIL, newEvent, photoWithExif, quickMember, rpc, serviceClient, signUpAdmin, sql, uniqueEmail } from '../../../supabase/tests-api/helpers.mjs';
import { adb, app, expectCursor, expectInside, expectScreenshots, finish, flow, onFailure, OUT, pickPhoto, prepare, result, say, sleep, typeCode, until } from './phone.mjs';

const METRO_LOG = `${OUT}/code-server.log`;
async function mailCode(email) {
  return until('sign-in email', async () => {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const msg = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
    return (msg.Text || msg.HTML).match(/\b\d{6}\b/)[0];
  });
}

onFailure(() => {
  try { say(`code server:\n${readFileSync(METRO_LOG, 'utf8').split('\n').filter(Boolean).slice(-12).join('\n').slice(-1500)}`); } catch { /* none */ }
});

// The app loads its code from this computer, as in development.
const running = await fetch('http://localhost:8081/status').then((r) => r.ok).catch(() => false);
let metro = null;
if (!running) {
  const out = openSync(METRO_LOG, 'w');
  metro = spawn('pnpm', ['exec', 'expo', 'start', '--port', '8081'], {
    cwd: app, stdio: ['ignore', out, out], detached: true,
    env: { ...process.env, CI: '1', EXPO_OFFLINE: '1', DO_NOT_TRACK: '1', EXPO_PUBLIC_SUPABASE_URL: API, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ANON, EXPO_PUBLIC_DEMO_MODE: '' },
  });
  metro.unref();
}
/** Compiles the app once, with the address the app itself uses, so that no test waits for it. */
async function compile() {
  await until('the development server', async () => (await fetch('http://localhost:8081/status')).ok, 90_000);
  const manifest = await (await fetch('http://localhost:8081/', { headers: { 'expo-platform': 'android', accept: 'application/json' } })).json().catch(() => null);
  const code = manifest?.launchAsset?.url?.replace(/^https?:\/\/[^/]+/, 'http://localhost:8081') ?? 'http://localhost:8081/.expo/.virtual-metro-entry.bundle?platform=android&dev=true&minify=false';
  const begun = Date.now();
  const res = await fetch(code);
  const size = (await res.arrayBuffer()).byteLength;
  say(`the app code: ${res.status}, ${(size / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - begun) / 1000)} s`);
  if (!res.ok) throw new Error('the app code does not compile');
}
if (process.argv[2] === '--prepare') {
  await compile();
  await db.end();
  process.exit(0);
}

try {
  await prepare(process.argv[2], async () => {
    const { port } = new URL(API);
    adb('reverse', 'tcp:8081', 'tcp:8081');
    adb('reverse', `tcp:${port}`, `tcp:${port}`);
    await compile();
  });

  const email = uniqueEmail('maya');
  const steps = async () => {
    if (!await flow('01-sign-up', { EMAIL: email })) return;
    const signedIn = await typeCode(await mailCode(email));
    if (!signedIn.ok) return;
    await expectCursor('Day', signedIn.touched);
    expectScreenshots(true, 'the birth date');
    if (!await flow('02-birth-date')) return;
    await expectCursor('First name');
    if (!await flow('02b-name-to-photos')) return;
    await pickPhoto();
    if (!await flow('03-after-photo')) return;

    const [{ id }] = await sql('select id from auth.users where email=$1', [email]);
    const mod = await signUpAdmin();
    const item = await until('the selfie in the queue', async () => (await rpc(mod, 'admin_verification_queue')).find((v) => v.user_id === id));
    await rpc(mod, 'admin_review_verification', { p_id: item.id, p_approve: true, p_photo_ids: item.photo_ids });
    const event = await newEvent();
    const vik = await quickMember('Vik', 'man');
    await serviceClient.storage.from('photos').upload(`${vik.id}/main.jpg`, photoWithExif(), { contentType: 'image/jpeg' });
    await join(vik, event);
    await join(await quickMember('Wim', 'man'), event);
    expectInside('Home');
    if (!await flow('04a-scan')) return;
    await expectCursor('Event code');
    const before = await currentCode(event);
    const fresh = await until('a fresh code', async () => { const c = await currentCode(event); return c !== before && c; }, 40_000);
    if (!await flow('04-join', { EVENT_CODE: fresh })) return;
    expectInside('the room');
    expectScreenshots(false, 'the room');
    if (!await flow('05-compliment')) return;
    const [c] = await until('the compliment', async () => { const list = await rpc(vik, 'get_inbox_compliments'); return list.length && list; });
    const { match_id } = await rpc(vik, 'respond_to_compliment', { p_id: c.id, p_accept: true });
    const answer = until('her message', async () => (await vik.client.from('messages').select('body').eq('match_id', match_id)).data?.some((m) => /Maestro/.test(m.body)), 180_000)
      .then(() => rpc(vik, 'send_message', { p_match_id: match_id, p_client_id: crypto.randomUUID(), p_body: 'Hello back' })).catch(() => undefined);
    const chatted = await flow('06-chat');
    await Promise.race([answer, sleep(1000)]);
    if (!chatted) return;
    expectInside('the chat');
    expectScreenshots(false, 'the chat');
    if (!await flow('06b-back')) return;
    if (!await flow('07-safety')) return;
    if (await flow('08-delete')) {
      const [{ n }] = await sql('select count(*)::int as n from auth.users where id=$1', [id]);
      result(n === 0, 'the account is gone from the server');
    }
  };
  await steps();
} catch (e) {
  result(false, e.message);
} finally {
  process.exitCode = (await finish()) ? 1 : 0;
  try { if (metro) process.kill(-metro.pid); } catch { /* gone */ }
  await db.end();
}
process.exit();
