// All journeys against the real local server: the phone app and the website in a real browser.
// Needs: pnpm db:start, Playwright with Chromium.   Run: pnpm e2e [times]
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const times = Number(process.argv[2]) || 1;
const started = [];
const up = (url) => fetch(url).then((r) => r.ok, () => false);

async function server(url, args, cwd, env) {
  if (await up(url)) return;
  const child = spawn('pnpm', args, { cwd: root + cwd, env: { ...process.env, ...env }, stdio: 'ignore', detached: true });
  started.push(child);
  for (let i = 0; i < 180; i++) {
    if (await up(url)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${url} did not start`);
}
const run = (args, env = {}) => new Promise((ok) => {
  spawn('node', args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } }).on('exit', (code) => ok(code === 0));
});

let failed = 0;
try {
  await server('http://localhost:8090', ['exec', 'expo', 'start', '--web', '--port', '8090'], 'apps/mobile', { EXPO_OFFLINE: '1', BROWSER: 'none', DO_NOT_TRACK: '1', EXPO_PUBLIC_DEMO_MODE: '' });
  await fetch('http://localhost:8090/node_modules/expo-router/entry.bundle?platform=web&dev=true').catch(() => undefined); // built once before the clock runs
  await server('http://localhost:3000', ['exec', 'next', 'dev', '--port', '3000'], 'apps/web', { NEXT_TELEMETRY_DISABLED: '1' });
  const dir = 'apps/mobile/e2e/journeys/';
  const files = readdirSync(root + dir).filter((f) => f.endsWith('.test.mjs')).map((f) => dir + f);
  for (let i = 1; i <= times; i++) {
    console.log(`\n--- run ${i} of ${times} ---`);
    if (!(await run(['--test', '--test-force-exit', '--test-concurrency=3', '--test-reporter=spec', ...files]))) failed++;
    if (!(await run(['apps/web/e2e/web-admin.mjs', 'apps/web/test-results/admin']))) failed++;
  }
} finally {
  for (const c of started) try { process.kill(-c.pid); } catch { /* already gone */ }
}
console.log(failed ? `${failed} failed` : `everything passed, ${times} ${times === 1 ? 'time' : 'times'}`);
process.exit(failed ? 1 : 0);
