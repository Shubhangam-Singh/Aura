// A room of 300 people on a slow processor: frames while scrolling, memory before and after, and what runs off screen.
// Builds the demo as a release first, because a development build is several times slower.
// Run: node apps/mobile/e2e/perf.mjs [slowdown, default 4] [--keep, to reuse the last build]
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('..', import.meta.url));
const out = join(app, 'test-results/demo-release');
if (!process.argv.includes('--keep')) {
  execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out], {
    cwd: app, stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, APP_VARIANT: 'demo', EXPO_OFFLINE: '1', DO_NOT_TRACK: '1', EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' },
  });
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = createServer((req, res) => {
  const file = join(out, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const real = existsSync(file) && statSync(file).isFile() ? file : join(out, 'index.html');
  res.setHeader('content-type', TYPES[extname(real)] ?? 'application/octet-stream');
  createReadStream(real).pipe(res);
});
await new Promise((ok) => server.listen(8095, ok));

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = 'http://localhost:8095';
const slow = Number(process.argv[2]) || 4;
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
const memory = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const get = (name) => metrics.find((m) => m.name === name).value;
  return { mb: +(get('JSHeapUsedSize') / 1e6).toFixed(1), nodes: get('Nodes') };
};
const frames = (ms) => page.evaluate((time) => new Promise((done) => {
  const gaps = [];
  let last = performance.now();
  const end = last + time;
  const tick = (now) => {
    gaps.push(now - last);
    last = now;
    if (now < end) requestAnimationFrame(tick);
    else done(gaps.slice(1));
  };
  requestAnimationFrame(tick);
}), ms);
const sum = (gaps) => {
  const sorted = [...gaps].sort((a, b) => a - b);
  return { fps: +(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(1), worst5percent: `${sorted[Math.floor(sorted.length * 0.95)].toFixed(0)} ms`, longest: `${sorted.at(-1).toFixed(0)} ms` };
};

await page.goto(`${APP}/home?demo=many`, { timeout: 90_000 });
await page.getByRole('button', { name: /^Riya, / }).first().waitFor();
await page.waitForTimeout(1500);
const before = await memory();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
await page.mouse.move(195, 500);
const measured = frames(6000);
// About 3000 px a second, a hard fling, down and back up.
for (let i = 0; i < 110; i++) {
  await page.mouse.wheel(0, i < 80 ? 150 : -150);
  await page.waitForTimeout(50);
}
const scroll = sum(await measured);
const during = await memory();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
await page.waitForTimeout(3000);
const after = await memory();
const cards = await page.evaluate(() => [...document.querySelectorAll('[role=button]')].filter((e) => /, \d\d\. /.test(e.getAttribute('aria-label') ?? '')).length);
console.log(`300 people, processor ${slow}x slower`);
console.log('scrolling', scroll);
console.log('memory', { before, during, after }, `${cards} of 300 cards exist at once`);

// Off screen: open a profile with its turning aura, then another tab. Nothing may keep drawing or asking.
const quiet = async (what) => {
  const { styles, asked } = await page.evaluate(() => new Promise((done) => {
    let changes = 0;
    const seen = new MutationObserver((list) => { changes += list.length; });
    seen.observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true });
    setTimeout(() => { seen.disconnect(); done({ styles: changes, asked: document.getAnimations().filter((a) => a.playState === 'running').length }); }, 4000);
  }));
  console.log(`${what}: ${styles} changes to the page in 4 s, ${asked} running animations`);
};
await page.goto(`${APP}/home?demo=room`);
await page.getByRole('button', { name: /^Dev, / }).click();
await page.waitForTimeout(800);
await quiet('a profile on screen');
await page.goBack();
await page.getByRole('tab', { name: /^Me/ }).click();
await page.waitForTimeout(800);
await quiet('the Me tab, after a profile was open');
await browser.close();
server.close();
