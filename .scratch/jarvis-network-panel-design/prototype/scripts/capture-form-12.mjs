/**
 * Ticket 12's "form alone" captures: the need glyph and the free note with their colour removed (a
 * greyscale CSS filter on the canvas), so a reader judges whether needs, notes and tool stars differ
 * by silhouette alone. For human judging only; the measured silhouette check is the Node test
 * src/assets/l5-need-glyph/silhouette.test.ts, and the meta check is scripts/check-meta-12.mjs.
 *
 * Writes into captures/form-alone-12/:
 *   need--<state>--<view>.png   the L5.2 page: served, hollow, filled; close and level
 *   note--<state>--<view>.png   the L5.5 page: idle; close and level
 *   meta--<name>.png            the test-only meta build (stars, needs and demo notes all real):
 *                               the panel, then focused on a served need and on a note (the flight
 *                               brings stars, needs and notes close)
 *
 * Usage, from the prototype folder, after `npm run build:asset l5-need-glyph`, `npm run build:asset
 * l5-free-note` and `node scripts/check-meta-12.mjs` (which builds dist/meta.approve-test.html):
 *   node scripts/capture-form-12.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser, openAsset, prototypeDir, settle } from './page.mjs';

const GREY = 'canvas { filter: grayscale(1) !important; }';
const outDir = path.join(prototypeDir, 'captures', 'form-alone-12');
mkdirSync(outDir, { recursive: true });
const mock = JSON.parse(readFileSync(path.join(prototypeDir, 'src', 'data', 'mock.json'), 'utf8'));
const served = mock.edges.find((e) => e.k === 'serves' && mock.mock.status[e.s] === 'implemented').t;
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
    console.log(`captures/form-alone-12/${name}`);
  } catch (error) {
    failed += 1;
    console.log(`${name}: FAILED ${String(error).split('\n')[0]}`);
  } finally {
    await opened.context.close();
  }
}
try {
  for (const state of ['served', 'hollow', 'filled']) for (const view of ['close', 'level']) await shoot('l5-need-glyph', `state=${state}&view=${view}`, `need--${state}--${view}.png`);
  for (const view of ['close', 'level']) await shoot('l5-free-note', `state=idle&view=${view}`, `note--idle--${view}.png`);
  const meta = { width: 808, height: 640 };
  await shoot('meta.approve-test', 'notes=demo', 'meta--panel.png', meta);
  await shoot('meta.approve-test', `notes=demo&focus=${encodeURIComponent(served)}`, 'meta--focus-need.png', meta);
  await shoot('meta.approve-test', 'notes=demo&focus=note%3Aweekly-review', 'meta--focus-note.png', meta);
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
