// Every app icon size from one drawing. Run: node scripts/make-app-icons.mjs  (needs Playwright with Chromium)
// The mark: three vibes melting into one aura.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname;

const INK = '#14110F';
const VIBES = ['#FFB22E', '#FF5A36', '#6FD6C0'];
const TILT = -18;
const REACH = 0.3; // how far each vibe sits from the middle
const RADIUS = 0.42;
const HOLE = 0.17;

/** `size` is the drawing's width as a part of the canvas. */
function mark({ canvas, size, single }) {
  const s = (canvas * size) / (2 * (REACH * Math.cos(Math.PI / 6) + RADIUS));
  const at = VIBES.map((_, i) => {
    const angle = ((TILT - 90 + i * 120) * Math.PI) / 180;
    return [canvas / 2 + Math.cos(angle) * REACH * s, canvas / 2 + Math.sin(angle) * REACH * s];
  });
  const r = RADIUS * s;
  if (single) {
    // One colour cannot blend, so the shared middle is left open instead.
    return `<mask id="m"><rect width="100%" height="100%" fill="#fff"/><circle cx="${canvas / 2}" cy="${canvas / 2}" r="${HOLE * s}" fill="#000"/></mask><g mask="url(#m)">${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${single}"/>`).join('')}</g>`;
  }
  const defs = VIBES.map((c, i) => `<radialGradient id="v${i}"><stop offset="0" stop-color="${c}"/><stop offset="0.62" stop-color="${c}" stop-opacity="0.9"/><stop offset="1" stop-color="${c}" stop-opacity="0.62"/></radialGradient>`).join('');
  return `<defs>${defs}<radialGradient id="glow"><stop offset="0" stop-color="#F4EDE4"/><stop offset="0.5" stop-color="#F4EDE4" stop-opacity="0.55"/><stop offset="1" stop-color="#F4EDE4" stop-opacity="0"/></radialGradient></defs><g style="isolation:isolate">${at
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#v${i})" style="mix-blend-mode:screen"/>`)
    .join('')}<circle cx="${canvas / 2}" cy="${canvas / 2}" r="${0.3 * s}" fill="url(#glow)"/></g>`;
}

function svg({ canvas, size, background, single, label }) {
  const band = label
    ? `<rect y="${canvas * 0.76}" width="${canvas}" height="${canvas * 0.24}" fill="#F4EDE4"/><text x="50%" y="${canvas * 0.885}" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" letter-spacing="${canvas * 0.02}" font-size="${canvas * 0.13}" fill="${INK}">${label}</text>`
    : '';
  const art = label ? `<g transform="translate(0 ${-canvas * 0.1})">${mark({ canvas, size: size * 0.82, single })}</g>` : mark({ canvas, size, single });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">${background ? `<rect width="100%" height="100%" fill="${background}"/>` : ''}${art}${band}</svg>`;
}

// Android cuts adaptive icons to the middle two thirds, so the mark stays well inside that.
const FILES = {
  'apps/mobile/assets/icon.png': { canvas: 1024, size: 0.66, background: INK },
  'apps/mobile/assets/adaptive-foreground.png': { canvas: 1024, size: 0.46 },
  'apps/mobile/assets/adaptive-single-colour.png': { canvas: 1024, size: 0.46, single: '#FFFFFF' },
  'apps/mobile/assets/splash.png': { canvas: 512, size: 0.9 },
  'apps/mobile/assets/notification.png': { canvas: 96, size: 0.86, single: '#FFFFFF' },
  'apps/mobile/assets/favicon.png': { canvas: 64, size: 0.86 },
  'apps/mobile/assets/demo-icon.png': { canvas: 1024, size: 0.66, background: INK, label: 'DEMO' },
  'apps/web/app/icon.png': { canvas: 64, size: 0.86 },
  'apps/web/app/apple-icon.png': { canvas: 180, size: 0.66, background: INK },
};

const browser = await chromium.launch();
await Promise.all(
  Object.entries(FILES).map(async ([file, options]) => {
    const page = await browser.newPage({ viewport: { width: options.canvas, height: options.canvas } });
    await page.setContent(`<body style="margin:0">${svg(options)}</body>`);
    mkdirSync(root + file.slice(0, file.lastIndexOf('/')), { recursive: true });
    await page.screenshot({ path: root + file, omitBackground: true });
  }),
);
writeFileSync(`${root}apps/mobile/assets/mark.svg`, svg({ canvas: 512, size: 0.9 }));
await browser.close();
console.log(`${Object.keys(FILES).length} images written`);
