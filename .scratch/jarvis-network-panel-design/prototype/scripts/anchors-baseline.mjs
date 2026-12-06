/**
 * Ticket 32 (spec revision 3, AC-1): writes the anchor baseline ONCE, captures/redesign-21/anchors.json,
 * which scripts/check-21/03-anchors.mjs compares the page's metaPanel.anchors() with.
 *
 * Where it comes from. The spec asks for the baseline "from layout v1". Layout v1
 * (layout/versions/jarvis-layout.v1.html, built from commit c795b26) predates the anchors() seam, so
 * its own hook cannot give it whole. So the baseline is read from today's test build
 * (dist/meta.approve-test.html, every asset real, no direction fragment), and tied to v1 two ways,
 * both recorded in the file's `meta` and both required before anything is written:
 *   1. the map's sources (src/layout/, src/data/, src/meta/context.ts, the band maths) have not
 *      changed since v1's commit (git diff, empty);
 *   2. what v1's own hook can give agrees with the baseline: every star, need and note position and
 *      y-spread (v1's free().elements) and every pick target's name and id count (v1's pickTargets()),
 *      read from the v1 file itself.
 *
 * It refuses to overwrite an existing baseline without --force.
 *
 * Usage, from the prototype folder: node scripts/anchors-baseline.mjs --date YYYY-MM-DD [--no-build] [--force]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { allIds } from './ids-21.mjs';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { anchorDiff } from '../src/meta/anchors.ts';

const OUT = path.join(prototypeDir, 'captures', 'redesign-21', 'anchors.json');
const V1_FILE = path.join(prototypeDir, 'layout', 'versions', 'jarvis-layout.v1.html');
const V1_COMMIT = 'c795b26';
const MAP_SOURCES = ['src/layout', 'src/data', 'src/meta/context.ts', 'src/assets/l4-constellation-arc/bands.ts'];
export const FRAGMENT = 'state=mock&theme=dark&tier=high';

const argv = process.argv.slice(2);
const date = argv.includes('--date') ? argv[argv.indexOf('--date') + 1] : '';
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) { console.error('anchors-baseline: give --date YYYY-MM-DD'); process.exit(1); }
if (existsSync(OUT) && !argv.includes('--force')) { console.error(`anchors-baseline: ${path.relative(prototypeDir, OUT)} exists; it is written once (--force to rewrite)`); process.exit(1); }

const changed = execFileSync('git', ['diff', '--name-only', V1_COMMIT, '--', ...MAP_SOURCES], { cwd: prototypeDir, encoding: 'utf8' }).split('\n').filter(Boolean);
if (changed.length) { console.error(`anchors-baseline: the map's sources changed since v1 (${V1_COMMIT}): ${changed.join(', ')}`); process.exit(1); }

if (!argv.includes('--no-build')) execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', allIds().join(',')], { cwd: prototypeDir, stdio: 'inherit' });

const round = (/** @type {number} */ x) => { const r = Math.round(x * 1e6) / 1e6; return Object.is(r, -0) ? 0 : r; };
/** v1's elements as anchors() writes them. */
const elementsOf = (/** @type {any[]} */ list) => list.map((e) => ({ id: e.id, kind: e.kind, a: round(e.a), r: round(e.r), spread: round(e.spread), world: e.world.map(round) }))
  .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));

const browser = await launchBrowser();
try {
  const read = async (/** @type {string} */ file, /** @type {(page: import('playwright').Page) => Promise<any>} */ inspect) => {
    const opened = await openAsset(browser, file, { fragment: FRAGMENT, width: 1440, height: 900, reducedMotion: 'reduce' });
    try {
      await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
      const out = await inspect(opened.page);
      if (opened.errors.length) throw new Error(`${file}: ${opened.errors.join(' | ').slice(0, 300)}`);
      return out;
    } finally { await opened.context.close(); }
  };
  const anchors = await read('meta.approve-test', (page) => page.evaluate(() => window.metaPanel.anchors()));

  // v1, from its own file
  const v1 = await (async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', offline: true });
    const page = await context.newPage();
    try {
      await page.goto(`file://${V1_FILE}#${FRAGMENT}`);
      await page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 30_000 });
      return await page.evaluate(() => ({ elements: window.metaPanel.free().elements, picks: window.metaPanel.pickTargets() }));
    } finally { await context.close(); }
  })();
  const elementsOff = anchorDiff(elementsOf(v1.elements), anchors.elements);
  const picksNow = anchors.picks.map((/** @type {any} */ p) => `${p.code} ${p.name} ${p.ids.length}`).sort();
  const picksV1 = v1.picks.map((/** @type {any} */ p) => `${p.code} ${p.name} ${p.ids}`).sort();
  const picksOff = anchorDiff(picksV1, picksNow);
  console.log(`v1 elements against the baseline: ${elementsOff.length ? elementsOff.join('; ') : 'equal'} (${v1.elements.length})`);
  console.log(`v1 pick targets (name, id count) against the baseline: ${picksOff.length ? picksOff.join('; ') : 'equal'} (${v1.picks.length})`);
  if (elementsOff.length || picksOff.length) throw new Error('the baseline does not agree with layout v1; nothing written');

  const file = {
    meta: {
      date, fragment: FRAGMENT, source: 'dist/meta.approve-test.html (every asset real, no direction fragment), metaPanel.anchors()',
      v1: { file: 'layout/versions/jarvis-layout.v1.html', commit: V1_COMMIT, mapSourcesChangedSince: changed, elements: 'equal', pickTargets: 'equal (name and id count)' },
      why: 'v1 predates the anchors() seam, so its hook cannot give the whole set; the map sources are unchanged since v1 and what v1 can give agrees.',
    },
    anchors,
  };
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(file, null, 1)}\n`);
  console.log(`wrote ${path.relative(prototypeDir, OUT)}`);
} finally {
  await browser.close();
}
