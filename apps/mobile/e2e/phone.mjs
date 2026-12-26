// The phone tools shared by android.mjs (the app with a server) and android-demo.mjs (the demo app as people download it).
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const app = fileURLToPath(new URL('..', import.meta.url));
export const OUT = `${app}test-results/${process.env.RESULTS ?? 'android'}`;
mkdirSync(OUT, { recursive: true });
export const APP_ID = process.env.APP_ID ?? 'com.example.aura';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const PHONE_LOG = `${OUT}/phone.log`;
const log = [];
let failed = 0;
export const say = (text) => { console.log(text); log.push(text); };
export function result(ok, what) {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) failed++;
  return ok;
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

function nodes() {
  adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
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
/** A screen that asks for something is ready to be typed in: the cursor is there and the keyboard is open. */
export async function expectCursor(name) {
  await sleep(2000);
  const field = sayScreen();
  result(field === name, `the cursor is in ${name}`);
  result(/mInputShown=true/.test(adb('shell', 'dumpsys', 'input_method')), `the keyboard is open for ${name}`);
}
/** Nothing with words may be under the status bar at the top or the phone's own bar at the bottom. */
export function expectInside(screen) {
  const frames = adb('shell', 'dumpsys', 'window');
  const bar = (type) => new RegExp(`type=${type}[^\\n]*?frame=\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]`).exec(frames)?.slice(1).map(Number);
  const [top, bottom] = [bar('statusBars'), bar('navigationBars')];
  if (!top || !bottom) return result(false, `safe areas on ${screen}: the phone did not say where its bars are`);
  const under = nodes().filter((n) => n.app === APP_ID && n.box && (n.text || n.label) && n.box[3] > n.box[1] && (n.box[1] < top[3] || n.box[3] > bottom[1]));
  return result(!under.length, `safe areas on ${screen}: ${under.length ? under.slice(0, 5).map((n) => `${n.label || n.text} ${n.box}`).join('; ') : `everything is between ${top[3]} and ${bottom[1]}`}`);
}
/** Android refuses a picture of a protected screen, or makes it black. Our darkest colour is not black, so neither can be mixed up. */
export function expectScreenshots(allowed, screen) {
  let raw = Buffer.alloc(0);
  try { raw = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* refused */ }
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
  const found = nodes().find((n) => n.box && pattern.test(`${n.text}|${n.label}`));
  if (!found) return false;
  const [x1, y1, x2, y2] = found.box;
  adb('shell', 'input', 'tap', String((x1 + x2) / 2), String((y1 + y2) / 2));
  return true;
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
  if (nodes().some((n) => /(System UI|Process system|Pixel Launcher) isn/.test(n.text))) say(`the system was slow to start; its dialog was closed: ${tapText(/^(Wait|Close app)\|/)}`);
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
  logcat?.kill();
  await sleep(300);
  const lines = readFileSync(PHONE_LOG, 'utf8').split('\n');
  const bad = lines.filter((l) => BAD.some((b) => b.test(l)));
  result(lines.length > 500 && !bad.length, `the phone's log, ${lines.length} lines from the installation on: ${bad.length ? `\n${[...new Set(bad.map((l) => l.slice(0, 240)))].slice(0, 15).join('\n')}` : 'no crash and no error of the app'}`);
  const reasons = crashReasons(lines);
  if (reasons.length) say(`why it crashed:\n${reasons.join('\n')}`);
  for (const f of adb('shell', 'ls /sdcard/run-*.mp4 2>/dev/null || true').split('\n').filter(Boolean)) {
    try { adb('pull', f.trim(), OUT); } catch { /* cut short */ }
  }
  for (const f of readdirSync(OUT)) if (/^(\d\d|demo)-.*\.png$/.test(f)) { mkdirSync(`${OUT}/screens`, { recursive: true }); renameSync(`${OUT}/${f}`, `${OUT}/screens/${f}`); }
  say(failed ? `${failed} failed` : 'all flows passed');
  writeFileSync(`${OUT}/summary.txt`, `${log.join('\n')}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`, { flag: 'a' });
  return failed;
}
