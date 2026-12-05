/**
 * Captures a Jarvis layout version for human judging (ticket 20), never for assertions: the whole page
 * and the centre region alone, at 1440 and 1024 px, in the dark and the light theme, into
 * captures/layout-v<N>/<theme>--<width>.png and <theme>--<width>--centre.png.
 *
 * Usage, from the prototype folder: node layout/capture-layout.mjs [--version vN | --candidate]
 * Without --version it captures the newest file in layout/versions/. With --candidate it captures the
 * review candidate (layout/build.mjs --candidate, ticket 21) into captures/layout-v<N>-candidate/.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, prototypeDir } from '../scripts/page.mjs';
import { existsSync } from 'node:fs';
import { candidatesDir, versions } from './build.mjs';

const at = process.argv.indexOf('--version');
const candidate = process.argv.includes('--candidate');
const next = (versions().at(-1)?.n ?? 0) + 1;
const version = candidate ? { n: `${next}-candidate`, file: path.join(candidatesDir, `jarvis-layout.v${next}-candidate.html`) }
  : at >= 0 ? versions().find((v) => `v${v.n}` === process.argv[at + 1]) : versions().at(-1);
if (!version) throw new Error('no such version in layout/versions/');
if (!existsSync(version.file)) throw new Error(`${path.relative(prototypeDir, version.file)} is not built; run node layout/build.mjs --candidate`);
const out = path.join(prototypeDir, 'captures', `layout-v${version.n}`);
mkdirSync(out, { recursive: true });

const browser = await launchBrowser();
try {
  for (const width of [1440, 1024]) for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', offline: true });
    const page = await context.newPage();
    const url = new URL(pathToFileURL(version.file).href);
    url.hash = theme === 'dark' ? 'theme=dark' : '';
    await page.goto(url.href);
    await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
    await page.screenshot({ path: path.join(out, `${theme}--${width}.png`), fullPage: true });
    await page.locator('[data-region=centre]').screenshot({ path: path.join(out, `${theme}--${width}--centre.png`) });
    console.log(`captured ${path.relative(prototypeDir, out)}/${theme}--${width}.png and --centre.png`);
    await context.close();
  }
} finally {
  await browser.close();
}
