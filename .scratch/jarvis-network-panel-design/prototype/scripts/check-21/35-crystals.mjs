/**
 * Ticket 35 (spec revision 3, D7, D4, D5; "Gem" under "Language assertions"): the holographic obsidian
 * crystals (L4.1, and through it the legend's L5.3) and the bracket arcs (L4.2). Measured facts, read
 * through the hooks on the test build that draws every asset for real; pixels only for the legend
 * icon's height (D7 asks it in device px).
 *
 *   gem         two glass passes (back faces, then front faces), neither writing depth, the front's
 *               alpha below 1 even at the rim; every crystal the kit's master crystal (L4.1 v6, the
 *               owner's request of 2026-12-07; a 13-point hull seeded by its cluster id before);
 *               a lit crystal taller and wider than an unlit one; edges-only bloom (the bloom layer's
 *               members of L4.1 are its lit edge line, its glint and its nodes, never the glass).
 *   kept        57 crystals; lit exactly when the cluster has an implemented tool, none on day 1;
 *               a click on a lit crystal's tip picks its cluster; hover and focus reach the crystal
 *               and a focus dims the others; the glint (9 s) and the focus pulse (0.9 s) keep v1's
 *               periods and draw nothing under reduced motion.
 *   overlap     with the camera dragged to each polar limit, every crystal's points (at its drawn
 *               size) are projected and two crystals whose outlines meet are listed. At 0.18 none may
 *               overlap. At 1.2 the ring runs along the line of sight at the view's left and right,
 *               where crystals stand one behind another; the section measures and prints them, and
 *               holds no more than OVERLAP_MOST_PX there: what was measured when the ticket landed (11 pairs,
 *               11.6 px at most, all in the T2 and T5 wedges at 1440 x 900); the owner rules on it.
 *   legend      L5.3 drawn for real by the legend's shared renderer, at least 22 device px tall at DPR 2.
 *   brackets    L4.2 is one vector line in bracket.violet (bracket.amber, then tile.hot before recolour 2, 2026-12-07), off the bloom layer.
 *   themes      the crystal's colours are the same in the light page theme (the scene theme).
 */
import mock from '../../src/data/mock.json' with { type: 'json' };
import { clusterCartouches, galaxyLayout } from '../../src/layout/index.ts';
import { CRYSTAL_BASE, crystalShape, crystalSize } from '../../src/assets/l4-cluster-cartouche/crystal.ts';
import { MASTER_CRYSTAL_POINT_COUNT, masterCrystalPointList } from '../../src/assets/kit/crystal.ts';
import { PALETTE } from '../../src/look/index.ts';

export const title = 'Ticket 35: L4.1 crystals (two passes, one master crystal, edges-only bloom), the L5.3 legend crystal, L4.2 brackets';

const POLAR = { min: 0.18, max: 1.2 };
/** The deepest overlap of two crystals' outlines allowed at each polar limit, CSS px (see the header). */
const OVERLAP_MOST_PX = { min: 0, max: 12 };
const LEGEND_MIN_DEVICE_PX = 22;
const fixed = (/** @type {number} */ n, d = 2) => Number(n).toFixed(d);

const data = /** @type {any} */ (mock);
const tiles = clusterCartouches(data, galaxyLayout(data));
const implemented = new Set(data.tools.filter((/** @type {any} */ t) => data.mock.status[t.id] === 'implemented').map((/** @type {any} */ t) => t.cluster));
const expectedLit = data.clusters.filter((/** @type {any} */ c) => implemented.has(c.id)).map((/** @type {any} */ c) => c.id).sort();

/** The convex outline of screen points (monotone chain). */
function hull(/** @type {number[][]} */ points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (/** @type {number[]} */ o, /** @type {number[]} */ a, /** @type {number[]} */ b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /** @type {number[][]} */
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The gap between two convex outlines along their best separating axis, px: negative when they overlap. */
function separation(/** @type {number[][]} */ a, /** @type {number[][]} */ b) {
  let best = -Infinity;
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i += 1) {
      const p = shape[i], q = shape[(i + 1) % shape.length];
      const nx = q[1] - p[1], ny = p[0] - q[0], len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const along = (/** @type {number[][]} */ s) => s.map((v) => (v[0] * nx + v[1] * ny) / len);
      const pa = along(a), pb = along(b);
      best = Math.max(best, Math.max(Math.min(...pb) - Math.max(...pa), Math.min(...pa) - Math.max(...pb)));
    }
  }
  return best;
}

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function crystals({ visit, verdict, d11, frame, baseline }) {
  const fragment = baseline.metaPage.fragment;
  const with_ = (/** @type {string} */ extra) => [fragment, extra].filter(Boolean).join('&');

  // ---------- the pure shape: 57 copies of the master crystal (v6), lit taller and wider ----------
  const shapes = tiles.map((t) => ({ id: t.id, lit: crystalShape(t.id, true), unlit: crystalShape(t.id, false) }));
  const sized = (/** @type {boolean} */ on) => { const s = crystalSize(on); return JSON.stringify(masterCrystalPointList(s.h, s.w)); };
  const thirteen = shapes.every((s) => s.lit.points.length === MASTER_CRYSTAL_POINT_COUNT && s.unlit.points.length === MASTER_CRYSTAL_POINT_COUNT);
  const seeded = shapes.every((s) => JSON.stringify(s.lit.points) === sized(true) && JSON.stringify(s.unlit.points) === sized(false)) && new Set(shapes.map((s) => JSON.stringify(s.lit.edges))).size === 1;
  const top = (/** @type {number[][]} */ pts) => Math.max(...pts.map((p) => p[1])), wide = (/** @type {number[][]} */ pts) => Math.max(...pts.map((p) => Math.hypot(p[0], p[2])));
  const taller = shapes.every((s) => top(s.lit.points) > top(s.unlit.points) && wide(s.lit.points) > wide(s.unlit.points));
  verdict(tiles.length === 57 && thirteen && seeded && taller, `57 crystals, each the master crystal (${MASTER_CRYSTAL_POINT_COUNT} points, the same points and edges for every cluster), each lit form taller and wider than its unlit form`);

  // ---------- the composed panel at rest ----------
  /** @type {any} */ let seen = null;
  /** @type {Record<string, { polar: number, screens: number[][][] }>} */
  const orbits = {};
  const at = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    seen = await page.evaluate(() => {
      const h = window.metaPanel;
      return {
        mode: h.assets().find((/** @type {any} */ a) => a.code === 'L4.1')?.mode, arcMode: h.assets().find((/** @type {any} */ a) => a.code === 'L4.2')?.mode,
        look: h.look('L4.1'), materials: h.materials('L4.1'), arcMaterials: h.materials('L4.2'), drawables: h.drawables('L4.1'),
        members: h.effects().bloom.members.filter((/** @type {any} */ m) => m.code === 'L4.1' || m.code === 'L4.2'),
        lit: h.lit('L4.1'), picks: h.pickTargets().filter((/** @type {any} */ p) => p.code === 'L4.1'),
        forms: { lit: h.formOf('L4.1', '7C'), unlit: h.formOf('L4.1', '0A') },
      };
    });
    // a click on a lit crystal's tip, well above its slot, picks it (the screen-space pick looks at the slot)
    seen.tipPick = await page.evaluate(([ids, base]) => {
      const h = window.metaPanel;
      for (const id of ids) {
        const slot = h.screenOf(id), form = h.formOf('L4.1', id);
        if (!slot || !form) continue;
        const world = h.anchors().gems.find((/** @type {any} */ g) => g.id === id)?.world;
        if (!world) continue;
        const tip = h.screenOf([world[0], base + form.h * 0.85, world[2]]);
        if (Math.hypot(tip.canvasX - slot.canvasX, tip.canvasY - slot.canvasY) < 14) continue;
        return { id, picked: h.pickAt(tip.canvasX, tip.canvasY), lift: Math.hypot(tip.canvasX - slot.canvasX, tip.canvasY - slot.canvasY) };
      }
      return null;
    }, [expectedLit, CRYSTAL_BASE]);
    // the polar limits: drag the orbit past each, let it settle, and project each crystal's points at its drawn size
    const canvas = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    const litNow = new Set(seen.lit);
    const pointsAt = shapes.map((s, i) => (litNow.has(s.id) ? s.lit : s.unlit).points.map((p) => [tiles[i].world[0] + p[0], CRYSTAL_BASE + p[1], tiles[i].world[2] + p[2]]));
    for (const [name, dy] of /** @type {const} */ ([['min', 1], ['max', -1]])) {
      const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
      for (let pull = 0; pull < 3; pull += 1) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + dy * canvas.height * 0.45, { steps: 12 });
        await page.mouse.up();
        await page.waitForTimeout(400);
      }
      await page.waitForFunction(() => window.metaPanel.atRest(), null, { timeout: 30_000 });
      await frame(page);
      orbits[name] = await page.evaluate((list) => ({
        polar: window.metaPanel.state().camera.polar,
        screens: list.map((pts) => pts.map((p) => { const s = window.metaPanel.screenOf(p); return [s.canvasX, s.canvasY]; })),
      }), pointsAt);
    }
  });
  if (!seen?.look) throw new Error('L4.1 gives no look report on the test build');
  const back = seen.materials.find((/** @type {any} */ m) => m.name === 'crystals:back'), front = seen.materials.find((/** @type {any} */ m) => m.name === 'crystals:front');
  verdict(at.clean && seen.mode === 'real' && seen.arcMode === 'real' && seen.look.family === 'M04', `L4.1 and L4.2 are drawn for real; L4.1 reports family ${seen.look.family}${at.clean ? '' : `: ${at.dirt}`}`);
  verdict(!!back && !!front && back.side === 'back' && front.side === 'front' && back.depthWrite === false && front.depthWrite === false && back.transparent && front.transparent,
    `gem: two glass passes, back faces then front faces, neither writing depth (back ${back?.side}/${back?.depthWrite}, front ${front?.side}/${front?.depthWrite})`);
  verdict(!!front && front.opacity < 1 && back.opacity < 1, `gem: the front pass's alpha is below 1 even at the rim (${fixed(front?.opacity)}; back ${fixed(back?.opacity)})`);
  const bloomNames = seen.members.filter((/** @type {any} */ m) => m.code === 'L4.1').map((/** @type {any} */ m) => m.name).sort();
  const edgesOnly = bloomNames.length > 0 && bloomNames.every((/** @type {string} */ n) => /^crystals:(edges|glint):(core|halo)$/.test(n));
  verdict(edgesOnly && !bloomNames.some((/** @type {string} */ n) => /back|front|unlit|nodes|specks|pulse/.test(n)), `gem: edges-only bloom (edges and glint, no nodes since recolour 3), L4.1's bloom members are ${bloomNames.join(', ')}`);
  verdict(!!seen.forms.lit && !!seen.forms.unlit && seen.forms.lit.lit && !seen.forms.unlit.lit && seen.forms.lit.h > seen.forms.unlit.h && seen.forms.lit.w > seen.forms.unlit.w,
    `gem: a lit crystal is drawn taller and wider than an unlit one (7C ${seen.forms.lit?.h} x ${seen.forms.lit?.w}, 0A ${seen.forms.unlit?.h} x ${seen.forms.unlit?.w})`);
  const facts = seen.look.facts ?? {};
  verdict(facts.hullPoints === MASTER_CRYSTAL_POINT_COUNT && facts.shape === 'master' && facts.passes === 2 && facts.frontAlphaMost < 1, `the look report says so too: ${facts.passes} passes, ${facts.hullPoints}-point hulls, front alpha at most ${facts.frontAlphaMost}`);

  // ---------- kept: 57, the lit rule, picking, hover, focus, the periods ----------
  const lit = [...seen.lit].sort();
  verdict(seen.picks.length === 1 && seen.picks[0].ids === 57 && lit.join() === expectedLit.join(), `57 crystals; lit exactly the ${expectedLit.length} clusters with an implemented tool`);
  let day1 = null;
  await visit('meta.approve-test', 'state=day1', async (/** @type {import('playwright').Page} */ page) => { day1 = await page.evaluate(() => window.metaPanel.lit('L4.1')); });
  verdict(Array.isArray(day1) && day1.length === 0, `on day 1 no crystal is lit (${day1?.length})`);
  verdict(!!seen.tipPick && seen.tipPick.picked === seen.tipPick.id, `a click on lit crystal ${seen.tipPick?.id}'s upper body, ${fixed(seen.tipPick?.lift ?? 0, 0)} px above its slot, picks it (${seen.tipPick?.picked})`);
  /** @type {any} */ let focused = null;
  await visit('meta.approve-test', with_('focus=7C'), async (/** @type {import('playwright').Page} */ page) => {
    focused = await page.evaluate(() => ({ seven: window.metaPanel.formOf('L4.1', '7C'), other: window.metaPanel.formOf('L4.1', '0A'), pulse: window.metaPanel.drawables('L4.1').filter((/** @type {any} */ d) => /pulse|glint/.test(d.name) && d.visible).map((/** @type {any} */ d) => d.name) }));
  });
  verdict(!!focused && focused.seven.focus && !focused.seven.dim && focused.other.dim, `focus on 7C focuses its crystal and dims the others (7C focus ${focused?.seven.focus}, 0A dim ${focused?.other.dim})`);
  verdict(facts.glintPeriodS === 9 && facts.focusTraceS === 0.9 && focused?.pulse.length === 0 && !seen.drawables.some((/** @type {any} */ d) => /pulse|glint/.test(d.name) && d.visible),
    `the glint keeps 9 s and the focus pulse 0.9 s (${facts.glintPeriodS} s, ${facts.focusTraceS} s), and under reduced motion neither draws, at rest or focused`);

  // ---------- overlap at the polar limits ----------
  for (const name of /** @type {const} */ (['min', 'max'])) {
    const o = orbits[name];
    if (!o) { verdict(false, `the camera was not read at the ${name} polar limit`); continue; }
    const hulls = o.screens.map(hull);
    const boxes = o.screens.map((pts) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) }));
    let worst = Infinity, worstPair = '';
    /** @type {string[]} */ const overlapping = [];
    for (let i = 0; i < hulls.length; i += 1) for (let j = i + 1; j < hulls.length; j += 1) {
      const a = boxes[i], b = boxes[j];
      const boxGap = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
      const gap = boxGap > 0 ? boxGap : separation(hulls[i], hulls[j]);
      if (gap < worst) { worst = gap; worstPair = `${tiles[i].id}/${tiles[j].id}`; }
      if (gap <= 0) overlapping.push(`${tiles[i].id}/${tiles[j].id} (${fixed(-gap, 1)} px)`);
    }
    const most = OVERLAP_MOST_PX[name];
    verdict(Math.abs(o.polar - POLAR[name]) < 1e-3 && (overlapping.length === 0 || -worst <= most),
      overlapping.length === 0
        ? `at the ${name} polar limit (${fixed(o.polar, 3)}) no two of the 57 crystals overlap on screen; the nearest pair, ${worstPair}, is ${fixed(worst, 1)} px apart`
        : `at the ${name} polar limit (${fixed(o.polar, 3)}) ${overlapping.length} pair(s) of crystals overlap on screen, ${fixed(-worst, 1)} px at most (held to ${most} px; the owner rules on it): ${overlapping.join(', ')}`);
  }

  // ---------- the legend: L5.3 for real, tall enough at DPR 2 ----------
  /** @type {any} */ let legend = null;
  const opened = await visit('meta.approve-test', with_('legend=on'), async (/** @type {import('playwright').Page} */ page) => {
    await page.waitForSelector('.g-legend canvas[data-icon="L5.3"]');
    await frame(page);
    legend = await page.evaluate(() => {
      const icons = window.metaPanel.legend()?.icons;
      const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('.g-legend canvas[data-icon="L5.3"]'));
      const ctx = canvas.getContext('2d');
      const { width, height } = canvas;
      const px = ctx.getImageData(0, 0, width, height).data;
      let y0 = Infinity, y1 = -1;
      for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (px[(y * width + x) * 4 + 3] > 24) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const shown = canvas.getBoundingClientRect();
      return { icon: icons?.icons?.find((/** @type {any} */ i) => i.code === 'L5.3'), renderers: icons?.renderers, canvas: [width, height], cssHeight: shown.height, rows: y1 - y0 + 1, mode: canvas.dataset.mode };
    });
  }, { scale: 2 });
  const deviceTall = legend ? (legend.rows / legend.canvas[1]) * legend.cssHeight * 2 : 0;
  verdict(opened.clean && legend?.icon?.mode === 'real' && legend.renderers === 1 && deviceTall >= LEGEND_MIN_DEVICE_PX,
    `the legend draws L5.3 for real (${legend?.icon?.mode}, ${legend?.icon?.calls} calls, ${legend?.renderers} shared renderer), the crystal ${fixed(deviceTall, 1)} device px tall at DPR 2 (at least ${LEGEND_MIN_DEVICE_PX})`);

  // ---------- L4.2: one line in bracket.violet, off the bloom layer ----------
  const arcCore = seen.arcMaterials.find((/** @type {any} */ m) => m.name === 'constellation-arcs:core');
  verdict(!!arcCore && seen.members.every((/** @type {any} */ m) => m.code !== 'L4.2') && seen.arcMaterials.length === 2,
    `L4.2's brackets are one vector line (${seen.arcMaterials.map((/** @type {any} */ m) => m.name).join(', ')}), never on the bloom layer`);

  // ---------- themes: the light page theme paints the same crystal ----------
  /** @type {any} */ let light = null;
  await visit('meta.approve-test', `${fragment.replace(/(^|&)theme=\w+/, '')}&theme=light`.replace(/^&/, ''), async (/** @type {import('playwright').Page} */ page) => {
    light = await page.evaluate(() => ({ ...window.metaPanel.look('L4.1'), page: document.documentElement.dataset.theme }));
  });
  const same = !!light && light.page === 'light' && JSON.stringify(light.colours) === JSON.stringify(seen.look.colours);
  d11(same && Object.values(seen.look.colours).every((hex) => Object.values(PALETTE.dark).some((v) => v.toLowerCase() === String(hex).toLowerCase())),
    `in the light page theme the crystal keeps the scene theme's D6 colours (${Object.values(light?.colours ?? {}).join(' ')})`);
}
