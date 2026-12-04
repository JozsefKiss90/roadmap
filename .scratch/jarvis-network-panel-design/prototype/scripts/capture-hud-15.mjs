/**
 * Screenshots of the HUD overlays (ticket 15) for human judging, never for assertions, into
 * captures/hud/: both themes at rest (hint showing), with a star hovered (hover card), with a tier
 * label hovered (the chip lifted), focused with the legend open, and after the first interaction
 * (hint gone).
 *
 * Usage, from the prototype folder, after npm run build:meta: node scripts/capture-hud-15.mjs [--out <dir>]
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const at = process.argv.indexOf('--out');
const out = at > 0 ? path.resolve(process.argv[at + 1]) : path.join(prototypeDir, 'captures', 'hud');
mkdirSync(out, { recursive: true });

/** Moves the pointer onto a star that picks as itself, so the hover card shows. */
async function hoverStar(page) {
  const star = await page.evaluate(() => {
    const h = window.metaPanel;
    return h.free().elements.filter((e) => e.kind === 'tool' && e.base > 0.1)
      .map((e) => ({ id: e.id, at: h.screenOf(e.id) }))
      .find((e) => e.at.canvasX > 420 && h.pickAt(e.at.canvasX, e.at.canvasY) === e.id);
  });
  await page.mouse.move(star.at.x, star.at.y);
  await page.waitForSelector('.g-hover.show');
}

const SHOTS = [
  ['rest', '', null],
  ['hover-card', '', hoverStar],
  ['tier-hover', '', async (page) => { await page.locator('.g-label[data-focus="T3"]').hover(); }],
  ['focus-legend', 'focus=tool:autoresearch&legend=on', null],
  ['focus-tier-hint-gone', 'focus=T5', async (page) => { await page.locator('.galaxy canvas').click({ position: { x: 40, y: 600 } }); await page.locator('.g-label[data-focus="T5"]').click(); }],
];

const browser = await launchBrowser();
try {
  for (const theme of ['dark', 'light']) {
    for (const [name, fragment, act] of SHOTS) {
      const frag = [theme === 'light' ? 'theme=light' : '', fragment].filter(Boolean).join('&');
      const { page, context } = await openAsset(browser, 'meta', { fragment: frag, width: 1440, height: 900, reducedMotion: 'reduce' });
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 15_000 });
      if (act) await act(page);
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 15_000 });
      await settle(page);
      const file = path.join(out, `${theme}--${name}.png`);
      await page.locator('.region').screenshot({ path: file });
      await context.close();
      console.log(path.relative(prototypeDir, file));
    }
  }
} finally {
  await browser.close();
}
