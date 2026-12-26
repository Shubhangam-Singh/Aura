// The phone tools shared by android.mjs (the app with a server) and android-demo.mjs (the demo app as people download it).
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const app = fileURLToPath(new URL('..', import.meta.url));
export const OUT = `${app}test-results/${process.env.RESULTS ?? 'android'}`;
mkdirSync(OUT, { recursive: true });
// The same file the app is built with, so filling in the real identity does not break the runs.
const identity = JSON.parse(readFileSync(new URL('../../../packages/shared/src/identity.json', import.meta.url), 'utf8'));
export const APP_ID = process.env.APP_ID ?? (process.env.APP_VARIANT === 'demo' ? `${identity.bundleId}.demo` : identity.bundleId);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A frozen phone must not freeze the run: then nothing would say what happened.
export const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: args[0] === 'install' ? 400_000 : 90_000 });
const PHONE_LOG = `${OUT}/phone.log`;
const log = [];
const unchecked = [];
let failed = 0;
export const say = (text) => { console.log(text); log.push(text); };
export function result(ok, what) {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) failed++;
  return ok;
}
/** Said again in the last line, so that "passed" never hides it. */
function notChecked(what) {
  unchecked.push(what);
  say(`NOT CHECKED: ${what}`);
}

export async function until(what, check, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check().catch(() => null);
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await sleep(500);
  }
}

/** Everything on the screen. Fails when the screen never stands still, and never answers with an older picture. */
function nodes(...options) {
  adb('shell', 'rm', '-f', '/sdcard/ui.xml');
  adb('shell', 'uiautomator', 'dump', ...options, '/sdcard/ui.xml');
  return [...adb('shell', 'cat', '/sdcard/ui.xml').matchAll(/<node [^>]*>/g)].map(([n]) => {
    const of = (name) => new RegExp(` ${name}="([^"]*)"`).exec(n)?.[1] ?? '';
    const box = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(of('bounds'));
    return { text: of('text'), label: of('content-desc'), kind: of('class'), app: of('package'), cursor: of('focused') === 'true', box: box ? box.slice(1).map(Number) : null };
  });
}
export function sayScreen() {
  try {
    const all = nodes();
    const cursor = all.find((n) => n.cursor && /EditText/.test(n.kind));
    const field = cursor ? cursor.label || 'a field without a name' : 'no field';
    say(`cursor in: ${field}`);
    say(`on screen: ${[...new Set(all.flatMap((n) => [n.text, n.label]).filter(Boolean))].join(' | ').slice(0, 900) || 'no words'}`);
    return field;
  } catch (e) { say(`could not read the screen: ${String(e.message).split('\n')[0]}`); }
}
/**
 * A screen that asks for something is ready to be typed in: the cursor is there and the keyboard is open.
 * Android opens its keyboard only while the phone is being touched. Typed key presses look like a plugged-in keyboard, so
 * the step before must have ended with a touch (`touched`).
 */
export async function expectCursor(name, touched = true) {
  await sleep(2000);
  const field = sayScreen();
  result(field === name, `the cursor is in ${name}`);
  if (!touched) return notChecked(`the keyboard for ${name}, because the step before did not end with a touch`);
  if (result(/mInputShown=true/.test(adb('shell', 'dumpsys', 'input_method')), `the keyboard is open for ${name}`)) return;
  say(adb('shell', 'dumpsys', 'input').split('\n').filter((l) => /touch ?mode/i.test(l)).slice(0, 4).join('\n'));
  say(readFileSync(PHONE_LOG, 'utf8').split('\n').filter((l) => /ImeTracker|InputMethodManager/.test(l)).slice(-12).map((l) => l.slice(0, 260)).join('\n'));
}
/** Types the sign-in code, the last digit by touching the on-screen keyboard as a person does. Says whether that was possible. */
export async function typeCode(code) {
  // The countdown changes this screen every second, so wait until it is over.
  await until('the countdown to end', async () => {
    const words = nodes().map((n) => n.text).join('\n');
    return /Check.your.email/.test(words) && !/ask.for.a.new.one/.test(words);
  }, 90_000);
  await expectCursor('Code');
  adb('shell', 'input', 'text', code.slice(0, 5));
  await sleep(1500);
  let key;
  try {
    const keys = nodes('--windows').filter((n) => n.box && /inputmethod/.test(n.app));
    key = keys.find((n) => [n.text, n.label].includes(code[5]));
    if (!key) say(`the on-screen keyboard shows: ${[...new Set(keys.flatMap((n) => [n.text, n.label]).filter(Boolean))].join(' ').slice(0, 300) || 'nothing that can be read'}`);
  } catch (e) { say(`could not read the on-screen keyboard: ${String(e.message).split('\n')[0]}`); }
  if (key) tap(key);
  else adb('shell', 'input', 'text', code[5]);
  const born = await until('the birth date', async () => nodes().some((n) => /When.were.you.born/.test(n.text)), 40_000).catch(() => false);
  if (!result(!!born, '02a the code is typed and accepted')) explain();
  return { ok: !!born, touched: !!key };
}
function tap({ box: [x1, y1, x2, y2] }) {
  adb('shell', 'input', 'tap', String(Math.round((x1 + x2) / 2)), String(Math.round((y1 + y2) / 2)));
}
/** Whether the phone answers, and shows our app. */
function inFront() {
  try { return new RegExp(`ResumedActivity[^\\n]*${APP_ID.replaceAll('.', '\\.')}/`).test(adb('shell', 'dumpsys', 'activity', 'activities')); } catch { return false; }
}
/** Nothing with words may be under the status bar at the top or the phone's own bar at the bottom. */
export function expectInside(screen) {
  let all;
  try { all = nodes().filter((n) => n.app === APP_ID && n.box && (n.text || n.label) && n.box[3] > n.box[1]); } catch (e) {
    return result(false, `safe areas on ${screen}: could not read the screen (${String(e.message).split('\n')[0]})`);
  }
  if (!all.length) return result(false, `safe areas on ${screen}: the app is not on the screen`);
  // The last line counts: "Override size" stands below "Physical size". Android also lists bars from before the size was
  // changed, so only those that fit the size of now may be compared with what the app shows.
  const [width, height] = adb('shell', 'wm', 'size').trim().split('\n').at(-1).match(/(\d+)x(\d+)/).slice(1).map(Number);
  const bars = [...adb('shell', 'dumpsys', 'window').matchAll(/type=(statusBars|navigationBars)[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/g)]
    .map(([, type, ...box]) => ({ type, box: box.map(Number) }));
  const top = bars.filter((b) => b.type === 'statusBars' && b.box[1] === 0 && b.box[2] === width && b.box[3] > 0).map((b) => b.box[3]);
  const bottom = bars.filter((b) => b.type === 'navigationBars' && b.box[2] === width && b.box[3] === height && b.box[1] < height).map((b) => b.box[1]);
  if (!top.length || !bottom.length || all.some((n) => n.box[2] > width || n.box[3] > height)) {
    return result(false, `safe areas on ${screen}: the bars do not fit the screen of ${width} x ${height}: ${[...new Set(bars.map((b) => `${b.type} ${b.box}`))].slice(0, 8).join('; ') || 'none found'}`);
  }
  const [from, to] = [Math.max(...top), Math.min(...bottom)];
  const under = all.filter((n) => n.box[1] < from || n.box[3] > to);
  return result(!under.length, `safe areas on ${screen}, ${width} x ${height}: ${under.length ? `outside ${from} to ${to}: ${under.slice(0, 5).map((n) => `${n.label || n.text} ${n.box}`).join('; ')}`
    : `the bars end at ${from} and begin at ${to}, the app's words are between ${Math.min(...all.map((n) => n.box[1]))} and ${Math.max(...all.map((n) => n.box[3]))}`}`);
}
/** Android refuses a picture of a protected screen, or makes it black. Our darkest colour is not black, so neither can be mixed up. */
export function expectScreenshots(allowed, screen) {
  if (!inFront()) return result(false, `screenshots of ${screen}: the app is not on the screen`);
  let raw = Buffer.alloc(0);
  try { raw = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 26, timeout: 60_000, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* refused */ }
  if (raw.length < 1000) return result(!allowed, `screenshots of ${screen} are blocked (the phone gave no picture)`);
  const [width, height] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const start = raw.length - width * height * 4;
  let lit = 0;
  let all = 0;
  // The middle of the screen, without the phone's own bars.
  for (let y = Math.round(height * 0.2); y < height * 0.8; y += 8) for (let x = 0; x < width; x += 8) {
    const at = start + (y * width + x) * 4;
    all++;
    if (raw[at] || raw[at + 1] || raw[at + 2]) lit++;
  }
  result(allowed ? lit > all * 0.9 : lit === 0, `screenshots of ${screen} are ${allowed ? 'possible' : 'blocked'} (${Math.round((100 * lit) / all)}% of the picture is not black)`);
}

let explainMore = () => undefined;
export const onFailure = (more) => { explainMore = more; };
/** What a person would want to know first: the words on screen and the app's own log. */
function explain() {
  sayScreen();
  try {
    const lines = readFileSync(PHONE_LOG, 'utf8').split('\n').slice(-4000).filter((l) => /ReactNative|AndroidRuntime|ExpoModules|unknown:|SoLoader|ANR in|E \/?.*aura/.test(l));
    say(`app log:\n${lines.slice(-18).map((l) => l.slice(0, 260)).join('\n')}`);
  } catch { /* no log */ }
  explainMore();
}
/** Does not block, so that the other people can act while a flow runs. */
export async function flow(name, env = {}) {
  const args = ['test', `${app}.maestro/${name}.yaml`, '-e', `APP_ID=${APP_ID}`, ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]),
    '--debug-output', `${OUT}/maestro-${name}`, '--format', 'junit', '--output', `${OUT}/${name}.xml`];
  const child = spawn('maestro', args, { cwd: OUT, timeout: 6 * 60_000, env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true' } });
  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  const ok = (await new Promise((r) => { child.on('close', r); child.on('error', (e) => { output += `Error ${e.message}`; r(1); }); })) === 0;
  if (!result(ok, name)) {
    say(output.split('\n').filter((l) => /FAILED|not visible|not found|Error|Assertion/i.test(l)).slice(0, 6).join('\n'));
    explain();
    try { writeFileSync(`${OUT}/${name}-failed.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); } catch { /* no picture */ }
  }
  return ok;
}

/** Taps the middle of the first thing on screen whose words match "text|label". */
export function tapText(pattern) {
  let found;
  try { found = nodes().find((n) => n.box && pattern.test(`${n.text}|${n.label}`)); } catch { /* the screen does not stand still */ }
  if (found) tap(found);
  return !!found;
}
/** The system photo picker: the newest picture, then "Done" or "Crop". */
export async function pickPhoto() {
  await sleep(3000);
  sayScreen();
  if (!tapText(/photo taken|^Photo|aura-photo/i)) adb('shell', 'input', 'tap', '180', '1100');
  await sleep(2500);
  tapText(/^(Done|Add|Select).*\||\|(Done|Add|Select)/i);
  await sleep(2500);
  tapText(/crop|done|✓/i);
  await sleep(1500);
  sayScreen();
}

let filming = false;
let film = Promise.resolve();
function startFilming() {
  filming = true;
  film = (async () => {
    // Android records three minutes at a time.
    for (let i = 1; filming; i++) {
      const part = spawn('adb', ['shell', 'screenrecord', '--time-limit', '175', '--bit-rate', '1000000', '--size', '360x800', `/sdcard/run-${String(i).padStart(2, '0')}.mp4`], { stdio: 'ignore' });
      await new Promise((r) => part.on('exit', r));
      await sleep(300);
    }
  })();
}
let logcat = null;
/** Installs the app on a phone that has never seen it, and keeps the phone's whole log from here on. */
export async function prepare(apk, beforeCalm = async () => undefined) {
  // The same layout with fewer pixels to draw, because the emulator draws with the processor (411 x 914 points either way).
  adb('shell', 'wm', 'size', '720x1600');
  adb('shell', 'wm', 'density', '280');
  // Android's own parts may be slow on a small machine. Their dialogs must not cover the app; the app's own are counted below.
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  adb('logcat', '-c');
  logcat = spawn('adb', ['logcat', '-v', 'threadtime'], { stdio: ['ignore', 'pipe', 'ignore'] });
  logcat.stdout.pipe(createWriteStream(PHONE_LOG));
  adb('install', '-r', '-g', '-t', apk);
  say(`the phone runs ${adb('shell', 'getprop', 'ro.product.cpu.abilist').trim()}; the app was installed as ${/primaryCpuAbi=(\S+)/.exec(adb('shell', 'dumpsys', 'package', APP_ID))?.[1]}`);
  // Permissions are asked for like on a new phone.
  try { adb('shell', 'pm', 'revoke', APP_ID, 'android.permission.CAMERA'); } catch { /* not granted */ }
  adb('push', `${app}e2e/photo.jpg`, '/sdcard/Pictures/aura-photo.jpg');
  adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Pictures/aura-photo.jpg');
  await beforeCalm();
  await until('a calm phone', async () => Number(adb('shell', 'cat', '/proc/loadavg').split(' ')[0]) < 3, 240_000).catch(() => say('the phone is still busy'));
  // A dialog of the system that was already open before they were hidden.
  let open = [];
  try { open = nodes(); } catch { /* the screen does not stand still */ }
  if (open.some((n) => /(System UI|Process system|Pixel Launcher) isn/.test(n.text))) say(`the system was slow to start; its dialog was closed: ${tapText(/^(Wait|Close app)\|/)}`);
  startFilming();
}
/** Crashes of the app in Java or native code, "not responding", and every error the app's JavaScript printed. */
export const BAD = [/FATAL EXCEPTION/, new RegExp(`>>> ${APP_ID.replaceAll('.', '\\.')} <<<`), new RegExp(`ANR in ${APP_ID.replaceAll('.', '\\.')}`), / E ReactNativeJS/, /ReactNativeJS.*(Error|Exception|unhandled)/i];
/** The reason of a crash stands in the lines after "FATAL EXCEPTION": the message, and every "Caused by". */
function crashReasons(lines) {
  const at = lines.findIndex((l) => /FATAL EXCEPTION/.test(l));
  if (at < 0) return [];
  const block = lines.slice(at, at + 200).filter((l) => /AndroidRuntime/.test(l)).map((l) => l.replace(/^.*?AndroidRuntime: /, ''));
  return [...block.slice(0, 7), ...block.slice(7).filter((l) => /Caused by|Suppressed|couldn't find|dlopen|SoSource/.test(l))].map((l) => l.slice(0, 700)).slice(0, 25);
}
export async function finish() {
  filming = false;
  try { adb('shell', 'pkill', '-2', 'screenrecord'); } catch { /* none running */ }
  await Promise.race([film, sleep(4000)]);
  // The log must reach to this very moment, or a crash could be missing from it.
  const end = `aura-test-end-${Date.now()}`;
  const read = () => { try { return readFileSync(PHONE_LOG, 'utf8'); } catch { return ''; } };
  try { adb('shell', 'log', '-t', 'AuraTest', end); } catch { /* said below */ }
  const whole = await until('the end of the phone log', async () => read().includes(end), 15_000).catch(() => false);
  logcat?.kill();
  const lines = read().split('\n');
  const bad = lines.filter((l) => BAD.some((b) => b.test(l)));
  result(whole && !bad.length, `the phone's log, ${lines.length} lines from the installation on: ${bad.length ? `\n${[...new Set(bad.map((l) => l.slice(0, 240)))].slice(0, 15).join('\n')}`
    : whole ? 'no crash and no error of the app' : 'it stops before the end of the run, so a crash could be missing'}`);
  const reasons = crashReasons(lines);
  if (reasons.length) say(`why it crashed:\n${reasons.join('\n')}`);
  try {
    for (const f of adb('shell', 'ls /sdcard/run-*.mp4 2>/dev/null || true').split('\n').filter(Boolean)) adb('pull', f.trim(), OUT);
  } catch { /* cut short */ }
  for (const f of readdirSync(OUT)) if (/^(\d\d|demo)-.*\.png$/.test(f)) { mkdirSync(`${OUT}/screens`, { recursive: true }); renameSync(`${OUT}/${f}`, `${OUT}/screens/${f}`); }
  say(failed ? `${failed} failed` : `all flows passed${unchecked.length ? `, but not checked: ${unchecked.join('; ')}` : ''}`);
  writeFileSync(`${OUT}/summary.txt`, `${log.join('\n')}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`, { flag: 'a' });
  return failed;
}
