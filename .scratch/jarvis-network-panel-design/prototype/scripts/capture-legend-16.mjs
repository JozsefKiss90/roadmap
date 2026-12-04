/**
 * Ticket 16's captures, for human judging (never asserted): the live legend in the meta prototype,
 * open, with an entry hovered and with an entry isolated, in the shipped build (grey stand-in icons)
 * and in the test-only build that treats the network assets as approved (real icons). Reduced motion,
 * so each shot is at rest. Writes captures/legend/<build>--<shot>.png.
 *
 * Usage, from the prototype folder: node scripts/capture-legend-16.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';

const IDS = ['l2-tier-plate', 'l2-meander-border', 'l2-sigil-ring', 'l4-cluster-cartouche', 'l5-tool-star', 'l5-need-glyph', 'l5-cluster-icon', 'l5-tier-icon', 'l5-free-note',
  'l6-implemented', 'l6-raised', 'l6-catalogued', 'l6-faint', 'l6-retired', 'l6-in-attention', 'l6-active', 'l6-idle'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs'], { cwd: prototypeDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const out = path.join(prototypeDir, 'captures', 'legend');
mkdirSync(out, { recursive: true });
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const browser = await launchBrowser();
try {
  for (const [id, name] of [['meta', 'shipped'], ['meta.approve-test', 'approved-test']]) {
    for (const theme of ['dark', 'light']) {
      const o = await openAsset(browser, id, { fragment: `legend=on&tags=off${theme === 'light' ? '&theme=light' : ''}`, width: 1000, height: 820, scale: 2, reducedMotion: 'reduce' });
      const page = o.page;
      await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
      const region = page.locator('.region');
      const shot = async (what) => { await frame(page); await region.screenshot({ path: path.join(out, `${name}--${theme}--${what}.png`) }); console.log(`captures/legend/${name}--${theme}--${what}.png`); };
      await page.mouse.move(990, 810);
      await shot('open');
      await page.locator('.g-legend .li[data-legend="retired"]').hover();
      await shot('hover-retired');
      await page.locator('.g-legend .li[data-legend="tier"]').hover();
      await shot('hover-tier');
      await page.locator('.g-legend .li[data-legend="implemented"]').click();
      await page.mouse.move(990, 810);
      await shot('isolate-implemented');
      await o.context.close();
    }
  }
} finally {
  await browser.close();
}
