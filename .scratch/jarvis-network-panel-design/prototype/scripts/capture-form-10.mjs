/**
 * Ticket 10's "form alone" captures: every standing status of the tool star with its colour removed
 * (a greyscale CSS filter on the canvas), so a reader judges whether the statuses differ by form.
 * For human judging only; the measured form check is scripts/check-meta-10.mjs and the Node tests.
 *
 * Writes captures/form-alone/<state>--<view>.png from the L6.1 page (which steps through every
 * status), and captures/form-alone/meta--panel.png from the test-only meta build.
 *
 * Usage, from the prototype folder, after `npm run build:asset l6-implemented` and
 * `node scripts/check-meta-10.mjs` (which builds dist/meta.approve-test.html):
 *   node scripts/capture-form-10.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { resolveAsset } from '../src/registry.ts';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const GREY = 'canvas { filter: grayscale(1) !important; }';
const outDir = path.join(prototypeDir, 'captures', 'form-alone');
mkdirSync(outDir, { recursive: true });
const record = resolveAsset('l6-implemented');
let failed = 0;
const browser = await launchBrowser();
async function shoot(id, fragment, name, options = {}) {
  const opened = await openAsset(browser, id, { fragment, width: 1440, height: 900, reducedMotion: 'reduce', ...options });
  try {
    await opened.page.addStyleTag({ content: GREY });
    if (id.startsWith('meta')) await opened.page.waitForFunction(() => window.metaPanel?.atRest(), null, { timeout: 15_000 });
    await settle(opened.page);
    const filter = await opened.page.evaluate(() => getComputedStyle(document.querySelector('canvas')).filter);
    if (!filter.includes('grayscale') || opened.errors.length) throw new Error(`filter ${filter}; ${opened.errors.join(' | ')}`);
    writeFileSync(path.join(outDir, name), await opened.page.screenshot());
    console.log(`captures/form-alone/${name}`);
  } catch (error) {
    failed += 1;
    console.log(`${name}: FAILED ${String(error).split('\n')[0]}`);
  } finally {
    await opened.context.close();
  }
}
try {
  for (const state of record.states) for (const view of record.views) await shoot(record.id, `state=${state.name}&view=${view.name}`, `${state.name}--${view.name}.png`);
  await shoot('meta.approve-test', '', 'meta--panel.png', { width: 808, height: 640 });
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
