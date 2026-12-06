/**
 * Ticket 10's checks in the meta prototype: the tool (L5.1) and its standing statuses (L6.1 to L6.5),
 * drawn by their real factories in the test-only build that treats them as approved. Offline, in
 * Playwright, measured facts only through `window.metaPanel` (never pixels).
 *
 * Spec revision 3 redrew the tool as a voxel (D10, ticket 36); ticket 40 rewrote the look rows to the
 * new forms, as check-21/36 asserts them, and kept the behaviour rows:
 *   1. the six assets draw for real; L6.1, L6.3 and L6.4 are instance states of L5.1's voxels;
 *   2. about 850 tools in one instanced voxel mesh, which is also the pick target, plus its outline
 *      line; the stems one line object, the retired cubes one more (D16; were: one instanced mesh each);
 *   3. every tool sits where the layout maths places it, inside its spread bound, arc and band, and
 *      two loads place every tool identically;
 *   4. every implemented tool, and only those, stands on a stem at its raised height, from the plane
 *      up to its cube's foot (D10; was: a light pillar), read from the drawn segments;
 *   5. the statuses differ in form (D10): implemented a lit cube with an edge outline and a stem;
 *      faint a small catalogued cube, no outline, no stem; retired a hollow cube outline, no fill
 *      (were: edge, opacity, split facets, pillar, strike); each retired tool, and only those, has its
 *      twelve edges drawn (was: a strike);
 *   6. Catalogued Dim draws faint tools; Hide removes them except the focused one;
 *   7. hover on a tool shows the hover card, and a click focuses it.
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
  // the stems and the hollow cubes carry no ids: match each drawn segment to the tool it stands under
  const stemSegs = h.segments('L6.2')['tool-star:stems:core'] ?? [];
  const cubeSegs = h.segments('L6.5')['tool-star:retired:core'] ?? [];
  const near = (p, q, eps) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= eps;
  const stemOf = (id) => {
    const f = forms[id], foot = [f.at[0], f.at[1] - f.size / 2, f.at[2]], ground = [f.at[0], 0, f.at[2]];
    return stemSegs.filter(([a, b]) => (near(a, foot, 1e-4) && near(b, ground, 1e-4)) || (near(b, foot, 1e-4) && near(a, ground, 1e-4))).length;
  };
  const edgesOf = (id) => {
    const f = forms[id];
    return cubeSegs.filter(([a, b]) => near([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], f.at, f.size)).length;
  };
  const stemmed = tools.filter((e) => stemOf(e.id) > 0).map((e) => e.id);
  const unpillared = implemented.filter((id) => stemOf(id) !== 1 || drawn.get(id).at[1] < lift - 1e-6); // float32 instance buffers
  const cubed = tools.filter((e) => edgesOf(e.id) > 0).map((e) => e.id);
  const unboxed = retired.filter((id) => edgesOf(id) !== 12);
  const pick = h.pickTargets().filter((t) => t.code === 'L5.1');
  return {
    assets, off, bad, stars: JSON.stringify(stars), toolCount: tools.length, starCount: stars.length,
    pick, implemented, retired, catalogued, pillarIds: stemmed, strikeIds: cubed, unpillared, unboxed,
    stems: stemSegs.length, cubeEdges: cubeSegs.length,
    pillarHeights: h.heights('L6.2'), foot: Math.max(...implemented.map((id) => forms[id].at[1] - forms[id].size / 2)),
    drawables: Object.fromEntries(['L5.1', 'L6.2', 'L6.5'].map((c) => [c, h.drawables(c).map((d) => d.name).sort()])),
    form: { implemented: forms[implemented[0]], faint: forms[catalogued[0]], retired: forms[retired[0]] },
  };
};

try {
  console.log('Ticket 10: the voxel tool and its standing statuses, in the meta prototype (test-only approval)');
  let m1 = {}, m2 = {};
  const p1 = await visit('', async (page) => { m1 = await page.evaluate(measure, LIFT); });
  const p2 = await visit('', async (page) => { m2 = await page.evaluate(measure, LIFT); });

  // 1. real, present, at the registry's status and version
  const mine = ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5'].map((c) => m1.assets[c]);
  verdict(clean(p1) && mine.every((a) => a && a.mode === 'real' && a.present && a.tag === null),
    `L5.1 and L6.1 to L6.5 draw their real factories${clean(p1) ? '' : `: ${dirt(p1)}`}`);
  verdict(mine.every((a) => a.status === record(a.code).status && a.version === record(a.code).version), `all six report the registry's status and version (${mine.map((a) => `${a.code} ${a.status} ${a.version}`).join(', ')})`);
  verdict(['L6.1', 'L6.3', 'L6.4'].every((c) => m1.assets[c].sharedWith === 'L5.1' && m1.assets[c].objects === 0),
    'L6.1 implemented, L6.3 catalogued and L6.4 faint are instance states of the L5.1 voxels (no objects of their own)');

  // 2. draw calls (D16): one instanced voxel mesh and one outline line (its core and halo)
  const d = m1.drawables;
  verdict(d['L5.1'].join() === 'tool-star:outline:core,tool-star:outline:halo,tool-star:stars' && m1.pick.length === 1 && m1.pick[0].name === 'tool-star:stars' && m1.pick[0].ids === m1.toolCount && m1.toolCount >= 800,
    `${m1.toolCount} tools in one instanced voxel mesh (one draw call), which is also the pick target, and its outline line (${d['L5.1'].join(', ')})`);
  verdict(d['L6.2'].join() === 'tool-star:stems:core,tool-star:stems:halo' && d['L6.5'].join() === 'tool-star:retired:core,tool-star:retired:halo',
    `the stems are one line object, the retired cubes one more (${d['L6.2'].join(', ')}; ${d['L6.5'].join(', ')})`);

  // 3. placement
  verdict(m1.starCount === m1.toolCount && m1.off.length === 0, `every tool is drawn at its layout place plus its y-spread${m1.off.length ? `: ${m1.off.slice(0, 5).join(', ')}` : ''}`);
  verdict(m1.bad.length === 0, `every tool keeps its spread bound, arc and band${m1.bad.length ? `: ${m1.bad.slice(0, 5).join(', ')}` : ''}`);
  verdict(clean(p2) && m1.stars === m2.stars, 'two loads place every tool identically');

  // 4. stems
  verdict(m1.implemented.length > 0 && m1.unpillared.length === 0 && m1.pillarIds.length === m1.implemented.length && m1.stems === m1.implemented.length,
    `each of the ${m1.implemented.length} implemented tools, and only those, stands on a stem at its raised height (y ≥ LIFT ${LIFT}; ${m1.stems} stems drawn)${m1.unpillared.length ? `: ${m1.unpillared.slice(0, 5).join(', ')}` : ''}`);
  verdict(Math.abs(m1.pillarHeights.min) < 0.005 && Math.abs(m1.pillarHeights.max - m1.foot) < 1e-4, `the stems rise from the plane (lowest y ${m1.pillarHeights.min.toFixed(4)}) to the cubes' feet (highest ${m1.pillarHeights.max.toFixed(3)}, the highest foot ${m1.foot.toFixed(3)})`);
  verdict(m1.retired.length > 0 && m1.unboxed.length === 0 && JSON.stringify([...m1.strikeIds].sort()) === JSON.stringify([...m1.retired].sort()) && m1.cubeEdges === 12 * m1.retired.length,
    `each of the ${m1.retired.length} retired tools, and only those, is drawn as a hollow cube (${m1.cubeEdges} edges)`);

  // 5. form
  const { implemented: fi, faint: ff, retired: fr } = m1.form;
  verdict(fi.fill === 'lit' && fi.outline === 'edge' && fi.edge === 1 && fi.opacity === 1 && fi.stem && fi.at[1] >= LIFT - 1e-6,
    `implemented and raised: a lit cube (${fi.size.toFixed(3)}) with the voxel.edge outline, lifted onto a stem (D10)`);
  verdict(ff.fill === 'catalogued' && ff.outline === null && !ff.stem && ff.size < fi.size / 2 && ff.size < fr.size && ff.opacity < 1,
    `catalogued under Dim (faint): a small catalogued cube (${ff.size.toFixed(3)}), opacity ${ff.opacity.toFixed(2)}, no outline, no stem, the smallest (D10)`);
  verdict(fr.fill === 'none' && fr.opacity === 0 && fr.outline === 'retired' && !fr.stem && fr.size < fi.size,
    `retired: a hollow cube outline (${fr.size.toFixed(3)}), no fill, no stem (D10)`);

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
  verdict(clean(hide) && cat.dim.total > 0 && cat.dim.shown === cat.dim.total, `Dim: all ${cat.dim.total} catalogued tools drawn faint`);
  verdict(cat.hidden.shown === 1 && cat.hidden.focusShown && cat.other.scale === 0 && cat.kept.scale > 0,
    `Hide: only the focused catalogued tool stays (${cat.hidden.shown} of ${cat.hidden.total})`);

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
