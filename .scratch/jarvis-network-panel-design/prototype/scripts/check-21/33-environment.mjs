/**
 * Ticket 33 (spec revision 3, D8, D4, D5, D16; AC-7, AC-8): the environment, the platform and the
 * centre, ported from the direction frame: L0.1 void and ground grid, L0.4 signal packet, L1.3
 * platform, L3.2 particle halo, L3.3 centre boundary, L3.4 voxel step pyramid. On the test build,
 * which draws every asset for real. Measured facts only, through window.metaPanel (drawables,
 * materials, drawn, look, luminance, features, mount, pickTargets, probe), never screenshot pixels.
 *
 * What it holds, by checklist item:
 *   L0.1   one drawable (no draw call beyond its own), opaque background sphere, never on the bloom
 *          layer; the grid lights the void at 1440 x 900, 1024 x 768 and 720 x 720, and its rendered
 *          luminance (p99 and max of the void drawn alone) is at most half the catalogued voxel's
 *          colour (AC-8). Below the horizon, the distance fade and the moiré floor are the Node
 *          test's (src/assets/l0-void-backdrop/grid.test.ts), on the shader's CPU twin.
 *   L0.4   high tier only, none under reduced motion (through the asset's test seam probe().start()),
 *          its gap 20 to 40 s, never on the bloom layer.
 *   L1.3   no radial line (every vertex at the band's edges or a guide radius), no light, the platform
 *          the only full-view transparent layer of these entries.
 *   L3.2   about 1,400 points in the band halos[0] + 4 to halos[1] + 6, no radius holding 10 % of
 *          them (no line, no dash), one Points draw, never on the bloom layer.
 *   L3.3   the ring at r 70, ticks from 62 to 78, the pixel circle inside, in structure.dim and
 *          pixel.line.
 *   L3.4   35 instanced voxels, the mount point empty at the origin, no pick target.
 *   all    AC-7 (lines at least 1 device px, voxels at least 2) at 1440 and 1024, both tiers; the light
 *          page theme reports the same colours.
 */
import { luminance, PALETTE, SCENE_THEME } from '../../src/look/index.ts';

export const title = 'Ticket 33: environment, platform and centre (L0.1, L0.4, L1.3, L3.2, L3.3, L3.4; D8, D4, D5, D16, AC-7, AC-8)';

const CODES = ['L0.1', 'L0.4', 'L1.3', 'L3.2', 'L3.3', 'L3.4'];
const C = PALETTE[SCENE_THEME];
const Y = (/** @type {string} */ hex) => luminance(hex);
const fix = (/** @type {number} */ x, d = 4) => Number(x).toFixed(d);

/** Everything the section reads on one page, in one evaluate. */
const read = () => {
  const p = window.metaPanel;
  const codes = ['L0.1', 'L0.4', 'L1.3', 'L3.2', 'L3.3', 'L3.4'];
  const all = p.assets().filter((a) => a.drawnBy === 'three');
  return {
    tier: p.effects().tier,
    modes: Object.fromEntries(all.filter((a) => codes.includes(a.code)).map((a) => [a.code, a.mode])),
    objects: Object.fromEntries(all.filter((a) => codes.includes(a.code)).map((a) => [a.code, a.objects])),
    drawables: Object.fromEntries(codes.map((c) => [c, p.drawables(c)])),
    materials: Object.fromEntries(codes.map((c) => [c, p.materials(c)])),
    drawn: Object.fromEntries(codes.map((c) => [c, p.drawn(c)])),
    look: Object.fromEntries(codes.map((c) => [c, p.look(c)])),
    features: Object.fromEntries(codes.map((c) => [c, p.features(c)])),
    lum: { 'L0.1': p.luminance('L0.1'), 'L5.1': p.luminance('L5.1') },
    mount: p.mount(),
    picks: p.pickTargets().filter((t) => codes.includes(t.code)),
  };
};

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function environment({ visit, verdict, frame, baseline }) {
  const base = baseline.metaPage.fragment; // state=mock&theme=dark&tier=high
  /** @type {any} */ let rest = null;
  const opened = await visit('meta.approve-test', base, async (/** @type {import('playwright').Page} */ page) => { rest = await page.evaluate(read); });
  if (!rest) throw new Error('the test build was not read');
  verdict(opened.clean && CODES.every((c) => rest.modes[c] === 'real') && rest.tier === 'high', `the test build draws ${CODES.join(', ')} for real, on the high tier${opened.clean ? '' : `: ${opened.dirt}`}`);
  const bloomFree = (/** @type {string} */ code) => rest.materials[code].every((/** @type {any} */ m) => !m.onBloomLayer && !m.hasBloomSource);
  verdict(CODES.every(bloomFree), `none of ${CODES.join(', ')} is on the bloom layer (D5: the ground grid, the platform, the halo particles; the packet and the centre are not bloom members)`);
  const lights = CODES.filter((c) => rest.objects[c] > rest.drawables[c].length);
  verdict(lights.length === 0, `no light object in these entries${lights.length ? `; in ${lights.join(', ')}` : ''}`);

  // ---------- L0.1 ----------
  const v = rest.materials['L0.1'];
  verdict(rest.drawables['L0.1'].length === 1 && v.length === 1 && v[0].transparent === false && v[0].depthTest === false && v[0].depthWrite === false && v[0].side === 'back' && v[0].renderOrder === -1000 && rest.look['L0.1'].facts.additionalDrawCalls === 0,
    `L0.1 is one drawable, "${rest.drawables['L0.1'][0]?.name}", an opaque BackSide sphere with no depth test or write at render order ${v[0]?.renderOrder}: no draw call beyond its own (D16)`);
  const catalogued = Y(C.voxelCatalogued), cap = 0.5 * catalogued, lum = rest.lum['L0.1'];
  verdict(lum.p99 <= cap && lum.max <= cap, `AC-8: the ground grid's rendered luminance (p99 ${fix(lum.p99)}, max ${fix(lum.max)}) is at most half the catalogued voxel's colour (${fix(catalogued)} → cap ${fix(cap)})`);
  console.log(`  NOTE  for the lead (AC-8 order): L5.1 drawn alone peaks at p99 ${fix(rest.lum['L5.1']?.p99 ?? NaN)}; the grid at ${fix(lum.p99)}`);
  const voidY = Y(C.spaceVoid);
  const lit = [{ name: '1440 x 900', width: 1440, height: 900 }, { name: '1024 x 768', width: 1024, height: 768 }, { name: '720 x 720', width: 720, height: 720 }];
  for (const view of lit) {
    /** @type {any} */ let seen = null;
    await visit('meta.approve-test', base, async (/** @type {import('playwright').Page} */ page) => { seen = await page.evaluate(() => window.metaPanel.luminance('L0.1')); }, { width: view.width, height: view.height });
    verdict(!!seen && seen.max > voidY * 2 && seen.max <= cap, `at ${view.name} the grid shows over the void (max ${fix(seen?.max ?? NaN)} against the void's ${fix(voidY)}) and stays under the cap`);
  }

  // ---------- L0.4 ----------
  const s = rest.look['L0.4'].facts;
  verdict(s.gapFromS >= 20 && s.gapToS <= 40 && s.gapFromS <= s.gapToS && s.highTierOnly === true, `L0.4: a glide every ${s.gapFromS} to ${s.gapToS} s (D8: 20 to 40), high tier only`);
  const packetShown = async (/** @type {string} */ fragment, /** @type {'reduce' | 'no-preference'} */ reducedMotion) => {
    /** @type {any} */ let shown = null;
    await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
      await page.evaluate(() => /** @type {any} */ (window.metaPanel.probe('L0.4')).start());
      await frame(page);
      await frame(page);
      shown = await page.evaluate(() => window.metaPanel.drawables('L0.4').some((d) => d.visible));
    }, { reducedMotion });
    return shown;
  };
  const high = await packetShown(base, 'no-preference');
  const reduced = await packetShown(base, 'reduce');
  const low = await packetShown(base.replace('tier=high', 'tier=low'), 'no-preference');
  verdict(high === true && reduced === false && low === false, `L0.4: a glide started now shows on the high tier (${high}), and not under reduced motion (${reduced}) or on the low tier (${low})`);

  // ---------- L1.3 ----------
  const allowed = new Set([70, 160, 280, 360, 510]);
  const radii13 = Object.keys(rest.drawn['L1.3'].radii).map(Number);
  verdict(radii13.every((r) => allowed.has(r)) && [160, 280, 360].every((r) => radii13.includes(r)), `L1.3 carries no radial line: its vertices lie only at the band's edges and the guide radii (${radii13.join(', ')})`);
  const fullView = CODES.flatMap((c) => rest.materials[c].filter((/** @type {any} */ m) => m.visible && m.transparent && m.type === 'Mesh' && m.role === 'host' && !/:core$/.test(m.name) && Math.max(...Object.keys(rest.drawn[c].radii).map(Number)) >= 500 && Math.min(...Object.keys(rest.drawn[c].radii).map(Number)) <= 70).map((/** @type {any} */ m) => `${c} ${m.name}`));
  verdict(fullView.length === 1 && fullView[0] === 'L1.3 ambient-glow:platform', `the platform is the only full-view transparent layer of these entries (${fullView.join(', ') || 'none'}); L0.1 is opaque`);

  // ---------- L3.2 ----------
  const h = rest.drawn['L3.2'], counts = Object.entries(h.radii).map(([r, n]) => [Number(r), Number(n)]);
  const total = counts.reduce((sum, [, n]) => sum + n, 0), most = Math.max(...counts.map(([, n]) => n));
  verdict(total >= 1300 && total <= 1500 && counts.every(([r]) => r >= 496 && r <= 546) && most < total * 0.1,
    `L3.2: ${total} points between r 496 and 546 (D8: ~1,400, halos[0] + 4 to halos[1] + 6), the most at one radius ${most} (under 10 %: no line, no dash)`);
  verdict(rest.drawables['L3.2'].length === 1 && rest.drawables['L3.2'][0].type === 'Points' && rest.look['L3.2'].facts.line === false && rest.look['L3.2'].facts.seed === 'orbit-halo',
    `L3.2 is one Points draw of the seeded "orbit-halo" particles (${rest.look['L3.2'].facts.small} small, ${rest.look['L3.2'].facts.mid} mid, ${rest.look['L3.2'].facts.big} big), no satellite`);

  // ---------- L3.3 ----------
  const b = rest.drawn['L3.3'].radii, col = rest.look['L3.3'].colours;
  // the pixel circle (radius 0.66, steps of 0.06) lies between r 60 and 69, inside the ring; the ticks end at 62 and 78
  const inside = Object.keys(b).map(Number).filter((r) => r !== 70 && r !== 78);
  verdict(b[70] > 0 && b[78] === 4 && (b[62] ?? 0) >= 4 && inside.length > 0 && inside.every((r) => r >= 58 && r < 70) && col.ring === C.structureDim && col.pixel === C.pixelLine,
    `L3.3: the ring at r 70 (${b[70]} vertices), four ticks out to 78, the pixel circle inside (r ${Math.min(...inside)} to ${Math.max(...inside)}), in structure.dim ${col.ring} and pixel.line ${col.pixel}`);

  // ---------- L3.4 ----------
  const m = rest.mount, f = rest.features['L3.4'];
  verdict(f.voxels === 35 && m.exists && m.code === 'L3.4' && m.children === 0 && m.world.every((/** @type {number} */ x) => Math.abs(x) < 1e-9) && rest.picks.length === 0,
    `L3.4: ${f.voxels} instanced voxels; the mount point "${m.name}" stays empty at the origin; no pick target in these entries (${rest.picks.length})`);

  // ---------- AC-7 at both viewports and tiers ----------
  for (const [name, fragment, width, height] of [['1440, high', base, 1440, 900], ['1440, low', base.replace('tier=high', 'tier=low'), 1440, 900], ['1024, high', base, 1024, 768], ['1024, low', base.replace('tier=high', 'tier=low'), 1024, 768]]) {
    /** @type {any} */ let feats = null;
    await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
      feats = await page.evaluate((codes) => Object.fromEntries(codes.map((c) => [c, window.metaPanel.features(c)])), CODES);
    }, { width, height });
    const thin = CODES.filter((c) => feats[c]?.lineMinPx !== null && feats[c]?.lineMinPx < 1).map((c) => `${c} line ${fix(feats[c].lineMinPx, 2)}`);
    const small = CODES.filter((c) => c !== 'L0.4' && feats[c]?.voxelMinPx !== null && feats[c]?.voxelMinPx < 2).map((c) => `${c} voxel ${fix(feats[c].voxelMinPx, 2)}`);
    verdict(thin.length === 0 && small.length === 0, `AC-7 at ${name}: no line under 1 device px and no voxel under 2${[...thin, ...small].length ? `; ${[...thin, ...small].join(', ')}` : ''} (L3.4 voxel ${fix(feats['L3.4']?.voxelMinPx ?? NaN, 1)} px)`);
  }

  // ---------- the light page theme ----------
  /** @type {any} */ let light = null;
  await visit('meta.approve-test', base.replace('theme=dark', 'theme=light'), async (/** @type {import('playwright').Page} */ page) => {
    light = await page.evaluate((codes) => Object.fromEntries(codes.map((c) => [c, window.metaPanel.look(c)?.colours])), CODES);
  });
  const differ = CODES.filter((c) => JSON.stringify(light[c]) !== JSON.stringify(rest.look[c].colours));
  verdict(differ.length === 0, `in the light page theme these entries paint the same colours as in the dark (D6)${differ.length ? `; differ: ${differ.join(', ')}` : ''}`);
}
