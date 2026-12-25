// `node tools/scripts/icons.mjs`: the PNG icons of the web app from its one SVG (apps/client/public/icons/icon.svg),
// drawn by the e2e package's Chrome: the plain icon in 32, 192 and 512; the maskable ones and Apple's on a
// full square of the icon's own colour, the drawing inside the safe circle. Run it again when the SVG changes.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../apps/client/public/icons/', import.meta.url));
const { chromium } = createRequire(new URL('../../e2e/package.json', import.meta.url))('@playwright/test');
const svg = readFileSync(`${dir}icon.svg`, 'utf8');
const BACK = '#0a1822';

/** name, size, the drawing's share of the square, whether the square is filled. */
const ICONS = [
  ['icon-32.png', 32, 1, false],
  ['icon-192.png', 192, 1, false],
  ['icon-512.png', 512, 1, false],
  ['maskable-192.png', 192, 0.78, true],
  ['maskable-512.png', 512, 0.78, true],
  ['apple-touch-icon.png', 180, 0.9, true],
];

const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
const page = await browser.newPage();
for (const [name, size, share, filled] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * share);
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:${filled ? BACK : 'transparent'}">` +
      `<img style="width:${inner}px;height:${inner}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`,
  );
  await page.locator('img').evaluate((img) => img.decode());
  await page.screenshot({ path: `${dir}${name}`, omitBackground: !filled });
  console.log(`icons: ${name}`);
}
await browser.close();
