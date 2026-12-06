/**
 * The tool star and its standing statuses (L5.1, L6.1 to L6.5) after the redesign: spec D12 (the
 * luminance hierarchy, whose reference is the implemented star's edge), D6 row M05, and the "Accept"
 * cells of D14's rows L5.1 and L6.1 to L6.5 that check-meta-10 does not already hold. Read on the
 * test build through window.metaPanel (look, materials, drawn, formOf, measure), never from pixels.
 *
 *   look reports    all six entries report; family M05 (L6.2 also M06); no second pass
 *   L5.1            one instanced mesh, on the bloom layer whole, blending and depth as today; the
 *                   edge a line of constant screen width inside D14's range; the implemented face's
 *                   own alpha inside D14's range, below the edge's
 *   D12             implemented and raised are 1.00, the reference; catalogued, faint and retired
 *                   each inside its range; a focused (or hovered) star inside rank 1's range; the
 *                   forms table's order and its grounded values (faint 0.4 and 0.45) kept
 *   L6.2            the pillar: additive, on the bloom layer, its alpha factor inside D14's range
 *   L6.5            the strike off the bloom layer; the crystal's edge emission as D12 needs it
 *   on screen       drawn alone, the brightest star pixel is the reference edge as the display shows
 *                   it (toolGreenEdge at the neon level, clipped), so a change to the shader body of
 *                   the reference product fails here and not only in the report
 *   D11             the same colours when the page is in the light theme
 *
 * The indices come from the look core's one function (src/look/report.ts), as the factory states
 * them in its report's `states`, by D12 row id.
 */
import { luminanceLimits, luminanceRow, withinLuminance } from '../../src/look/report.ts';
import { valueOf } from '../../src/look/param.ts';
import { PALETTE } from '../../src/look/palette.ts';
import { srgbDecode, srgbEncode } from '../../src/fingerprint.ts';
import starLook from '../../src/look/assets/l5-tool-star.ts';
import implementedLook from '../../src/look/assets/l6-implemented.ts';
import raisedLook from '../../src/look/assets/l6-raised.ts';
import retiredLook from '../../src/look/assets/l6-retired.ts';
import { PENDING } from './00-coherence.mjs';

export const title = 'Tool stars and their standing statuses (L5.1, L6.1 to L6.5): D12, D14';

const CODES = ['L5.1', 'L6.1', 'L6.2', 'L6.3', 'L6.4', 'L6.5'];
const fix = (/** @type {number} */ x, n = 3) => Number(x).toFixed(n);
const near = (/** @type {number} */ a, /** @type {number} */ b, eps = 1e-6) => Math.abs(a - b) <= eps;
const inside = (/** @type {{ min: number, max: number }} */ range, /** @type {number} */ x) => x >= range.min - 1e-9 && x <= range.max + 1e-9;

/** Everything read on one load, in the page. */
const read = (/** @type {string[]} */ codes) => {
  const h = window.metaPanel;
  const tools = h.free().elements.filter((/** @type {any} */ e) => e.kind === 'tool');
  const forms = tools.map((/** @type {any} */ e) => h.formOf('L5.1', e.id));
  const first = (/** @type {number} */ status) => forms.find((/** @type {any} */ f) => f && f.status === status) ?? null;
  return {
    tier: h.effects().tier,
    dpr: window.devicePixelRatio,
    looks: Object.fromEntries(codes.map((code) => [code, h.look(code)])),
    materials: Object.fromEntries(codes.map((code) => [code, h.materials(code)])),
    drawn: Object.fromEntries(codes.map((code) => [code, h.drawn(code)])),
    form: { implemented: first(1), faint: first(0), retired: first(2) },
    tools: tools.length,
    onScreen: { star: h.measure('L5.1'), strike: h.measure('L6.5') },
  };
};

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function stars({ visit, verdict, baseline }) {
  // ticket 36 redrew L5.1 and L6.1 to L6.5 as kit voxels (spec revision 3, D10): 36-voxel-tools.mjs holds them now
  if (!PENDING.has(36)) { console.log('  NOTE  superseded by 36-voxel-tools.mjs: the revision 2 star rows (D12, D14) no longer describe these entries'); return; }
  /** @type {any} */
  let dark = null;
  /** @type {any} */
  let light = null;
  /** @type {any} */
  let dense = null;
  const fragment = baseline.metaPage.fragment;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => { dark = await page.evaluate(read, CODES); });
  if (!dark) throw new Error('the test build was not read');
  await visit('meta.approve-test', fragment.replace('theme=dark', 'theme=light'), async (/** @type {import('playwright').Page} */ page) => { light = await page.evaluate(read, CODES); });
  await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => { dense = await page.evaluate(read, CODES); }, { scale: 2 });

  // ---- the look reports ----
  const { looks, materials } = dark;
  const silent = CODES.filter((code) => !looks[code]);
  verdict(opened.clean && dark.tier === 'high' && silent.length === 0, `all six entries give a look report${silent.length ? `; none from ${silent.join(', ')}` : ''}${opened.clean ? '' : `: ${opened.dirt}`}`);
  if (silent.length) return;
  verdict(CODES.every((code) => looks[code].family === 'M05') && looks['L6.2'].alsoFamily === 'M06' && CODES.filter((code) => code !== 'L6.2').every((code) => looks[code].alsoFamily === undefined),
    'family M05 for all six, and M06 beside it for the L6.2 pillar (D14)');
  const passes = CODES.flatMap((code) => looks[code].passes.map((/** @type {any} */ pass) => ({ code, ...pass })));
  verdict(passes.every((pass) => pass.role === 'host') && CODES.every((code) => materials[code].every((/** @type {any} */ each) => each.role === 'host')),
    `no second pass: ${passes.map((pass) => `${pass.code} ${pass.name}`).join(', ')} are all hosts (D1)`);
  verdict(['L6.1', 'L6.3', 'L6.4'].every((code) => looks[code].passes.length === 0 && looks[code].facts.sharedWith === 'L5.1'),
    'L6.1, L6.3 and L6.4 report as instance states of the L5.1 shader, with no pass of their own');

  // ---- L5.1: the one instanced mesh ----
  const star = looks['L5.1'], starPass = star.passes[0], starFacts = materials['L5.1'];
  verdict(star.passes.length === 1 && starFacts.length === 1 && starFacts[0].type === 'InstancedMesh' && star.facts.instances === dark.tools && dark.tools >= 800,
    `L5.1 is one instanced mesh of ${star.facts.instances} stars (D14 "Instanced, 1 mesh")`);
  verdict(starPass.bloom === 'all' && starPass.blending === 'normal' && starPass.transparent && starPass.depthTest && starPass.depthWrite && starPass.side === 'front' && starPass.renderOrder === 0,
    `it blooms whole, with blending, depth and order as today (${starPass.blending}, depth test ${starPass.depthTest}, depth write ${starPass.depthWrite}, order ${starPass.renderOrder}) (D6 M05)`);
  const width = starLook.params.edgeWidthPx, uniforms = dark.drawn['L5.1'].objects[0].uniforms, uniforms2 = dense.drawn['L5.1'].objects[0].uniforms;
  // the factory records what each kind of target was last drawn with: a frame-sized one (share 1,
  // the frame and the hook's plain render) and a smaller one (the half-size bloom source), apart
  const f1 = star.facts, f2 = dense.looks['L5.1'].facts;
  const frameOk = (/** @type {any} */ f, /** @type {number} */ dpr) => typeof f.edgePxFrame === 'number' && near(f.edgePxFrame, valueOf(width) * dpr, 1e-6) && f.pixelRatioFrame === dpr;
  const reducedOk = (/** @type {any} */ f, /** @type {number} */ dpr) => f.edgePxReduced === undefined || (f.shareReduced < 1 && near(f.edgePxReduced, valueOf(width) * dpr * f.shareReduced, 1e-6));
  verdict(inside(width, starPass.lineWidthPx) && starPass.lineWidthPx === valueOf(width) && dense.dpr === 2 && frameOk(f1, dark.dpr) && frameOk(f2, 2) && reducedOk(f1, dark.dpr) && reducedOk(f2, 2),
    `its edge is a line ${starPass.lineWidthPx} CSS px wide on screen (D14: ${width.min} to ${width.max}): the frame is drawn at ${fix(f1.edgePxFrame, 2)} px at DPR ${dark.dpr} and ${fix(f2.edgePxFrame, 2)} px at DPR 2 (share 1); the bloom source at ${f1.edgePxReduced === undefined ? 'none' : `${fix(f1.edgePxReduced, 2)} px (share ${fix(f1.shareReduced, 2)})`}`);
  verdict(typeof star.facts.edgeWidthIs === 'string' && star.facts.edgeWidthIs.startsWith('maximum'), `the report says lineWidthPx is the line's maximum, narrowed on small stars (${star.facts.edgeWidthIs})`);
  const face = implementedLook.params.faceAlpha.proposed;
  // read from the material: the uniforms the shader draws with, and the report must say the same
  verdict(inside(face, uniforms.uFaceAlphaImplemented) && uniforms.uFaceAlphaImplemented === star.facts.faceAlpha && uniforms.uFaceAlphaImplemented < starPass.opacity && starPass.opacity === 1
    && uniforms.uFaceAlphaCatalogued === 1 && uniforms.uFaceAlphaRetired === 1 && star.facts.faceAlphaCatalogued === 1 && star.facts.faceAlphaRetired === 1,
    `an implemented face has its own alpha ${uniforms.uFaceAlphaImplemented} in the shader (D14: ${face.min} to ${face.max}), as reported, below its edge's ${starPass.opacity}; the catalogued and retired faces stay at ${uniforms.uFaceAlphaCatalogued} and ${uniforms.uFaceAlphaRetired}`);
  const boost = starLook.params.focusBoost.proposed;
  verdict(typeof uniforms.uFocusBoost === 'number' && near(1 + uniforms.uFocusBoost, star.facts.focusBoost, 1e-9) && inside(boost, 1 + uniforms.uFocusBoost) && near(star.states.focusedMark.emission, 3 * (1 + uniforms.uFocusBoost), 1e-9),
    `a hovered, focused or legend-highlighted edge is x${fix(1 + uniforms.uFocusBoost, 2)} in the shader (D12 rank 1 over the reference: ${boost.min} to ${boost.max}), and the report's focused mark is that edge`);
  const feather = starLook.params.edgeFeatherPx, reach = starLook.params.edgeReachShare;
  const floor = starLook.params.edgeFeatherFloorPx, fillGain = starLook.params.smallFillGain, tint = implementedLook.params.faceTint.proposed;
  verdict(inside(floor, uniforms.uFeatherFloorPx) && uniforms.uFeatherFloorPx === star.facts.edgeFeatherFloorPx && inside(fillGain, star.facts.smallFillGain) && inside(tint, star.facts.faceTint),
    `a small star's line keeps a feather of at least ${uniforms.uFeatherFloorPx} px (${floor.min} to ${floor.max}), an implemented one fills by x${star.facts.smallFillGain} (${fillGain.min} to ${fillGain.max}); the face is tinted ${star.facts.faceTint} toward the edge (${tint.min} to ${tint.max})`);
  const scaleOf = (/** @type {any} */ u) => u.uEdgePx / valueOf(width);
  verdict(near(uniforms.uFeatherPx, valueOf(feather) * scaleOf(uniforms), 1e-3) && near(uniforms2.uFeatherPx, valueOf(feather) * scaleOf(uniforms2), 1e-3) && inside(feather, star.facts.edgeFeatherPx)
    && inside(reach, uniforms.uReachShare) && uniforms.uReachShare === star.facts.edgeReachShare,
    `the edge's feather scales with it (${fix(uniforms.uFeatherPx, 2)} px at DPR ${dark.dpr}, ${fix(uniforms2.uFeatherPx, 2)} at DPR 2: ${star.facts.edgeFeatherPx} CSS px), and its reach is held to ${uniforms.uReachShare} of the star's facet inradius`);
  const edgeOn = starLook.params.edgeOn;
  verdict(inside(edgeOn, star.facts.edgeOn) && uniforms.uEdgeOn === star.facts.edgeOn, `the edge-on boost is ${star.facts.edgeOn} (D6 M05: ${edgeOn.min} to ${edgeOn.max})`);
  verdict(typeof uniforms.uDetail === 'number' && uniforms.uNeon === 3 && uniforms.uGlow === 1.25, `the shader keeps uDetail, the neon edge level (${uniforms.uNeon}) and the glow core level (${uniforms.uGlow}) (D14 L6.1 "Glow core kept")`);

  // ---- D12: the indices ----
  const states = star.states;
  const index = (/** @type {string} */ row) => states[row].index;
  verdict(near(index('implementedStar'), 1, 1e-12) && near(index('raisedStar'), 1, 1e-12) && states.implementedStar.colour === 'toolGreenEdge' && states.implementedStar.emission === 3 && states.implementedStar.alpha === 1,
    `the implemented and the raised star's edge is the reference: toolGreenEdge at emission ${states.implementedStar.emission}, alpha ${states.implementedStar.alpha}, index ${fix(index('implementedStar'))} (D12 rank 2)`);
  for (const row of ['cataloguedStar', 'faintStar', 'retiredStar', 'focusedMark']) {
    const { min, max, target } = luminanceLimits(row);
    verdict(withinLuminance(row, index(row)), `${luminanceRow(row).mark}: index ${fix(index(row))}, inside ${min} to ${max} (target ${target}; emission ${fix(states[row].emission)}, alpha ${states[row].alpha}, ${states[row].colour})`);
  }
  verdict(index('focusedMark') > 1 && index('implementedStar') > index('cataloguedStar') && index('implementedStar') > index('retiredStar') && index('cataloguedStar') > index('faintStar') && index('retiredStar') > index('faintStar'),
    'the order holds: focused above implemented, implemented above catalogued and retired, both above faint (D12)');
  const peaks = { 'L5.1': 'implementedStar', 'L6.1': 'implementedStar', 'L6.2': 'raisedStar', 'L6.3': 'cataloguedStar', 'L6.4': 'faintStar', 'L6.5': 'retiredStar' };
  const own = CODES.filter((code) => looks[code].facts.entry === code);
  verdict(CODES.every((code) => JSON.stringify(looks[code].states) === JSON.stringify(states)) && own.every((code) => near(looks[code].peakIndex, index(peaks[/** @type {keyof typeof peaks} */ (code)]), 1e-12)),
    `every entry reports the same states; the peak is the entry's own D12 mark for ${own.join(', ') || 'none'}${own.length < CODES.length ? ` (${CODES.filter((code) => !own.includes(code)).join(', ')} are not told which entry they are, and report the implemented star: see the states)` : ''}`);

  // ---- the forms table, as drawn ----
  const { implemented: fi, faint: ff, retired: fr } = dark.form;
  verdict(fi.edge === 1 && fi.opacity === 1 && near(ff.opacity, 0.4) && near(ff.scale, 0.45) && near(fr.scale, 0.75) && fr.opacity === 1,
    `drawn forms keep their grounded values: implemented edge ${fi.edge} opacity ${fi.opacity}; faint opacity ${fix(ff.opacity, 2)} scale ${fix(ff.scale, 2)}; retired scale ${fix(fr.scale, 2)}`);
  verdict(fi.edge > fr.edge && fr.edge > ff.edge && fi.scale > fr.scale && fr.scale > ff.scale && fr.split > 0 && fi.split === 0 && ff.split === 0 && fr.strike && !fi.strike && !ff.strike && fi.pillar && !fr.pillar && !ff.pillar,
    `the forms table keeps its order: edge ${fi.edge} > ${fix(fr.edge, 2)} > ${fix(ff.edge, 2)}, scale 1 > ${fix(fr.scale, 2)} > ${fix(ff.scale, 2)}; only retired is split and struck, only implemented stands on a pillar (D2 "Semantics")`);
  const retiredEdge = retiredLook.params.edge.proposed;
  verdict(near(index('faintStar'), ff.edge * ff.opacity, 1e-6) && near(fr.edge, valueOf(retiredLook.params.edge)) && inside(retiredEdge, fr.edge) && near(star.facts.retiredEdgeEmission, 1.4 * fr.edge),
    `the report states what is drawn: faint index = edge ${fix(ff.edge, 2)} x opacity ${fix(ff.opacity, 2)}; retired edge ${fix(fr.edge, 2)} x the shader's 1.4 = emission ${fix(star.facts.retiredEdgeEmission)}`);

  // ---- L6.2: the pillar ----
  const pillar = looks['L6.2'].passes[0], alpha = raisedLook.params.pillarAlpha.proposed, pillarUniforms = dark.drawn['L6.2'].objects[0].uniforms;
  verdict(looks['L6.2'].passes.length === 1 && pillar.name === 'tool-star:pillars' && pillar.blending === 'additive' && !pillar.depthWrite && pillar.bloom === 'all',
    `L6.2 draws the pillars in one mesh: additive, no depth write, on the bloom layer, as today`);
  verdict(inside(alpha, pillarUniforms.uAlpha) && pillarUniforms.uAlpha === looks['L6.2'].facts.pillarAlpha && near(pillar.opacity, 0.95 * pillarUniforms.uAlpha) && pillarUniforms.uGlow === 1.25,
    `the pillar's alpha is x${pillarUniforms.uAlpha} of today's (D14: ${alpha.min} to ${alpha.max}), ${fix(pillar.opacity)} at its foot, at the glow level`);
  verdict(index('pillar') < index('implementedStar'), `the pillar (index ${fix(index('pillar'))}) stays below the star it carries`);

  // ---- L6.5: the strike ----
  const strike = looks['L6.5'].passes[0], strikeFacts = materials['L6.5'][0];
  verdict(looks['L6.5'].passes.length === 1 && strike.name === 'tool-star:strikes' && strike.bloom === 'none' && strikeFacts.onBloomLayer === false && !strikeFacts.hasBloomSource,
    'the strike stays off the bloom layer (D14 L6.5)');
  verdict(looks['L6.5'].colours.strike === looks['L5.1'].colours.strike && states.strike.colour === 'statusRetiredStrike' && dark.drawn['L6.5'].objects[0].colour === states.strike.hex.replace('#', '').toLowerCase(),
    `the strike keeps its colour, statusRetiredStrike ${states.strike.hex} (D14 L6.5)`);

  // ---- on screen ----
  const seen = dark.onScreen.star;
  verdict(seen.max > 0.5 && seen.coverage > 0, `drawn alone, the stars reach a display luminance of ${fix(seen.max)} over black (${fix(seen.coverage * 100, 2)}% of the frame lit): still bright points`);
  // the reference as the display shows it: toolGreenEdge in linear light at the neon level, each
  // channel clipped to 1 and stored as 8-bit sRGB, as displayLuminance reads it. Clipping hides a
  // change above about 0.85 of the reference emission; anything below that fails here
  const hex = PALETTE.dark[/** @type {'toolGreenEdge'} */ (states.implementedStar.colour)];
  const shown = [1, 3, 5].map((at) => {
    const linear = Math.min(1, srgbDecode(parseInt(hex.slice(at, at + 2), 16) / 255) * states.implementedStar.emission);
    return srgbDecode(Math.round(srgbEncode(linear) * 255) / 255);
  });
  const expected = 0.2126 * shown[0] + 0.7152 * shown[1] + 0.0722 * shown[2];
  verdict(Math.abs(seen.max - expected) <= 0.015 && Math.abs(dense.onScreen.star.max - expected) <= 0.015,
    `the brightest star pixel is the reference edge: display luminance ${fix(seen.max)} at DPR ${dark.dpr} and ${fix(dense.onScreen.star.max)} at DPR 2, expected ${fix(expected)} (${hex} x ${states.implementedStar.emission}, clipped), within 0.015`);

  // ---- D11: the page's light theme ----
  const same = CODES.filter((code) => JSON.stringify(light.looks[code]?.colours) === JSON.stringify(looks[code].colours) && JSON.stringify(light.looks[code]?.states) === JSON.stringify(looks[code].states));
  verdict(same.length === CODES.length, `with the page in the light theme, ${same.length} of ${CODES.length} entries report the dark theme's colours and indices (D11)`);
}
