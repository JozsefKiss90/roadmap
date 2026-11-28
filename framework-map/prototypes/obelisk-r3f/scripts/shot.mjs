/**
 * One screenshot of the built prototype, for looking at a state while working on it.
 * Usage: node scripts/shot.mjs <out.png> [fragment] [WIDTHxHEIGHT] [scale] [clip: x,y,w,h]
 */
import { writeFileSync } from 'node:fs';
import { capture, launchBrowser } from './page.mjs';

const [out, fragment = '', size = '1920x1080', scale = '1', clip] = process.argv.slice(2);
if (!out) throw new Error('Name the PNG to write.');
const [width, height] = size.split('x').map(Number);
const [x, y, w, h] = (clip ?? '').split(',').map(Number);
const browser = await launchBrowser();
try {
  const taken = await capture(browser, { fragment, width, height, scale: Number(scale), touch: width < 480, ...(clip ? { clip: { x, y, width: w, height: h } } : {}) });
  writeFileSync(out, taken.png);
  console.log(JSON.stringify({ out, errors: taken.errors, requests: taken.requests }));
} finally {
  await browser.close();
}
