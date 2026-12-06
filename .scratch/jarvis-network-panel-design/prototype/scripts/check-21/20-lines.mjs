/**
 * The vector lines of the redesign (spec D9, D5, D12 rank 4, D14 "L3 Rings", and "Lines (D9)" under
 * the redesign-specific assertions): L3.1 authority-rings, L3.3 centre-boundary, L3.2 orbit-halos,
 * and L3.4 galaxy-centre, which is kept. On the test build, which draws every asset for real.
 * Measured facts only, read through window.metaPanel: look(code), materials(code), drawn(code),
 * measure(code), fingerprint(code), mount(). Never pixels of a screenshot.
 *
 *   L3.1  the line path; two draws, the lines and their halo, of one geometry; three ring weights
 *         strictly decreasing outward, each inside its D9 range, as the style attribute the shader
 *         draws with holds them (the report's facts are read back from it, by segment role); no halo
 *         on the ticks and grooves; the halo 2 to 4 times the core and
 *         its alpha in 0.06 to 0.2; lavender; depth test on, depth write off; never on the bloom
 *         layer; the r 160 ring's D12 index in its range and above the other two; under a focus
 *         everything at 0.3 of rest; the radii 160, 280 and 360
 *   L3.2, L3.3, L3.4  redrawn from the direction frame by ticket 33 (spec revision 3, D8): held by
 *         scripts/check-21/33-environment.mjs; here only their bloom and their theme colours
 *   all   the same colours whatever the page's theme (D11); the lines keep their width in CSS px at
 *         DPR 2 and are drawn on the low tier, which has no multisampled buffer
 *
 * What check-meta-08 already holds (the plane, the dot counts, the creep, the centre left empty) is
 * not repeated here beyond what a look value could break.
 */
import rings from '../../src/look/assets/l3-authority-rings.ts';
import { emissionOf, inRange, look, luminanceIndex, luminanceLimits, withinLuminance } from '../../src/look/index.ts';

export const title = 'D9 vector lines: authority rings, centre boundary, orbit halos (L3.1 to L3.4)';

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

  // ---------- L3.1 authority-rings ----------
  const r = rest.look['L3.1'];
  if (!r) throw new Error('L3.1 gives no look report');
  const params = rings.params;
  verdict(r.family === 'M03' && r.linePath === 'fat', `L3.1 reports family ${r.family} and the line path '${r.linePath}' (D9: 'fat', or 'basic' with the fallback noted)`);

  const host = r.passes.filter((/** @type {any} */ pass) => pass.role === 'host'), halo = r.passes.filter((/** @type {any} */ pass) => pass.role === 'halo');
  const second = rest.prints['L3.1'].secondPasses;
  verdict(r.passes.length === 2 && host.length === 1 && halo.length === 1 && r.passes[0].role === 'host' && second.length === 1 && second[0].role === 'halo' && second[0].matchesHost && second[0].inPlace,
    `L3.1 is two draws, the lines first and their halo second, and the halo redraws the lines' own geometry in place (D1(2), D18): ${r.passes.map((/** @type {any} */ pass) => `${pass.name} (${pass.role})`).join(', ')}`);

  const widths = [r.facts.coreWidthPx160, r.facts.coreWidthPx280, r.facts.coreWidthPx360];
  verdict(widths.every((w) => typeof w === 'number') && widths[0] > widths[1] && widths[1] > widths[2],
    `the three rings have three distinct core widths, strictly decreasing outward: ${widths.join(' > ')} px at r 160, 280, 360`);
  const rows = [params.ring160, params.ring280, params.ring360];
  verdict(r.facts.rolesUniform === true && r.facts.segments === 3 * 256 * 2 + 36 + 72 + 144,
    `every role (each ring's line, groove and ticks) draws one style for all its segments, over ${r.facts.segments} segments`);
  verdict(rows.every((row, i) => near(row.widthPx.value, widths[i]) && inRange(row.widthPx)) && inRange(params.ticks.widthPx) && inRange(params.groove.widthPx)
    && near(r.facts.tickWidthPx, params.ticks.widthPx.value) && near(r.facts.grooveWidthPx, params.groove.widthPx.value),
  `each width drawn is the look's, inside its D9 range: rings ${rows.map((row) => `${row.widthPx.value} [${row.widthPx.min} to ${row.widthPx.max}]`).join(', ')}; ticks ${r.facts.tickWidthPx} [${params.ticks.widthPx.min} to ${params.ticks.widthPx.max}]; groove ${r.facts.grooveWidthPx} [${params.groove.widthPx.min} to ${params.groove.widthPx.max}]`);
  const alphas = [r.states.authorityRing160, r.states.ring280, r.states.ring360, r.states.ticks, r.states.groove].map((state) => state.alpha);
  verdict(alphas.every((a, i) => i === 0 || a < alphas[i - 1]) && near(alphas[0], 0.85) && near(alphas[1], 0.7) && near(alphas[2], 0.55) && near(alphas[3], 0.45) && near(alphas[4], 0.3),
    `the core alphas are D9's, falling from the inner ring to the groove: ${alphas.join(', ')} (rings 160, 280, 360, ticks, groove)`);

  const scale = r.facts.haloScale;
  const haloAlphas = [r.facts.haloAlpha160, r.facts.haloAlpha280, r.facts.haloAlpha360];
  verdict(near(host[0].lineWidthPx, widths[0]) && near(halo[0].lineWidthPx, widths[0] * scale) && scale >= 2 && scale <= 4,
    `the lines' widest core is ${host[0].lineWidthPx} px and the halo ${halo[0].lineWidthPx} px: ${scale} times the core (D9: 2 to 4)`);
  verdict(haloAlphas.every((a) => a >= 0.06 && a <= 0.2) && haloAlphas[0] > haloAlphas[1] && haloAlphas[1] > haloAlphas[2] && near(halo[0].opacity, haloAlphas[0]) && near(host[0].opacity, alphas[0])
    && rows.every((row, i) => near(row.haloAlpha.value, haloAlphas[i]) && near(row.alpha.value, alphas[i])),
    `the halo's alphas drawn are the look's, lie in 0.06 to 0.2 and fall outward: ${haloAlphas.join(', ')}; the passes draw at most at alpha ${host[0].opacity} (lines) and ${halo[0].opacity} (halo)`);
  verdict(r.facts.tickHaloAlpha === 0 && r.facts.grooveHaloAlpha === 0,
    `the ticks and the grooves draw no halo (D9): the strongest halo alpha among them is ${r.facts.tickHaloAlpha} (ticks) and ${r.facts.grooveHaloAlpha} (grooves)`);

  const lavender = hex('cyberLavender');
  verdict(same(r.colours.core, lavender) && same(r.colours.halo, lavender) && r.peak.colour === 'cyberLavender' && rest.drawn['L3.1'].objects.every((/** @type {any} */ o) => `#${o.uniforms.uColor}` === lavender),
    `the rings are cyberLavender ${lavender}, not ivory (D5, owner decision O2): core ${r.colours.core}, halo ${r.colours.halo}, drawn #${rest.drawn['L3.1'].objects[0].uniforms.uColor}`);
  const emission = emissionOf(params.emission);
  verdict(inRange(params.emission.scale) && near(r.peak.emission, emission) && rest.drawn['L3.1'].objects.every((/** @type {any} */ o) => near(o.uniforms.uEmission, emission)),
    `the emission is the glow level times ${params.emission.scale.value}, inside M03's ${params.emission.scale.min} to ${params.emission.scale.max} (D6): ${r.peak.emission}`);

  for (const code of ['L3.1']) {
    const facts = rest.materials[code];
    verdict(facts.length === 2 && facts.every((/** @type {any} */ m) => m.visible && m.transparent && m.depthTest && !m.depthWrite && m.blending === 'normal' && !m.onBloomLayer && !m.hasBloomSource && m.renderOrder === 0),
      `${code}: both draws are transparent, normal blending, depth test on, depth write off, render order 0, and off the bloom layer (D9): ${facts.map((/** @type {any} */ m) => `${m.name} ${m.type}/${m.material} depth ${m.depthTest}/${m.depthWrite} bloom ${m.onBloomLayer}`).join('; ')}`);
  }
  verdict(CODES.every((code) => rest.materials[code].every((/** @type {any} */ m) => !m.onBloomLayer && !m.hasBloomSource)) && ['L3.1', 'L3.2', 'L3.3'].every((code) => rest.look[code].passes.every((/** @type {any} */ pass) => pass.bloom === 'none')),
    'nothing of L3 is on the bloom layer: every pass of L3.1, L3.2 and L3.3 reports bloom none (D9, D13)');

  // the D12 index: rank 4, the r 160 ring
  const limits = luminanceLimits('authorityRing160');
  const index = r.states.authorityRing160.index;
  const computed = luminanceIndex({ emission, alpha: params.ring160.alpha.value, colour: 'cyberLavender' });
  verdict(near(index, computed) && near(r.peakIndex, computed) && withinLuminance('authorityRing160', index),
    `the r 160 ring's D12 index is ${fix(index)}, inside ${limits.min} to ${limits.max} (rank 4, target ${limits.target}); it is the report's peak at rest (${fix(r.peakIndex)})`);
  const order = [index, r.states.ring280.index, r.states.ring360.index, r.states.ticks.index, r.states.groove.index];
  verdict(order.every((v, i) => i === 0 || v < order[i - 1]) && near(r.facts.index160, order[0]) && near(r.facts.index280, order[1]) && near(r.facts.index360, order[2]),
    `the index falls with authority: r 160 ${fix(order[0])}, r 280 ${fix(order[1])}, r 360 ${fix(order[2])}, ticks ${fix(order[3])}, groove ${fix(order[4])}`);

  const ringRadii = rest.drawn['L3.1'].radii;
  verdict([160, 280, 360].every((radius) => ringRadii[radius] === 256 * 2 * 2) && rest.prints['L3.1'].hash === baseline.metaPage.assets['L3.1'].fingerprint.hash,
    `the rings are at 160, 280 and 360 (${[160, 280, 360].map((radius) => ringRadii[radius]).join(', ')} segment ends each, over the two draws), and the geometry fingerprint is the baseline's`);

  // L3.3, L3.2 and L3.4: redrawn by ticket 33 (spec revision 3, D8); see 33-environment.mjs
  const seenRings = rest.measure['L3.1'];

  // ---------- under a focus: everything at 0.3 of rest ----------
  /** @type {any} */
  let focused = null;
  await visit('meta.approve-test', `${fragment}&focus=T3`, async (/** @type {import('playwright').Page} */ page) => { focused = await read(page); });
  const f = focused.look['L3.1'];
  const share3 = params.focusShare.value;
  verdict(near(share3, 0.3) && near(f.facts.fade, share3) && near(f.peak.alpha, alphas[0] * share3) && near(f.peakIndex, index * share3) && near(f.states.focused.index, index * share3)
    && f.passes.every((/** @type {any} */ pass, /** @type {number} */ i) => near(pass.opacity, r.passes[i].opacity * share3))
    && focused.drawn['L3.1'].objects.every((/** @type {any} */ each) => near(each.uniforms.uOpacity, share3)),
  `with a tier in focus the rings and their halo are at ${f.facts.fade} of rest (D9: 0.3): the r 160 ring's alpha ${fix(f.peak.alpha, 4)}, index ${fix(f.peakIndex)}; the passes ${f.passes.map((/** @type {any} */ pass) => fix(pass.opacity, 4)).join(' and ')}`);
  verdict(focused.measure['L3.1'].max < seenRings.max * 0.6, `measured on screen, the focused rings peak at ${fix(focused.measure['L3.1'].max)} against ${fix(seenRings.max)} at rest`);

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
  const t = twice.look['L3.1'];
  const ratio = twice.measure['L3.1'].coverage / seenRings.coverage;
  verdict(openedTwice.clean && twice.dpr === 2 && twice.drawn['L3.1'].objects.every((/** @type {any} */ each) => each.uniforms.uPixelRatio === 2) && rest.drawn['L3.1'].objects.every((/** @type {any} */ each) => each.uniforms.uPixelRatio === 1)
    && near(t.passes[0].lineWidthPx, host[0].lineWidthPx) && near(t.facts.coreWidthPx360, widths[2]),
  `at DPR 2 the widths are the same CSS px (${t.passes[0].lineWidthPx} px, drawn at pixel ratio ${twice.drawn['L3.1'].objects[0].uniforms.uPixelRatio})`);
  verdict(ratio > 0.7 && ratio < 1.3 && twice.measure['L3.1'].width === 2 * seenRings.width,
    `measured on screen, the rings light the same share of the canvas at DPR 2 as at DPR 1 (${fix(twice.measure['L3.1'].coverage, 4)} against ${fix(seenRings.coverage, 4)}, ratio ${fix(ratio, 2)}): a line keeps its width in CSS px, not in device px`);

  /** @type {any} */
  let low = null;
  const openedLow = await visit('meta.approve-test', `${fragment.replace(/&?tier=\w+/, '')}&tier=low`, async (/** @type {import('playwright').Page} */ page) => { low = await read(page); });
  const lowRatio = low.measure['L3.1'].coverage / seenRings.coverage;
  verdict(openedLow.clean && low.tier === 'low' && low.look['L3.1'].linePath === 'fat' && low.measure['L3.1'].coverage > 0 && low.measure['L3.3'].coverage > 0 && lowRatio > 0.7 && lowRatio < 1.3,
  `on the ${low.tier} tier (no multisampled buffer; ${low.measure['L3.1'].path} path) the same lines are drawn: the rings light ${fix(low.measure['L3.1'].coverage, 4)} of the canvas (ratio ${fix(lowRatio, 2)} to the high tier), and the centre boundary ${fix(low.measure['L3.3'].coverage, 4)}`);
  // which alpha the shader writes on each path: the index is at linear-light alpha; the canvas lifts it by the encoded power
  const powers = (/** @type {any} */ seen) => ['L3.1', 'L3.3'].map((code) => seen.look[code].facts.alphaPowerActive);
  verdict(powers(rest).every((each) => each === 1) && powers(low).every((each) => near(each, rings.params.encodedAlphaPower.value)) && rest.look['L3.1'].facts.indexAlpha === 'linear-light',
    `the alpha power active in the last render is ${powers(rest).join(' / ')} in the composer (high tier) and ${powers(low).join(' / ')} on the canvas (low tier), for L3.1 / L3.3; the indices are at linear-light alpha`);
}
