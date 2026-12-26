// Runs the Maestro flows on a connected emulator or phone against local Supabase, and plays everyone else.
// Run: node apps/mobile/e2e/android.mjs --prepare        once, before the emulator starts: compiling and booting together is too
//                                                         much for a small machine. Leaves the code server running.
//      node apps/mobile/e2e/android.mjs <debug.apk>     Results: apps/mobile/test-results/android
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, openSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ANON, API, currentCode, db, join, MAIL, newEvent, photoWithExif, quickMember, rpc, serviceClient, signUpAdmin, sql, uniqueEmail } from '../../../supabase/tests-api/helpers.mjs';

const app = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${app}test-results/android`;
mkdirSync(OUT, { recursive: true });
const APP_ID = process.env.APP_ID ?? 'com.example.aura';
const METRO_LOG = `${OUT}/code-server.log`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const log = [];
const say = (text) => { console.log(text); log.push(text); };

async function until(what, check, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check().catch(() => null);
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await sleep(500);
  }
}
async function mailCode(email) {
  return until('sign-in email', async () => {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const msg = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
    return (msg.Text || msg.HTML).match(/\b\d{6}\b/)[0];
  });
}

let failed = 0;
function sayScreen() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
    const xml = adb('shell', 'cat', '/sdcard/ui.xml');
    const cursor = [...xml.matchAll(/<node [^>]*>/g)].map((m) => m[0]).find((n) => / focused="true"/.test(n) && /EditText/.test(n));
    const field = cursor ? /content-desc="([^"]*)"/.exec(cursor)?.[1] || 'a field without a name' : 'no field';
    say(`cursor in: ${field}`);
    const words = [...xml.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map((m) => m[1]);
    say(`on screen: ${[...new Set(words)].join(' | ').slice(0, 900) || 'no words'}`);
    return field;
  } catch (e) { say(`could not read the screen: ${String(e.message).split('\n')[0]}`); }
}
/** A screen that asks for something is ready to be typed in: no tap needed first. */
async function expectCursor(name) {
  await sleep(2000);
  const field = sayScreen();
  const ok = field === name;
  say(`${ok ? 'PASS' : 'FAIL'} the cursor is in ${name}`);
  if (!ok) failed++;
}
/** What a person would want to know first: the words on screen, the app's own log, and what the code server said. */
function explain() {
  sayScreen();
  try {
    const lines = adb('logcat', '-d', '-t', '4000').split('\n').filter((l) => /ReactNative|AndroidRuntime|ExpoModules|unknown:|SoLoader|ANR in|E \/?.*aura/.test(l));
    say(`app log:\n${lines.slice(-18).map((l) => l.slice(0, 260)).join('\n')}`);
  } catch { /* no log */ }
  try { say(`code server:\n${readFileSync(METRO_LOG, 'utf8').split('\n').filter(Boolean).slice(-12).join('\n').slice(-1500)}`); } catch { /* none */ }
}
/** Does not block, so that the other people can act while a flow runs. */
async function flow(name, env = {}) {
  const args = ['test', `${app}.maestro/${name}.yaml`, '-e', `APP_ID=${APP_ID}`, ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]),
    '--debug-output', `${OUT}/maestro-${name}`, '--format', 'junit', '--output', `${OUT}/${name}.xml`];
  const child = spawn('maestro', args, { cwd: OUT, timeout: 6 * 60_000, env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true' } });
  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  const ok = (await new Promise((r) => { child.on('close', r); child.on('error', (e) => { output += `Error ${e.message}`; r(1); }); })) === 0;
  say(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) {
    failed++;
    say(output.split('\n').filter((l) => /FAILED|not visible|not found|Error|Assertion/i.test(l)).slice(0, 6).join('\n'));
    explain();
    try { writeFileSync(`${OUT}/${name}-failed.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); } catch { /* no picture */ }
  }
  return ok;
}

/** Taps the middle of the first thing on screen whose words match. */
function tapText(pattern) {
  adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
  const xml = adb('shell', 'cat', '/sdcard/ui.xml');
  for (const [node] of xml.matchAll(/<node [^>]*>/g)) {
    const words = `${/ text="([^"]*)"/.exec(node)?.[1]}|${/content-desc="([^"]*)"/.exec(node)?.[1]}`;
    const box = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    if (!box || !pattern.test(words)) continue;
    const [, x1, y1, x2, y2] = box.map(Number);
    adb('shell', 'input', 'tap', String((x1 + x2) / 2), String((y1 + y2) / 2));
    return true;
  }
  return false;
}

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
let filming = true;
let film = Promise.resolve();
const startFilming = () => { film = (async () => {
  // Android records three minutes at a time.
  for (let i = 1; filming; i++) {
    const part = spawn('adb', ['shell', 'screenrecord', '--time-limit', '175', '--bit-rate', '1000000', '--size', '360x800', `/sdcard/run-${String(i).padStart(2, '0')}.mp4`], { stdio: 'ignore' });
    await new Promise((r) => part.on('exit', r));
    await sleep(300);
  }
})(); };

try {
  // The same layout with fewer pixels to draw, because the emulator draws with the processor (411 x 914 points either way).
  adb('shell', 'wm', 'size', '720x1600');
  adb('shell', 'wm', 'density', '280');
  // Android's own parts may be slow on a small machine. Their dialogs must not cover the app; the app's own are counted below.
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  adb('install', '-r', '-g', '-t', process.argv[2]);
  // Permissions are asked for like on a new phone.
  try { adb('shell', 'pm', 'revoke', APP_ID, 'android.permission.CAMERA'); } catch { /* not granted */ }
  const port = new URL(API).port;
  adb('reverse', 'tcp:8081', 'tcp:8081');
  adb('reverse', `tcp:${port}`, `tcp:${port}`);
  adb('push', `${app}e2e/photo.jpg`, '/sdcard/Pictures/aura-photo.jpg');
  adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Pictures/aura-photo.jpg');
  await compile();
  await until('a calm phone', async () => Number(adb('shell', 'cat', '/proc/loadavg').split(' ')[0]) < 3, 240_000).catch(() => say('the phone is still busy'));
  // A dialog of the system that was already open before they were hidden.
  adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
  if (/System UI isn|Process system isn|Pixel Launcher isn/.test(adb('shell', 'cat', '/sdcard/ui.xml'))) say(`the system was slow to start; its dialog was closed: ${tapText(/^(Wait|Close app)\|/)}`);
  startFilming();

  const email = uniqueEmail('maya');
  const steps = async () => {
    if (!await flow('01-sign-up', { EMAIL: email })) return;
    await sleep(1000);
    if (!await flow('02a-code', { CODE: await mailCode(email) })) return;
    await expectCursor('Day');
    if (!await flow('02-onboarding')) return;
    // The system photo picker: the newest picture, then "Done" or "Crop".
    await sleep(3000);
    sayScreen();
    if (!tapText(/photo taken|^Photo|aura-photo/i)) adb('shell', 'input', 'tap', '180', '1100');
    await sleep(2500);
    tapText(/^(Done|Add|Select).*\||\|(Done|Add|Select)/i);
    await sleep(2500);
    tapText(/crop|done|✓/i);
    await sleep(1500);
    sayScreen();
    if (!await flow('03-after-photo')) return;

    const [{ id }] = await sql('select id from auth.users where email=$1', [email]);
    const mod = await signUpAdmin();
    const item = await until('the selfie in the queue', async () => (await rpc(mod, 'admin_verification_queue')).find((v) => v.user_id === id));
    await rpc(mod, 'admin_review_verification', { p_id: item.id, p_approve: true, p_photo_ids: item.photo_ids });
    const event = await newEvent();
    const vik = await quickMember('Vik', 'man');
    await serviceClient.storage.from('photos').upload(`${vik.id}/main.jpg`, photoWithExif(), { contentType: 'image/jpeg' });
    await join(vik, event);
    if (!await flow('04a-scan')) return;
    await expectCursor('Event code');
    const before = await currentCode(event);
    const fresh = await until('a fresh code', async () => { const c = await currentCode(event); return c !== before && c; }, 40_000);
    if (!await flow('04-join', { EVENT_CODE: fresh })) return;
    if (!await flow('05-compliment')) return;
    const [c] = await until('the compliment', async () => { const list = await rpc(vik, 'get_inbox_compliments'); return list.length && list; });
    const { match_id } = await rpc(vik, 'respond_to_compliment', { p_id: c.id, p_accept: true });
    const answer = until('her message', async () => (await vik.client.from('messages').select('body').eq('match_id', match_id)).data?.some((m) => /Maestro/.test(m.body)), 180_000)
      .then(() => rpc(vik, 'send_message', { p_match_id: match_id, p_client_id: crypto.randomUUID(), p_body: 'Hello back' })).catch(() => undefined);
    const chatted = await flow('06-chat');
    await Promise.race([answer, sleep(1000)]);
    if (!chatted) return;
    if (!await flow('07-safety')) return;
    if (await flow('08-delete')) {
      const [{ n }] = await sql('select count(*)::int as n from auth.users where id=$1', [id]);
      say(n === 0 ? 'PASS the account is gone from the server' : 'FAIL the account is still on the server');
      if (n) failed++;
    }
  };
  await steps();
  const bad = adb('logcat', '-d', '-t', '20000').split('\n').filter((l) => /FATAL EXCEPTION|ReactNativeJS: .*(Error|Exception)/.test(l) || l.includes(`ANR in ${APP_ID}`));
  if (bad.length) {
    failed++;
    say(`FAIL crashes or errors in the phone's log:\n${[...new Set(bad.map((l) => l.replace(/^.*?: /, '').slice(0, 200)))].slice(0, 12).join('\n')}`);
  }
} catch (e) {
  failed++;
  say(`FAIL ${e.message}`);
} finally {
  filming = false;
  try { adb('shell', 'pkill', '-2', 'screenrecord'); } catch { /* none running */ }
  await Promise.race([film, sleep(4000)]);
  for (const f of adb('shell', 'ls /sdcard/run-*.mp4 2>/dev/null || true').split('\n').filter(Boolean)) {
    try { adb('pull', f.trim(), OUT); } catch { /* cut short */ }
  }
  for (const f of readdirSync(OUT)) if (/^\d\d-.*\.png$/.test(f)) { mkdirSync(`${OUT}/screens`, { recursive: true }); renameSync(`${OUT}/${f}`, `${OUT}/screens/${f}`); }
  writeFileSync(`${OUT}/summary.txt`, `${log.join('\n')}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`, { flag: 'a' });
  try { if (metro) process.kill(-metro.pid); } catch { /* gone */ }
  await db.end();
}
say(failed ? `${failed} failed` : 'all flows passed');
process.exit(failed ? 1 : 0);
