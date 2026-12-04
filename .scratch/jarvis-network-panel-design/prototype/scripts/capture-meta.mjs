/**
 * Screenshots of the meta prototype for human judging (never for assertions), into captures/meta/:
 * both themes at rest, with a focus and the legend open, without stand-in tags, and the test-only
 * build where the void backdrop is treated as approved.
 *
 * Usage, from the prototype folder, after npm run build:meta (and, for the last shot,
 * node scripts/build-meta.mjs --approve l0-void-backdrop): node scripts/capture-meta.mjs
 */
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { builtPathOf, launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const out = path.join(prototypeDir, 'captures', 'meta');
mkdirSync(out, { recursive: true });
const SHOTS = [
  ['dark--rest', 'meta', ''],
  ['light--rest', 'meta', 'theme=light'],
  ['dark--focus-legend', 'meta', 'focus=tool:autoresearch&legend=on'],
  ['light--focus-tier', 'meta', 'theme=light&focus=T3'],
  ['dark--hide-no-tags', 'meta', 'cat=hide&tags=off'],
  ['dark--void-approved-test', 'meta.approve-test', ''],
];

const browser = await launchBrowser();
try {
  for (const [name, id, fragment] of SHOTS) {
    if (!existsSync(builtPathOf(id))) { console.log(`skip ${name}: dist/${id}.html is not built`); continue; }
    const { page, context } = await openAsset(browser, id, { fragment, width: 1440, height: 900, reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 15_000 });
    await settle(page);
    await page.locator('.region').screenshot({ path: path.join(out, `${name}.png`) });
    await context.close();
    console.log(`captures/meta/${name}.png`);
  }
} finally {
  await browser.close();
}
