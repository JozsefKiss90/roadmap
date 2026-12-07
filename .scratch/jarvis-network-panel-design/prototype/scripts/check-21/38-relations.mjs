/**
 * Ticket 38 (spec revision 3, D11, D4, D6, AC-3, AC-7): relations and targeting (L7.1, L7.2, L8.1,
 * L8.2), read from the test build that draws every asset for real, through window.metaPanel.
 *
 *   1. At rest no relation line is drawn: L7.1 and L7.2 have no visible drawable; nor do L8.1 and L8.2.
 *      Under a focus none of them puts a vertex inside the reserved centre.
 *   2. A focus on a tool, a need and a cluster draws its beams, equal to the neighbourhood (today's
 *      rules), and its serve arcs (servedArcsOf); a tier focus draws no beam. One hop and two hops are
 *      apart without colour: wider, solid and haloed against narrower, dashed and flat.
 *   3. A hover on a tool, with no focus, draws that tool's serve arcs and the reticle's four voxels on it.
 *   4. The colours are D6 roles (tile.hot, crystal.edge, need.wire, hud.neon), none of the v1 violet or
 *      magenta relation keys.
 *   5. The reticle and halo keep today's triggers: the halo on the focused star, none on a tier, both
 *      gone after Escape; reduced motion: the halo does not turn, the reticle is at rest at once.
 *   6. The 1 device px floor (AC-7) and the 2 device px voxel floor under a focus and a hover, at DPR 1
 *      and 2, 1440 × 900 and 1024 × 768, the low tier and the light page theme, with the same colours.
 */
import mock from '../../src/data/mock.json' with { type: 'json' };
import { servedArcsOf } from '../../src/assets/l7-serve-arcs/arcs.ts';
import { D6_ROLES, PALETTE } from '../../src/look/palette.ts';
import { metaContext } from '../../src/meta/context.ts';

export const title = 'Relations and targeting (ticket 38): none at rest, beams and arcs on focus and hover, D6 colours, today\'s targeting, the floors';

const CODES = ['L7.1', 'L7.2', 'L8.1', 'L8.2'];
const ctx = metaContext(/** @type {any} */ (mock));
const NODES = ctx.sceneNodes('mock', 'dim', '');
const SERVES = ctx.serveEdges(NODES);
const clusterOf = (/** @type {string} */ id) => /** @type {any} */ (mock).tools.find((/** @type {any} */ t) => t.id === id)?.cluster ?? null;
const TOOL = 'tool:gas-town', NEED = 'N23', CLUSTER = '2E', TIER = 'T2';
/** A need and a cluster with serve arcs (an implemented tool serves the need; the cluster holds one). */
const SERVED_NEED = SERVES[0][1], SERVED_CLUSTER = clusterOf(SERVES[0][0]);
const V1_RELATION_KEYS = ['serveArc', 'beamOne', 'beamNear', 'ribbon', 'reticle', 'focusHalo', 'focusHaloAccent'];
const D6_HEX = new Set(Object.values(D6_ROLES).map((k) => PALETTE.dark[k].toUpperCase()));
const V1_HEX = new Set(V1_RELATION_KEYS.map((k) => /** @type {any} */ (PALETTE.dark)[k].toUpperCase()));

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function relations({ visit, verdict, d11, frame, baseline }) {
  const fragment = baseline.metaPage.fragment;
  const read = (/** @type {import('playwright').Page} */ page) => page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, {
    mode: window.metaPanel.assets().find((a) => a.code === code)?.mode,
    shown: window.metaPanel.drawables(code).filter((d) => d.visible).map((d) => d.name),
    probe: window.metaPanel.probe(code),
    look: window.metaPanel.look(code),
    features: window.metaPanel.features(code),
    centre: window.metaPanel.centreViolations().filter((v) => v.code === code).reduce((n, v) => n + v.vertices, 0),
  }])), CODES);
  const focusOn = async (/** @type {import('playwright').Page} */ page, /** @type {string} */ id) => {
    await page.evaluate((x) => { location.hash = `${location.hash.replace(/^#/, '').split('&').filter((p) => !p.startsWith('focus=')).join('&')}&focus=${encodeURIComponent(x)}`; }, id);
    await page.waitForFunction((x) => window.metaPanel.state().focusId === x, id, { timeout: 5000 });
    await frame(page);
  };

  /** @type {any} */ const seen = {};
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    await frame(page);
    seen.rest = await read(page);
    // 3. a hover on a tool with no focus
    const at = await page.evaluate((ids) => {
      const h = window.metaPanel;
      for (const id of ids) {
        const s = h.screenOf(id);
        if (s && h.pickAt(s.canvasX, s.canvasY) === id && document.elementFromPoint(s.x, s.y)?.tagName === 'CANVAS') return { id, x: s.x, y: s.y };
      }
      return null;
    }, [TOOL, ...SERVES.map(([t]) => t)]);
    if (at) {
      await page.mouse.move(at.x, at.y);
      await frame(page);
      seen.hover = { id: at.id, state: await page.evaluate(() => window.metaPanel.state().hover), ...(await read(page)) };
      await page.mouse.move(2, 2);
      await frame(page);
    }
    // 2. focus targets
    for (const id of [TOOL, NEED, CLUSTER, SERVED_NEED, SERVED_CLUSTER, TIER]) {
      await focusOn(page, id);
      seen[id] = await read(page);
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.metaPanel.state().focusId === '', null, { timeout: 5000 });
    await frame(page);
    seen.escaped = await read(page);
  });
  verdict(opened.clean && CODES.every((c) => seen.rest?.[c]?.mode === 'real'), `the test build draws L7.1, L7.2, L8.1 and L8.2 for real${opened.clean ? '' : `: ${opened.dirt}`}`);

  // 1. none at rest
  const restShown = CODES.flatMap((c) => (seen.rest?.[c]?.shown ?? []).map((/** @type {string} */ n) => `${c} ${n}`));
  verdict(restShown.length === 0, `at rest nothing of L7.1, L7.2, L8.1 or L8.2 is drawn${restShown.length ? `; shown: ${restShown.join(', ')}` : ''}`);
  verdict(seen.rest?.['L7.1']?.probe?.arcs === 0 && seen.rest?.['L7.2']?.probe?.one?.length === 0, 'at rest the probes report no serve arc and no beam');

  // 2. focus: beams and arcs
  for (const id of [TOOL, NEED, CLUSTER, SERVED_NEED, SERVED_CLUSTER]) {
    const got = seen[id];
    const hood = ctx.neighbourhood(id);
    const beams = got?.['L7.2']?.probe, arcs = got?.['L7.1']?.probe;
    verdict(JSON.stringify(beams?.one) === JSON.stringify(hood.one) && JSON.stringify(beams?.near) === JSON.stringify(hood.near) && beams?.shown?.one && beams?.shown?.near,
      `focus ${id}: ${beams?.one?.length} one-hop and ${beams?.near?.length} two-hop beams, today's neighbourhood (${hood.one.length}, ${hood.near.length})`);
    const want = servedArcsOf(SERVES, [id], clusterOf);
    verdict(JSON.stringify(arcs?.pairs) === JSON.stringify(want) && arcs?.arcs === want.length && (want.length === 0 || arcs?.shown),
      `focus ${id}: its ${want.length} serve arcs, and no others (${arcs?.arcs} drawn)`);
  }
  const inside = [TOOL, NEED, CLUSTER, SERVED_NEED, SERVED_CLUSTER].flatMap((id) => CODES.filter((c) => seen[id]?.[c]?.centre > 0).map((c) => `${id} ${c} ${seen[id][c].centre}`));
  verdict(inside.length === 0, `under every focus nothing of L7, L8.1 or L8.2 lies inside the reserved centre${inside.length ? `: ${inside.join(', ')}` : ''}`);
  const tier = seen[TIER];
  verdict(tier?.['L7.2']?.shown?.length === 0 && tier?.['L8.2']?.shown?.length === 0, `focus ${TIER} (a tier): no beam and no halo`);
  const b = seen[TOOL]?.['L7.2']?.probe;
  verdict(b && b.width.one > b.width.near && !b.dashed.one && b.dashed.near && b.halo.one > 0 && b.halo.near === 0 && b.level.one > b.level.near,
    `one hop and two hops apart without colour: ${b?.width.one} px solid haloed against ${b?.width.near} px dashed flat, index ${b?.level.one?.toFixed(2)} over ${b?.level.near?.toFixed(2)}`);
  verdict(seen[TOOL]?.['L7.2']?.shown?.length === 3, `under a focus the beams cost three draws (${seen[TOOL]?.['L7.2']?.shown?.join(', ')})`);

  // 3. hover
  const h = seen.hover;
  const wantHover = h ? servedArcsOf(SERVES, [h.id], clusterOf) : [];
  verdict(!!h && h.state === h.id && JSON.stringify(h['L7.1']?.probe?.pairs) === JSON.stringify(wantHover) && h['L7.2']?.shown?.length === 0,
    `a hover on ${h?.id} (no focus) draws its ${wantHover.length} serve arcs and no beam`);
  verdict(!!h && h['L8.1']?.probe?.visible && h['L8.1']?.probe?.id === h.id && h['L8.1']?.probe?.voxels === 4 && h['L8.1']?.shown?.length === 1,
    `the reticle is four voxels on the hovered star, one draw (${h?.['L8.1']?.shown?.join(', ')})`);

  // 4. colours
  const colours = Object.fromEntries(CODES.map((c) => [c, seen[TOOL]?.[c]?.look?.colours ?? {}]));
  const keys = Object.values(colours).flatMap((m) => Object.values(m));
  verdict(keys.length >= 5 && keys.every((k) => D6_HEX.has(String(k).toUpperCase())) && keys.every((k) => !V1_HEX.has(String(k).toUpperCase())),
    `every colour is a D6 role, none a v1 relation key (${CODES.map((c) => `${c} ${JSON.stringify(colours[c])}`).join('; ')})`);
  verdict(colours['L7.2'].one === PALETTE.dark.tileHot && colours['L7.2'].near === PALETTE.dark.crystalEdge && colours['L8.1'].voxel === PALETTE.dark.hudIceNeon && colours['L7.1'].arc === PALETTE.dark.needWire,
    `D11: beams in tile.hot ${PALETTE.dark.tileHot} and crystal.edge ${PALETTE.dark.crystalEdge}, reticle in hud.neon ${PALETTE.dark.hudIceNeon}, serve arcs in need.wire ${PALETTE.dark.needWire}`);

  // 5. targeting triggers
  const halo = seen[TOOL]?.['L8.2']?.probe;
  verdict(halo?.visible && halo?.id === TOOL && seen[CLUSTER]?.['L8.2']?.probe?.radius > halo?.radius, `the halo rings the focused star, wider on a cartouche (${halo?.radius} against ${seen[CLUSTER]?.['L8.2']?.probe?.radius})`);
  const after = CODES.flatMap((c) => (seen.escaped?.[c]?.shown ?? []).map((/** @type {string} */ n) => `${c} ${n}`));
  verdict(after.length === 0, `Escape clears the focus: nothing of L7 or L8.2 drawn${after.length ? `; shown: ${after.join(', ')}` : ''}`);
  /** @type {any} */ let still = null;
  await visit('meta.approve-test', `${fragment}&focus=${encodeURIComponent(TOOL)}`, async (/** @type {import('playwright').Page} */ page) => {
    await frame(page);
    const one = await page.evaluate(() => ({ halo: window.metaPanel.probe('L8.2'), beams: window.metaPanel.probe('L7.2') }));
    for (let i = 0; i < 10; i++) await frame(page);
    const two = await page.evaluate(() => ({ halo: window.metaPanel.probe('L8.2'), beams: window.metaPanel.probe('L7.2') }));
    still = { one, two };
  });
  verdict(still && still.one.halo.angle === still.two.halo.angle && still.two.beams.pulse === 0 && still.two.beams.grow === 1,
    'reduced motion: the halo does not turn; the beams are drawn at once, without pulses');

  // 6. floors and the same language across viewports, DPR, tier and theme
  const variants = [
    { what: '1440 × 900, DPR 1, dark, high', f: fragment, options: {} },
    { what: '1440 × 900, DPR 2', f: fragment, options: { scale: 2 } },
    { what: '1024 × 768, DPR 1', f: fragment, options: { width: 1024, height: 768 } },
    { what: '1024 × 768, DPR 2', f: fragment, options: { width: 1024, height: 768, scale: 2 } },
    { what: 'low tier', f: fragment.replace('tier=high', 'tier=low'), options: {} },
    { what: 'light page theme', f: fragment.replace('theme=dark', 'theme=light'), options: {} },
  ];
  /** @type {Record<string, string>} */ const first = {};
  for (const { what, f, options } of variants) {
    /** @type {any} */ let got = null;
    await visit('meta.approve-test', `${f}&focus=${encodeURIComponent(TOOL)}`, async (/** @type {import('playwright').Page} */ page) => {
      await frame(page);
      const at = await page.evaluate((id) => window.metaPanel.screenOf(id), NEED);
      if (at) await page.mouse.move(at.x, at.y);
      await frame(page);
      got = await read(page);
    }, options);
    for (const code of ['L7.1', 'L7.2', 'L8.2']) {
      const ft = got?.[code]?.features;
      verdict(!!ft && ft.lines > 0 && ft.lineMinPx >= 1, `${what}: ${code}'s thinnest line is ${ft?.lineMinPx} device px (floor 1)`);
    }
    const rv = got?.['L8.1']?.features;
    verdict(!!rv && rv.voxels === 4 && rv.voxelMinPx >= 2, `${what}: the reticle's voxels are ${rv?.voxelMinPx?.toFixed(2)} device px (floor 2)`);
    const now = JSON.stringify(CODES.map((c) => got?.[c]?.look?.colours));
    if (first.colours === undefined) first.colours = now;
    else (/theme=light/.test(f) ? d11 : verdict)(now === first.colours, `${what}: the same colours`);
  }
}
