/**
 * Ticket 09's checks in the meta prototype: L4.1 cluster-cartouche and L4.2 constellation-arc drawn
 * for real (test-only approval), against the built page, offline, in Playwright. Measured facts only,
 * read through window.metaPanel, never pixels.
 *
 *   - every cartouche sits at y = 0 and is evenly spaced inside its tier wedge, equal margins at both ends;
 *     its crystal (v4, ticket 35) stands on the plane and rises no higher than a lit crystal's top;
 *   - a cartouche is lit exactly when its cluster has an implemented tool (mock data), and none is in day1;
 *   - hovering a cartouche shows the hover card for that cluster; clicking it focuses the cluster;
 *   - L4.1's pick target is one instanced proxy naming all 57 clusters (`npm run check` measures its draw calls);
 *   - L4.2 is flat on y = 0 and nothing of either asset is inside the reserved centre.
 *
 * Usage, from the prototype folder: node scripts/check-meta-09.mjs [--no-build]
 * It builds the test-only dist/meta.approve-test.html first, unless --no-build.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { clusterCartouches, galaxyLayout } from '../src/layout/index.ts';
import { GEM_TOP } from '../src/assets/l4-cluster-cartouche/crystal.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';

const IDS = ['l4-cluster-cartouche', 'l4-constellation-arc'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}

const data = JSON.parse(readFileSync(path.join(prototypeDir, 'src/data/mock.json'), 'utf8'));
const layout = galaxyLayout(data);
const expectedTiles = clusterCartouches(data, layout);
const implemented = new Set(data.tools.filter((t) => data.mock.status[t.id] === 'implemented').map((t) => t.cluster));
const expectedLit = data.clusters.filter((c) => implemented.has(c.id)).map((c) => c.id).sort();

let failed = 0;
/** @param {boolean} ok @param {string} what */
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
const W = 1440, H = 900;
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);

const browser = await launchBrowser();
async function visit(fragment, inspect) {
  const opened = await openAsset(browser, 'meta.approve-test', { fragment, width: W, height: H, reducedMotion: 'reduce' });
  try {
    await opened.page.waitForFunction(() => window.metaPanel?.ready && window.metaPanel.atRest(), null, { timeout: 15_000 });
    await inspect(opened.page);
    return opened;
  } finally {
    await opened.context.close();
  }
}

try {
  console.log('L4.1 and L4.2 drawn for real (test-only approval)');
  let m = {};
  const first = await visit('', async (page) => {
    m = await page.evaluate(() => {
      const h = window.metaPanel;
      const assets = h.assets().filter((a) => a.code === 'L4.1' || a.code === 'L4.2');
      return {
        assets, tiles: h.elements('L4.1'), lit: h.lit('L4.1'), cartoucheHeights: h.heights('L4.1'), arcHeights: h.heights('L4.2'),
        picks: h.pickTargets().filter((p) => p.code === 'L4.1'), centre: h.centreViolations().filter((v) => v.code.startsWith('L4.')),
      };
    });
  });
  verdict(clean(first), `the test build reaches ready offline with no console error and no request${clean(first) ? '' : `: ${dirt(first)}`}`);
  verdict(m.assets.length === 2 && m.assets.every((a) => a.mode === 'real' && a.present && a.tag === null),
    `L4.1 and L4.2 draw their real factories (${m.assets.map((a) => `${a.code} ${a.mode} "${a.group}"`).join(', ')})`);

  // Placement: y = 0, evenly spaced inside each wedge, equal margins.
  verdict(m.tiles.length === expectedTiles.length && m.tiles.every((t) => Math.abs(t.at[1]) < 1e-6),
    `all ${m.tiles.length} cartouches sit at y = 0 (largest |y| ${Math.max(...m.tiles.map((t) => Math.abs(t.at[1]))).toExponential(1)})`);
  // v4 (ticket 35, spec revision 3 D7): each cluster is a vertical crystal on its slot, its pick
  // prism from y = 0; nothing goes below the plane, and the top is a lit crystal's (base + lit height).
  verdict(Math.abs(m.cartoucheHeights.min) <= 1e-6 && Math.abs(m.cartoucheHeights.max - GEM_TOP) <= 1e-4,
    `every L4.1 crystal stands on y = 0 and rises to a lit crystal's top, nothing below the plane (${m.cartoucheHeights.min.toFixed(6)} .. ${m.cartoucheHeights.max.toFixed(4)}, expected top ${GEM_TOP.toFixed(4)})`);
  const angleOf = (at) => Math.atan2(at[0], -at[2]);
  const unwrap = (a, near) => a + 2 * Math.PI * Math.round((near - a) / (2 * Math.PI));
  let worst = 0, wedges = 0;
  for (const w of layout.wedges.filter((x) => !x.notes)) {
    const row = expectedTiles.filter((c) => c.tier === w.id).map((c) => m.tiles.find((t) => t.id === c.id));
    if (row.some((t) => !t)) { worst = Infinity; continue; }
    const mid = (w.a0 + w.a1) / 2;
    const a = row.map((t) => unwrap(angleOf(t.at), mid)).sort((p, q) => p - q);
    const step = (w.a1 - w.a0) / a.length;
    const gaps = [a[0] - w.a0, ...a.slice(1).map((x, i) => (x - a[i]) / 2), w.a1 - a.at(-1)];
    worst = Math.max(worst, ...gaps.map((g) => Math.abs(g - step / 2)));
    wedges += 1;
  }
  verdict(worst < 1e-5, `cartouches are evenly spaced inside each of ${wedges} wedges, equal margins at both ends (worst error ${worst.toExponential(1)} rad)`);

  // Lit equals "has an implemented tool".
  const lit = [...m.lit].sort();
  verdict(lit.length === expectedLit.length && lit.every((id, i) => id === expectedLit[i]),
    `lit cartouches are exactly the clusters with an implemented tool (${lit.length} of ${m.tiles.length}: ${lit.join(' ')})`);
  let day1 = [];
  const d1 = await visit('state=day1', async (page) => { day1 = await page.evaluate(() => window.metaPanel.lit('L4.1')); });
  verdict(clean(d1) && day1.length === 0, `on day 1 (nothing implemented) no cartouche is lit (${day1.length})`);

  // v4: the crystals are drawn by several objects (the glass's two passes, the edge lines, the points);
  // the pick is one instanced proxy that draws nothing, answering for every cluster.
  const cartoucheAsset = m.assets.find((a) => a.code === 'L4.1');
  verdict(cartoucheAsset.objects >= 2 && m.picks.length === 1 && m.picks[0].ids === expectedTiles.length,
    `L4.1 is drawn by ${cartoucheAsset.objects} objects, its proxy (${m.picks[0]?.name}) the one pick target, answering for ${m.picks[0]?.ids} clusters`);

  // L4.2 on the plane, both clear of the centre.
  // v2 (ticket 35): the bands are drawn as bracket arcs just above the plane (the look's y, 0.003), inside check-meta's plane policy (0.005)
  verdict(m.arcHeights.max <= 0.005 && m.arcHeights.min >= 0 && m.arcHeights.vertices > 0, `L4.2's brackets lie on the plane, at most 0.005 above it (${m.arcHeights.min.toFixed(4)} .. ${m.arcHeights.max.toFixed(4)}, ${m.arcHeights.vertices} vertices)`);
  verdict(m.centre.length === 0, `nothing of L4.1 or L4.2 is inside the reserved centre${m.centre.length ? `: ${JSON.stringify(m.centre)}` : ''}`);

  // Hover and click.
  let hov = {}, foc = {};
  const inter = await visit('', async (page) => {
    const tile = await page.evaluate((ids) => {
      const h = window.metaPanel;
      return ids.map((id) => ({ id, at: h.screenOf(id) })).find((t) => t.at && h.pickAt(t.at.canvasX, t.at.canvasY) === t.id) ?? null;
    }, expectedLit);
    if (!tile) throw new Error('no lit cartouche could be picked at its own screen position');
    await page.mouse.move(tile.at.x, tile.at.y);
    await page.waitForSelector('.g-hover.show');
    hov = await page.evaluate((id) => ({ id, hover: window.metaPanel.state().hover, card: window.metaPanel.boxes().hover, text: document.querySelector('.g-hover').textContent }), tile.id);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForFunction((id) => window.metaPanel.state().focus === id, tile.id, { timeout: 5_000 }).catch(() => {});
    foc = await page.evaluate(() => ({ focus: window.metaPanel.state().focus, focusId: window.metaPanel.state().focusId, hash: location.hash }));
  });
  const label = data.clusters.find((c) => c.id === hov.id)?.label ?? '';
  verdict(clean(inter) && hov.hover === hov.id && hov.card.shown && hov.text.includes(label) && hov.text.includes('implemented of'),
    `hovering cartouche ${hov.id} shows the hover card for "${label}"${clean(inter) ? '' : `: ${dirt(inter)}`}`);
  verdict(foc.focus === hov.id && foc.focusId === hov.id && foc.hash.includes(`focus=${hov.id}`), `clicking cartouche ${hov.id} focuses the cluster (focus ${foc.focus})`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
