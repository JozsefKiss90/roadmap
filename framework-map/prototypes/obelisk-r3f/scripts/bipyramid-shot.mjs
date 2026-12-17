/**
 * Photographs the built close-up asset (dist/bipyramid-asset.html).
 *
 * Usage, from this folder: node scripts/bipyramid-shot.mjs [out.png] [fragment] [WxH] [scale]
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from './page.mjs';

const [out = 'captures/bipyramid-asset-1600x1000.png', fragment = '', size = '1600x1000', scale = '2'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const url = new URL(pathToFileURL(path.join(prototypeDir, 'dist', 'bipyramid-asset.html')).href);
url.hash = fragment;

const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(scale) });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && console.error(`console error: ${message.text()}`));
  page.on('pageerror', (error) => console.error(`uncaught error: ${error.message}`));
  await page.goto(url.href, { timeout: 60_000 });
  await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 60_000 });
  await page.screenshot({ path: path.resolve(prototypeDir, out), timeout: 60_000 });
  console.log(`saved ${out}`);
} finally {
  await browser.close();
}
