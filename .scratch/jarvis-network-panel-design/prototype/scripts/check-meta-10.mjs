/**
 * Ticket 10's checks in the meta prototype: the tool star (L5.1) and its standing statuses (L6.1 to
 * L6.5), drawn by their real factories in the test-only build that treats them as approved. Offline,
 * in Playwright, measured facts only through `window.metaPanel` (never pixels):
 *
 *   1. the six assets draw for real; L6.1, L6.3 and L6.4 are instance states of L5.1's shader;
 *   2. about 850 stars in one instanced mesh, the pillars in one, the strikes in one;
 *   3. every star sits where the layout maths places it, inside its spread bound, arc and band, and
 *      two loads place every star identically;
 *   4. every implemented star stands on a light pillar at its raised height, from the plane up;
 *   5. the statuses differ in form (edge, opacity, size, split facets, pillar, strike);
 *   6. Catalogued Dim draws faint stars; Hide removes them except the focused one;
 *   7. hover on a star shows the hover card, and a click focuses it.
 *
 * Usage, from the prototype folder: node scripts/check-meta-10.mjs [--no-build]
 */
import { execFileSync } from 'node:child_process';
import { LIFT } from '../src/layout/index.ts';
import { launchBrowser, openAsset, prototypeDir } from './page.mjs';
import { record } from './expected.mjs';

const IDS = ['l5-tool-star', 'l6-implemented', 'l6-raised', 'l6-catalogued', 'l6-faint', 'l6-retired'];
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', IDS.join(',')], { cwd: prototypeDir, stdio: 'inherit' });
}
const W = 808, H = 640;
let failed = 0;
function verdict(ok, what) {
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}`);
}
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
const clean = (o) => o.errors.length === 0 && o.requests.length === 0;
const dirt = (o) => [...o.errors, ...o.requests].join(' | ').slice(0, 300);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

/** Everything measured on one load, in the page. */
const measure = (lift) => {
  const h = window.metaPanel;
  const assets = Object.fromEntries(h.assets().filter((a) => a.code.startsWith('L5.1') || /^L6\.[1-5]$/.test(a.code)).map((a) => [a.code, a]));
  const f = h.free();
  const tools = f.elements.filter((e) => e.kind === 'tool');
  const stars = h.elements('L5.1');
  const drawn = new Map(stars.map((e) => [e.id, e]));
  const off = tools.filter((e) => { const d = drawn.get(e.id); return !d || Math.hypot(d.at[0] - e.world[0], d.at[1] - e.world[1], d.at[2] - e.world[2]) > 1e-4; }).map((e) => e.id);
  const bad = tools.filter((e) => {
    const c = f.constellations[e.constellation];
    const a = ((e.a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return e.spread < 0 || e.spread > f.spreadMax + 1e-12 || a < c.a0 - 1e-9 || a > c.a1 + 1e-9 || e.r < c.r0 - 1e-9 || e.r > c.r1 + 1e-9;
  }).map((e) => e.id);
  const forms = Object.fromEntries(tools.map((e) => [e.id, h.formOf('L5.1', e.id)]));
  const byStatus = (s) => tools.filter((e) => forms[e.id]?.status === s).map((e) => e.id);
  const implemented = byStatus(1), retired = byStatus(2), catalogued = byStatus(0);
  const pillars = new Map(h.elements('L6.2').filter((e) => e.shown).map((e) => [e.id, e.at]));
  const strikes = new Map(h.elements('L6.5').filter((e) => e.shown).map((e) => [e.id, e.at]));
  const unpillared = implemented.filter((id) => {
    const p = pillars.get(id), s = drawn.get(id).at;
    return !p || Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) > 1e-4 || s[1] < lift - 1e-6; // float32 instance buffers
  });
  const pick = h.pickTargets().filter((t) => t.code === 'L5.1');
  return {
    assets, off, bad, stars: JSON.stringify(stars), toolCount: tools.length, starCount: stars.length,
    pick, implemented, retired, catalogued, pillarIds: [...pillars.keys()], strikeIds: [...strikes.keys()], unpillared,
    pillarHeights: h.heights('L6.2'),
    form: { implemented: forms[implemented[0]], faint: forms[catalogued[0]], retired: forms[retired[0]] },
  };
};

try {
  console.log('Ticket 10: the tool star and its standing statuses, in the meta prototype (test-only approval)');
  let m1 = {}, m2 = {};
  const p1 = await visit('', async (page) => { m1 = await page.evaluate(measure, LIFT); });
  const p2 = await visit('', async (page) => { m2 = await page.evaluate(measure, LIFT); });

  // 1. real, present, at the registry's status and version
  const mine = ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5'].map((c) => m1.assets[c]);
  verdict(clean(p1) && mine.every((a) => a && a.mode === 'real' && a.present && a.tag === null),
    `L5.1 and L6.1 to L6.5 draw their real factories${clean(p1) ? '' : `: ${dirt(p1)}`}`);
  verdict(mine.every((a) => a.status === record(a.code).status && a.version === record(a.code).version), `all six report the registry's status and version (${mine.map((a) => `${a.code} ${a.status} ${a.version}`).join(', ')})`);
  verdict(['L6.1', 'L6.3', 'L6.4'].every((c) => m1.assets[c].sharedWith === 'L5.1' && m1.assets[c].objects === 0),
    'L6.1 implemented, L6.3 catalogued and L6.4 faint are instance states of the L5.1 star shader (no objects of their own)');

  // 2. draw calls: one instanced mesh each
  verdict(m1.assets['L5.1'].objects === 1 && m1.pick.length === 1 && m1.pick[0].ids === m1.toolCount && m1.toolCount >= 800,
    `${m1.toolCount} stars in one instanced mesh (one draw call), which is also the pick target`);
  verdict(m1.assets['L6.2'].objects === 1 && m1.assets['L6.5'].objects === 1, 'the pillars are one instanced mesh, the strikes one more');

  // 3. placement
  verdict(m1.starCount === m1.toolCount && m1.off.length === 0, `every star is drawn at its layout place plus its y-spread${m1.off.length ? `: ${m1.off.slice(0, 5).join(', ')}` : ''}`);
  verdict(m1.bad.length === 0, `every star keeps its spread bound, arc and band${m1.bad.length ? `: ${m1.bad.slice(0, 5).join(', ')}` : ''}`);
  verdict(clean(p2) && m1.stars === m2.stars, 'two loads place every star identically');

  // 4. pillars
  verdict(m1.implemented.length > 0 && m1.unpillared.length === 0 && m1.pillarIds.length === m1.implemented.length,
    `each of the ${m1.implemented.length} implemented stars stands on a pillar at its raised height (y ≥ LIFT ${LIFT})${m1.unpillared.length ? `: ${m1.unpillared.slice(0, 5).join(', ')}` : ''}`);
  verdict(Math.abs(m1.pillarHeights.min) < 0.005 && m1.pillarHeights.max >= LIFT, `the pillars rise from the plane (lowest y ${m1.pillarHeights.min.toFixed(4)}) to the stars (highest ${m1.pillarHeights.max.toFixed(3)})`);
  verdict(m1.retired.length > 0 && JSON.stringify([...m1.strikeIds].sort()) === JSON.stringify([...m1.retired].sort()), `each of the ${m1.retired.length} retired stars, and only those, is struck`);

  // 5. form
  const { implemented: fi, faint: ff, retired: fr } = m1.form;
  verdict(fi.edge === 1 && fi.opacity === 1 && fi.split === 0 && fi.pillar && !fi.strike && fi.at[1] >= LIFT - 1e-6, 'implemented and raised: full neon edges, whole, lifted onto a pillar');
  // look pin: was 0.2; spec D12 rank 5 puts the faint index (edge x opacity 0.4) in 0.08 to 0.16, so the edge is at most 0.4
  verdict(ff.edge <= 0.4 + 1e-6 && ff.opacity < 0.5 && ff.scale < fr.scale && !ff.pillar && !ff.strike, `catalogued under Dim (faint): edges ${ff.edge.toFixed(2)}, opacity ${ff.opacity.toFixed(2)}, smallest`);
  verdict(fr.split > 0 && fr.strike && !fr.pillar && fr.scale < fi.scale, `retired: split facets (${fr.split.toFixed(2)} of the radius) and a strike`);

  // 6. Catalogued Dim and Hide
  let cat = {};
  const hide = await visit('', async (page) => {
    const dim = await page.evaluate(() => window.metaPanel.catalogued());
    const sample = dim.sample;
    await page.evaluate((x) => { location.hash = `focus=${encodeURIComponent(x)}`; }, sample);
    await page.waitForFunction((x) => window.metaPanel.state().focus === x, sample);
    await page.getByRole('button', { name: 'Hide' }).click();
    await frame(page);
    const hidden = await page.evaluate(() => window.metaPanel.catalogued());
    const other = await page.evaluate((x) => {
      const id = window.metaPanel.free().elements.find((e) => e.kind === 'tool' && e.id !== x && window.metaPanel.formOf('L5.1', e.id).status === 0).id;
      return window.metaPanel.formOf('L5.1', id);
    }, sample);
    const kept = await page.evaluate((x) => window.metaPanel.formOf('L5.1', x), sample);
    cat = { dim, hidden, other, kept };
  });
  verdict(clean(hide) && cat.dim.total > 0 && cat.dim.shown === cat.dim.total, `Dim: all ${cat.dim.total} catalogued stars drawn faint`);
  verdict(cat.hidden.shown === 1 && cat.hidden.focusShown && cat.other.scale === 0 && cat.kept.scale > 0,
    `Hide: only the focused catalogued star stays (${cat.hidden.shown} of ${cat.hidden.total})`);

  // 7. hover and click
  let hc = {};
  const hov = await visit('', async (page) => {
    const id = m1.implemented[0];
    const at = await page.evaluate((x) => window.metaPanel.screenOf(x), id);
    await page.mouse.move(at.x, at.y);
    await page.waitForFunction(() => window.metaPanel.boxes().hover.shown, null, { timeout: 5000 }).catch(() => {});
    const hover = await page.evaluate(() => ({ shown: window.metaPanel.boxes().hover.shown, id: window.metaPanel.state().hover }));
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction((x) => window.metaPanel.state().focus === x, id, { timeout: 5000 }).catch(() => {});
    const focus = await page.evaluate(() => window.metaPanel.state().focus);
    hc = { id, hover, focus };
  });
  verdict(clean(hov) && hc.hover.shown && hc.hover.id === hc.id, `hover on ${hc.id} shows the hover card`);
  verdict(hc.focus === hc.id, `a click on ${hc.id} focuses it`);
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'all checks pass' : `${failed} check(s) failed`);
if (failed > 0) process.exitCode = 1;
