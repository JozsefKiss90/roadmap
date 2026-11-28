/**
 * Checks the page with the obelisk in an upright phone window, where it lies on its side: a click on
 * a plate of the stack opens its tier, and a click on a tier's mark on the stone opens that tier.
 *
 * Usage, from this folder: node scripts/turned-check.mjs
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from './page.mjs';

const url = new URL(pathToFileURL(path.join(prototypeDir, 'dist', 'obelisk-hologram.html')).href);
url.hash = 'stack=on';
const browser = await launchBrowser();
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url.href, { timeout: 60_000 });
  await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 60_000 });
  const rest = async () => {
    await page.waitForFunction(() => window.obelisk?.isMoving() === false && document.documentElement.dataset.stone !== 'moving', null, { timeout: 30_000 });
    await page.waitForTimeout(900);
  };
  await rest();
  if (!(await page.evaluate(() => document.documentElement.hasAttribute('data-turned')))) errors.push('the page is not turned');

  // The stage's canvas, as the page lays it out; a place on it is turned into the real window to click there.
  const plate = await page.evaluate(() => {
    const canvas = document.querySelector('.stage canvas');
    return { width: canvas.offsetWidth, height: canvas.offsetHeight };
  });
  const tries = [];
  for (let down = 40; down < plate.height - 20 && !(await page.evaluate(() => location.hash)).includes('tier='); down += 12) {
    const across = plate.width * 0.3;
    await page.mouse.click(390 - down, across);
    tries.push(down);
    await page.waitForTimeout(150);
  }
  await rest();
  const afterPlate = await page.evaluate(() => location.hash);
  if (!afterPlate.includes('tier=')) errors.push(`no click on the stack opened a tier (${tries.length} tried)`);
  await page.screenshot({ path: path.join(prototypeDir, 'captures', 'hologram-turned-tier-390x844.png') });

  await page.getByRole('button', { name: /^Tier II ·/ }).click();
  await rest();
  const afterMark = await page.evaluate(() => location.hash);
  if (!afterMark.includes('tier=T2')) errors.push(`the mark of tier II left the page at ${afterMark}`);
  console.log(`plate click: ${afterPlate}; mark click: ${afterMark}`);
} finally {
  await browser.close();
}
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('turned page: checked');
