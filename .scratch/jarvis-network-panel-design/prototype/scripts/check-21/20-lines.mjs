/**
 * The vector lines of the redesign (spec D9, D5, D12 rank 4, D14 "L3 Rings", and "Lines (D9)" under
 * the redesign-specific assertions): L3.3 centre-boundary, L3.2 orbit-halos,
 * and L3.4 galaxy-centre, which is kept. On the test build, which draws every asset for real.
 * Measured facts only, read through window.metaPanel: look(code), materials(code), drawn(code),
 * measure(code), fingerprint(code), mount(). Never pixels of a screenshot.
 *
 *   L3.1  redrawn by ticket 34 as bands of voxel tiles (spec revision 3, D9): no longer a line,
 *         held by check-21/34-structure.mjs
 *   L3.3  a vector line, 1 px, its alpha in 0.35 to 0.65, its halo alpha in 0.06 to 0.2, at radius
 *         70
 *   L3.2  lavender dots at alpha 0.3 to 0.5, 3 % of them sparkling; 360 at 492 and 150 at 540; its
 *         peak, a sparkling dot
 *   L3.4  draws nothing; its mount name and reserved radius
 *   all   the same colours whatever the page's theme (D11); the lines keep their width in CSS px at
 *         DPR 2 and are drawn on the low tier, which has no multisampled buffer
 *
 * What check-meta-08 already holds (the plane, the dot counts, the creep, the centre left empty) is
 * not repeated here beyond what a look value could break.
 */
import boundary from '../../src/look/assets/l3-centre-boundary.ts';
import orbits from '../../src/look/assets/l3-orbit-halos.ts';
import { hash, RADII } from '../../src/layout/index.ts';
import { inRange, look, valueOf } from '../../src/look/index.ts';

export const title = 'D9 vector lines: centre boundary, orbit halos (L3.2 to L3.4; L3.1 is redrawn as tiles and held by 34-structure)';

const CODES = ['L3.1', 'L3.2', 'L3.3', 'L3.4'];
const near = (/** @type {number} */ a, /** @type {number} */ b, eps = 1e-6) => Math.abs(a - b) <= eps;
const hex = (/** @type {string} */ key) => `#${look.colour(look.sceneTheme, key).getHexString()}`;
/** Two hex colours, whatever their case. */
const same = (/** @type {string} */ a, /** @type {string} */ b) => String(a).toLowerCase() === String(b).toLowerCase();
const fix = (/** @type {number} */ n, digits = 3) => Number(n).toFixed(digits);

/** What the page says of the four assets now. */
const read = (/** @type {import('playwright').Page} */ page) => page.evaluate((codes) => {
  const p = window.metaPanel;
  const each = (/** @type {(code: string) => unknown} */ f) => Object.fromEntries(codes.map((code) => [code, f(code)]));
  return {
    tier: p.effects().tier,
    dpr: window.devicePixelRatio,
    look: each((code) => p.look(code)),
    materials: each((code) => p.materials(code)),
    drawn: each((code) => p.drawn(code)),
    prints: each((code) => p.fingerprint(code)),
    measure: each((code) => (code === 'L3.4' ? null : p.measure(code))),
    mount: p.mount(),
  };
}, CODES);

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function lines({ visit, verdict, baseline }) {
  const fragment = baseline.metaPage.fragment;
  /** @type {any} */
  let rest = null;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => { rest = await read(page); });
  if (!rest) throw new Error('the test build was not read');
  verdict(opened.clean, `the test build draws the L3 lines with no console error and no request${opened.clean ? '' : `: ${opened.dirt}`}`);

  // ---------- L3.1 authority-rings: redrawn as voxel tile bands (spec revision 3, D9); held by 34-structure ----------
  const lavender = hex('cyberLavender');

  for (const code of ['L3.3']) {
    const facts = rest.materials[code];
    verdict(facts.length === 2 && facts.every((/** @type {any} */ m) => m.visible && m.transparent && m.depthTest && !m.depthWrite && m.blending === 'normal' && !m.onBloomLayer && !m.hasBloomSource && m.renderOrder === 0),
      `${code}: both draws are transparent, normal blending, depth test on, depth write off, render order 0, and off the bloom layer (D9): ${facts.map((/** @type {any} */ m) => `${m.name} ${m.type}/${m.material} depth ${m.depthTest}/${m.depthWrite} bloom ${m.onBloomLayer}`).join('; ')}`);
  }
  verdict(CODES.every((code) => rest.materials[code].every((/** @type {any} */ m) => !m.onBloomLayer && !m.hasBloomSource)) && ['L3.2', 'L3.3'].every((code) => rest.look[code].passes.every((/** @type {any} */ pass) => pass.bloom === 'none')),
    'nothing of L3 is on the bloom layer: every pass of L3.2 and L3.3 reports bloom none (D9, D13)');

  // ---------- L3.3 centre-boundary ----------
  const c = rest.look['L3.3'];
  if (!c) throw new Error('L3.3 gives no look report');
  const cHost = c.passes.filter((/** @type {any} */ pass) => pass.role === 'host'), cHalo = c.passes.filter((/** @type {any} */ pass) => pass.role === 'halo');
  const cSecond = rest.prints['L3.3'].secondPasses;
  verdict(c.family === 'M03' && c.linePath === 'fat' && c.passes.length === 2 && cHost.length === 1 && cHalo.length === 1 && c.passes[0].role === 'host' && cSecond.length === 1 && cSecond[0].matchesHost && cSecond[0].inPlace,
    `L3.3 reports family ${c.family}, the line path '${c.linePath}', and two draws of one geometry: ${c.passes.map((/** @type {any} */ pass) => `${pass.name} (${pass.role})`).join(', ')}`);
  verdict(near(cHost[0].lineWidthPx, 1) && near(c.facts.coreWidthPx, 1) && c.facts.rolesUniform === true && inRange(boundary.params.alpha) && near(c.peak.alpha, boundary.params.alpha.value) && near(cHost[0].opacity, c.peak.alpha)
    && inRange(boundary.params.haloAlpha) && near(c.facts.haloAlpha, boundary.params.haloAlpha.value) && near(cHalo[0].opacity, c.facts.haloAlpha) && near(cHalo[0].lineWidthPx, boundary.params.haloScale.value) && same(c.colours.core, lavender) && `#${rest.drawn['L3.3'].objects[0].uniforms.uColor}` === lavender,
  `the centre boundary is a ${cHost[0].lineWidthPx} px cyberLavender line at alpha ${c.peak.alpha} (D9: 0.35 to 0.65), with a halo ${cHalo[0].lineWidthPx} px wide at alpha ${cHalo[0].opacity}`);
  const cRadii = rest.drawn['L3.3'].radii;
  verdict(Object.keys(cRadii).length === 1 && cRadii[70] === 256 * 2 * 2 && rest.prints['L3.3'].hash === baseline.metaPage.assets['L3.3'].fingerprint.hash,
    `it lies at exactly the reserved radius 70 (${cRadii[70]} segment ends over the two draws, none elsewhere), and the geometry fingerprint is the baseline's`);
  const seenCentre = rest.measure['L3.3'];

  // ---------- L3.2 orbit-halos ----------
  const o = rest.look['L3.2'];
  if (!o) throw new Error('L3.2 gives no look report');
  const dots = rest.drawn['L3.2'];
  const u = dots.objects[0].uniforms;
  const alpha = valueOf(orbits.params.alpha), share = valueOf(orbits.params.sparkleShare);
  verdict(o.family === 'M03' && same(o.colours.dot, lavender) && `#${u.uColor}` === lavender && o.passes.length === 1 && dots.objects.length === 1,
    `L3.2 reports family ${o.family}; its dots are cyberLavender ${lavender} (D14), in one draw: drawn #${u.uColor}`);
  verdict(inRange(orbits.params.alpha) && near(u.uOpacity, alpha) && near(o.states.rest.alpha, alpha) && near(o.passes[0].opacity, alpha),
    `the dots' alpha is ${u.uOpacity}, inside 0.3 to 0.5 (D14: 0.6 today)`);
  const total = o.facts.dots;
  // the dots that sparkle at a share: those whose seeded hash (the factory's, by orbit and index) is at or above 1 - share
  const sparklingAt = (/** @type {number} */ at) => [360, 150].reduce((sum, n, k) => sum + Array.from({ length: n }, (_, i) => hash(`halo:${k}:${i}`)).filter((h) => h >= 1 - at).length, 0);
  const expected = sparklingAt(share), v1Count = sparklingAt(0.06);
  verdict(RADII.halos.length === 2 && near(u.uSparkFrom, 1 - share) && near(share, 0.03) && o.facts.sparkling === expected && expected > 0 && expected < v1Count,
    `3 % of the dots sparkle (D14: 6 % today): the shader lights a dot whose seeded hash is at or above ${u.uSparkFrom}, which is ${o.facts.sparkling} of the ${total} dots, as the seeded hash gives at 3 % (${expected}; ${v1Count} at v1's 6 %)`);
  verdict(dots.radii[492] === 360 && dots.radii[540] === 150 && total === 510 && u.uSize === orbits.params.dotPx.value && rest.prints['L3.2'].hash === baseline.metaPage.assets['L3.2'].fingerprint.hash,
    `the dot counts and radii are unchanged: ${dots.radii[492]} at 492, ${dots.radii[540]} at 540, ${u.uSize} px each, and the geometry fingerprint is the baseline's`);
  verdict(near(o.peakIndex, o.states.sparkle.index) && o.states.rest.index < o.states.sparkle.index,
    `the dots' peak on the high tier is a sparkling dot (index ${fix(o.peakIndex)}; a dot at rest ${fix(o.states.rest.index)})`);

  // ---------- L3.4 galaxy-centre: kept ----------
  const mount = rest.mount;
  verdict(rest.drawn['L3.4'].objects.length === 0 && Object.keys(rest.drawn['L3.4'].radii).length === 0 && rest.materials['L3.4'].length === 0 && rest.prints['L3.4'].parts.length === 0
    && rest.prints['L3.4'].hash === baseline.metaPage.assets['L3.4'].fingerprint.hash,
  'L3.4 draws nothing: no drawable, no vertex, no material, and the baseline\'s (empty) fingerprint');
  verdict(mount.exists && mount.name === 'galaxy-centre-mount' && mount.code === 'L3.4' && mount.children === 0 && near(mount.reservedRadius, mount.expectedRadius, 1e-12) && near(mount.reservedRadius, 0.7, 1e-12),
    `its mount is "${mount.name}" of ${mount.code}, empty, with the reserved radius ${mount.reservedRadius} world units (70 layout units)`);

  // ---------- the page's light theme: the scene keeps its colours (D11) ----------
  /** @type {any} */
  let light = null;
  await visit('meta.approve-test', `${fragment.replace(/&?theme=\w+/, '')}&theme=light`, async (/** @type {import('playwright').Page} */ page) => {
    light = { ...(await read(page)), page: await page.evaluate(() => document.documentElement.dataset.theme) };
  });
  verdict(light.page === 'light' && ['L3.1', 'L3.2', 'L3.3'].every((code) => JSON.stringify(light.look[code].colours) === JSON.stringify(rest.look[code].colours) && near(light.look[code].peakIndex, rest.look[code].peakIndex)),
    `in the ${light.page} page theme the L3 colours and indices equal the dark page's (D11): ${['L3.1', 'L3.2', 'L3.3'].map((code) => `${code} ${Object.values(light.look[code].colours)[0]}`).join(', ')}`);

  // ---------- DPR 2, and the low tier ----------
  /** @type {any} */
  let twice = null;
  const openedTwice = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => { twice = await read(page); }, { scale: 2 });
  const ratio = twice.measure['L3.3'].coverage / seenCentre.coverage;
  verdict(openedTwice.clean && twice.dpr === 2 && twice.drawn['L3.3'].objects.every((/** @type {any} */ each) => each.uniforms.uPixelRatio === 2) && ratio > 0.7 && ratio < 1.3 && twice.measure['L3.3'].width === 2 * seenCentre.width,
    `at DPR 2 the centre boundary keeps its CSS px width (drawn at pixel ratio ${twice.drawn['L3.3'].objects[0]?.uniforms.uPixelRatio}) and lights the same share of the canvas (${fix(twice.measure['L3.3'].coverage, 4)} against ${fix(seenCentre.coverage, 4)}, ratio ${fix(ratio, 2)})`);

  /** @type {any} */
  let low = null;
  const openedLow = await visit('meta.approve-test', `${fragment.replace(/&?tier=\w+/, '')}&tier=low`, async (/** @type {import('playwright').Page} */ page) => { low = await read(page); });
  const lowRatio = low.measure['L3.3'].coverage / seenCentre.coverage;
  verdict(openedLow.clean && low.tier === 'low' && low.look['L3.3'].linePath === 'fat' && low.measure['L3.3'].coverage > 0 && lowRatio > 0.7 && lowRatio < 1.3,
    `on the ${low.tier} tier (no multisampled buffer; ${low.measure['L3.3'].path} path) the same line is drawn: the centre boundary lights ${fix(low.measure['L3.3'].coverage, 4)} of the canvas (ratio ${fix(lowRatio, 2)})`);
  // which alpha the shader writes on each path: the index is at linear-light alpha; the canvas lifts it by the encoded power
  const powers = (/** @type {any} */ seen) => ['L3.3'].map((code) => seen.look[code].facts.alphaPowerActive);
  verdict(powers(rest).every((each) => each === 1) && powers(low).every((each) => near(each, boundary.params.encodedAlphaPower.value)) && rest.look['L3.3'].facts.indexAlpha === 'linear-light',
    `the alpha power active in the last render is ${powers(rest).join(' / ')} in the composer (high tier) and ${powers(low).join(' / ')} on the canvas (low tier), for L3.3; the indices are at linear-light alpha`);
}
