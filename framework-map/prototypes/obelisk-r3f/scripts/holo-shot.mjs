/**
 * Photographs the built page with the obelisk (dist/obelisk-hologram.html) once, in a window of any size.
 *
 * Usage, from this folder: node scripts/holo-shot.mjs [out.png] [fragment] [WxH]
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from './page.mjs';

const [out = 'captures/hologram-shot.png', fragment = '', size = '1536x730'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const url = new URL(pathToFileURL(path.join(prototypeDir, 'dist', 'obelisk-hologram.html')).href);
url.hash = fragment;

const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && console.error(`console error: ${message.text()}`));
  page.on('pageerror', (error) => console.error(`uncaught error: ${error.message}`));
  await page.goto(url.href, { timeout: 60_000 });
  await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 60_000 });
  await page.waitForFunction(() => window.obelisk?.isMoving() === false, null, { timeout: 30_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.resolve(out), timeout: 60_000 });
  console.log(`saved ${out}`);
} finally {
  await browser.close();
}
