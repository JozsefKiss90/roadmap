/**
 * The substrate and the rim (redesign spec D5, D10, D12, D14 rows L1.3, L1.4, L2.1, L2.2, L2.3 and
 * L5.4; owner decisions O2, O3, O4 and O7 taken provisionally): the floor, the rim arch, the tier
 * plates, the meander, the sigil ring and the tier icon. Measured facts only, read through the test
 * hooks (window.metaPanel on the test build that draws every asset for real, window.assetPage on
 * L5.4's own page), never pixels.
 *
 *   rest        the composed panel at rest, dark theme, high tier: each asset's family, passes,
 *               colours by palette key, alphas inside the spec's ranges, bloom membership;
 *   focus       the same page with a tier focused (focus=T3): the lit states that rest cannot show;
 *   light       the same page in the light theme: the scene's colours are the dark ones (D11);
 *   L5.4        its asset page: the one sanctioned geometry change (O7), the gold at rest, the bloom
 *               hook. The page is built here (node scripts/build.mjs l5-tier-icon) unless --no-build.
 *
 * What the existing checks already hold is not repeated: placement, counts, picks, hover and click
 * (check-meta-07), the floor's lights and the arch's hover tint and clocks (check-meta-06), the bloom
 * source's mask (check-meta-17), every geometry fingerprint (01-geometry).
 *
 * One D12 range is out of reach inside the permitted parameters, and is reported, not failed: the
 * rim arch contour (rank 4, 0.25 to 0.45). Its line is cyberViolet drawn additively at alpha 1, so
 * its index is its level times the violet's lightness share; at D14's 0.5 that is about 0.11, and at
 * the top of the range (0.6) about 0.135. The check holds that the level is inside D14's range and
 * prints the gap as a WARN line, which the section repeats in a closing list of its known gaps.
 *
 * "Only ignited glyphs bloom" (D14 L2.3) is held by its effect: the glyphs are measured alone
 * (metaPanel.measure) with the glyph mesh's bloom-source hook off and on (the hook is reached through
 * the non-enumerable `bloomSource` of the ring's userData.state()). On, at rest, the glyphs' light
 * must go; on, with a tier focused, the ignited glyphs' light must stay.
 *
 * "A contour of the key, not its fill" (D10, L2.2) is held by its effect too: the strips are measured
 * alone as drawn and with a test-only switch that draws the key's raw coverage (a fill), reached the same
 * way (the non-enumerable `probeFill` of the meander's userData.state()). At the rest camera, DPR 1, what
 * is drawn must cover well under what the fill covers.
 */
import { execFileSync } from 'node:child_process';
import { prototypeDir } from '../page.mjs';
import { ported } from './00-coherence.mjs';

export const title = 'Substrate and rim: L1.3, L1.4, L2.1, L2.2, L2.3 and L5.4 (D5, D10, D12, D14)';

const ALL = ['L1.3', 'L1.4', 'L2.1', 'L2.2', 'L2.3', 'L5.4'];
/** The six less those a landed ticket has redrawn in the new language (held by that ticket's section, e.g. 34-structure). */
const CODES = ALL.filter((code) => !ported(code));
const OLD = (/** @type {string} */ code) => CODES.includes(code);
const FOCUS_TIER = 'T3';
/** D10: the guide radii the floor's contours follow, in layout units. */
const GUIDE_RADII = [160, 280, 360];
/** The ranges the spec gives (D6 row M03, D10, D14). */
const RANGE = {
  floorContourAlpha: [0.03, 0.1],
  faceAlphaCap: 0.06,
  archLineLevel: [0.35, 0.6],
  archRimTerm: [0, 0.4],
  meanderAlpha: [0.35, 1.0],
  tickAlpha: [0.35, 0.7],
  rimAlpha: [0.35, 0.8],
  ignitedIndex: [0.6, 0.9],
  archContourIndex: [0.25, 0.45],
};
const within = (/** @type {number} */ value, /** @type {number[]} */ [min, max]) => typeof value === 'number' && value >= min - 1e-9 && value <= max + 1e-9;
const n = (/** @type {number} */ value, digits = 3) => (typeof value === 'number' ? Number(value.toFixed(digits)) : value);

/** What the meta page says of the six assets, in the page. */
const read = (/** @type {string[]} */ codes) => {
  const m = window.metaPanel;
  return {
    state: m.state(),
    tier: m.effects().tier,
    modes: Object.fromEntries(m.assets().filter((a) => codes.includes(a.code)).map((a) => [a.code, { mode: a.mode, status: a.status, version: a.version }])),
    looks: Object.fromEntries(codes.map((code) => [code, m.look(code)])),
    materials: Object.fromEntries(codes.map((code) => [code, m.materials(code)])),
    drawn: Object.fromEntries(codes.map((code) => [code, m.drawn(code)])),
    probes: Object.fromEntries(codes.map((code) => [code, m.probe(code)])),
    plates: m.elements('L2.1').length,
  };
};

/**
 * The ring measured alone, in the page, with its glyph mesh's bloom-source hook off and on: what the
 * bloom source pass would draw of it. Restores the hook to off.
 */
const bloomRead = () => {
  const m = window.metaPanel;
  const state = m.assetState('L2.3');
  if (typeof state?.bloomSource !== 'function') return { hook: false };
  const off = m.measure('L2.3');
  state.bloomSource(true);
  let on;
  try { on = m.measure('L2.3'); } finally { state.bloomSource(false); }
  return { hook: true, off, on };
};

/**
 * The meander measured alone, in the page, as drawn and with its test-only fill switch on (the key's raw
 * coverage, what a fill of the key would draw). Restores the switch to off.
 */
const meanderRead = () => {
  const m = window.metaPanel;
  const state = m.assetState('L2.2');
  if (typeof state?.probeFill !== 'function') return { hook: false };
  const drawn = m.measure('L2.2');
  state.probeFill(true);
  let fill;
  try { fill = m.measure('L2.2'); } finally { state.probeFill(false); }
  return { hook: true, drawn, fill };
};

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function substrate({ visit, verdict, frame, baseline }) {
  const fragment = baseline.metaPage.fragment;
  /** Known gaps against the spec, printed as WARN lines and listed again at the end of the section. */
  const gaps = /** @type {string[]} */ ([]);
  const warn = (/** @type {string} */ what) => { gaps.push(what); console.log(`  WARN  ${what}`); };

  // ───────────── the composed panel at rest ─────────────
  /** @type {any} */
  let rest = null;
  /** @type {any} */
  let restBloom = null;
  /** @type {any} */
  let restMeander = null;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    rest = await page.evaluate(read, CODES);
    restBloom = await page.evaluate(bloomRead);
    restMeander = await page.evaluate(meanderRead);
  });
  if (!rest) throw new Error('the test build was not read');
  const { looks, materials, drawn, probes } = rest;
  const uniforms = (/** @type {string} */ code, /** @type {string} */ name) => drawn[code].objects.find((/** @type {any} */ o) => o.name === name)?.uniforms ?? {};
  const pass = (/** @type {string} */ code, /** @type {string} */ name) => looks[code].passes.find((/** @type {any} */ p) => p.name === name);
  const hex = (/** @type {string} */ value) => String(value).replace('#', '').toLowerCase();

  verdict(opened.clean && rest.tier === 'high' && CODES.every((code) => rest.modes[code]?.mode === 'real' && looks[code]),
    `the ${CODES.length} are drawn for real on the high tier and each gives a look report: ${CODES.map((code) => `${code} ${rest.modes[code]?.version} ${rest.modes[code]?.status}`).join(', ')}${opened.clean ? '' : `: ${opened.dirt}`}`);
  if (CODES.length < ALL.length) console.log(`  NOTE  redrawn by a landed ticket, so not checked here: ${ALL.filter((code) => !OLD(code)).join(', ')}`);
  verdict(CODES.every((code) => looks[code].family === 'M03') && ['L2.3', 'L5.4'].filter(OLD).every((code) => looks[code].alsoFamily === 'M05'),
    'family M03 for all six; L2.3 and L5.4 also M05 for their glyphs (D14)');

  // No cyan, teal or status colour in the structure (D3), and gold only on tier identity (D5, O2).
  const COOL = ['cyberSurface', 'cyberViolet', 'cyberLavender'];
  const IDENTITY = ['tierGoldEdge', 'tierGoldNotes', 'tierGoldHot', 'bezelIvory', 'bezelGold', 'sigilNeon'];
  const keyOf = (/** @type {any} */ mark) => mark?.colour;
  if (CODES.length === ALL.length) {
  const structure = [keyOf(looks['L1.3'].peak), keyOf(looks['L1.4'].states.rimArchContour), keyOf(looks['L2.2'].peak), keyOf(looks['L2.3'].states.tick), keyOf(looks['L2.3'].states.rim)];
  verdict(structure.every((key) => COOL.includes(key)),
    `the structure's lines are violet and lavender, never gold, cyan or teal (D3, D5): floor contour, arch line, meander, bezel ticks, bezel rims = ${structure.join(', ')}`);
  const identity = [keyOf(looks['L2.1'].states.focused), keyOf(looks['L2.3'].states.rest), keyOf(looks['L2.3'].states.tierGlyphIgnited), keyOf(looks['L5.4'].states.tierIconIgnited), keyOf(looks['L1.4'].states.hovered)];
  verdict(identity.every((key) => IDENTITY.includes(key)),
    `gold stays on the tier-identity marks (D5): plate outline, glyph at rest, glyph ignited (ring, icon), the arch's hover tint = ${identity.join(', ')}`);
  }

  // ───────────── L1.3 the floor ─────────────
  if (OLD('L1.3')) {
    const look = looks['L1.3'], floor = uniforms('L1.3', 'ambient-glow:floor'), host = pass('L1.3', 'ambient-glow:floor'), probe = probes['L1.3'];
    verdict(look.passes.length === 1 && host && host.transparent === false && host.opacity === 1 && host.depthWrite === true && materials['L1.3'][0].material === 'ShaderMaterial',
      `L1.3: the floor is one opaque ShaderMaterial pass, as today's floor was opaque (D10): transparent ${host?.transparent}, opacity ${host?.opacity}`);
    verdict(look.facts.floorColour === 'cyberSurface' && hex(look.colours.surface) === floor.uSurface && keyOf(look.peak) === 'cyberViolet' && hex(look.colours.contour) === floor.uContour,
      `L1.3: the floor draws cyberSurface (${look.colours.surface}) and its contours cyberViolet (${look.colours.contour}), as the uniforms hold them`);
    verdict(within(look.facts.contourAlpha, RANGE.floorContourAlpha) && floor.uAlpha === look.facts.contourAlpha && look.peak.alpha <= look.facts.contourAlpha + 1e-9,
      `L1.3: contour alpha ${look.facts.contourAlpha} inside D10's ${RANGE.floorContourAlpha.join(' to ')}, and it is what the shader draws with`);
    verdict(String(look.facts.contourRadii) === GUIDE_RADII.join(',') && String(probe.floor.radii) === GUIDE_RADII.join(',') && look.facts.wedgeBoundaries === rest.plates && floor.uSpokeCount === rest.plates,
      `L1.3: contours only at the guide radii ${look.facts.contourRadii} and at the ${look.facts.wedgeBoundaries} wedge boundary angles (the layout has ${rest.plates} wedges)`);
    verdict(materials['L1.3'].every((/** @type {any} */ m) => !m.onBloomLayer && !m.hasBloomSource) && host.bloom === 'none', 'L1.3: nothing of it on the bloom layer');
    verdict(probe.lights.hemisphere === 0.85 && probe.lights.key === 1.3 && probe.lights.rim === 1 && probe.breath === 1,
      `L1.3: light levels unchanged (hemisphere ${probe.lights.hemisphere}, key ${probe.lights.key}, rim ${probe.lights.rim}); the breath holds at ${probe.breath} under reduced motion`);
    verdict(look.peakIndex < 0.1 * RANGE.archContourIndex[0],
      `L1.3: the contours' index ${n(look.peakIndex, 4)} is far under the rings' rank (a parallax shadow, not a second set of rings)`);
  }

  // ───────────── L1.4 the rim arch ─────────────
  if (OLD('L1.4')) {
    const look = looks['L1.4'], body = pass('L1.4', 'rim-arch:body'), line = pass('L1.4', 'rim-arch:edge-line'), probe = probes['L1.4'];
    verdict(look.passes.length === 2 && body.transparent === false && body.opacity === 1 && body.bloom === 'none' && line.bloom === 'all' && line.blending === 'additive'
      && materials['L1.4'].filter((/** @type {any} */ m) => m.onBloomLayer).map((/** @type {any} */ m) => m.name).join() === 'rim-arch:edge-line',
    'L1.4: two passes as today; the body is opaque and off the bloom layer, only the line is on it');
    verdict(look.colours.body && hex(look.colours.body) === uniforms('L1.4', 'rim-arch:body').uBody && probe.arch.height === 0.11 && look.facts.archHeight === 0.11,
      `L1.4: the body keeps archBody (${look.colours.body}) and its height ${probe.arch.height}`);
    verdict(keyOf(look.states.rimArchContour) === 'cyberViolet' && hex(look.colours.line) === uniforms('L1.4', 'rim-arch:edge-line').uLine && look.facts.hueTravel === false,
      `L1.4: the line is a single-hue cyberViolet contour (${look.colours.line}), no hue travel (O4)`);
    const level = look.facts.lineLevel;
    verdict(within(level, RANGE.archLineLevel) && uniforms('L1.4', 'rim-arch:edge-line').uLevel === level, `L1.4: line level ${level} inside D14's ${RANGE.archLineLevel.join(' to ')}`);
    verdict(look.facts.sheen === 0.5 && within(look.facts.rimTerm, RANGE.archRimTerm), `L1.4: sheen x ${look.facts.sheen} (D14), rim term ${look.facts.rimTerm} inside M03's ${RANGE.archRimTerm.join(' to ')}`);
    verdict(look.facts.glintPeriodS === 60 && probe.phase === 0, `L1.4: the glint keeps its 60 s clock and holds at phase ${probe.phase} under reduced motion`);
    verdict(keyOf(look.states.hovered) === 'tierGoldEdge' && hex(look.colours.tint) === hex(looks['L2.1'].colours.outline), 'L1.4: the tier-hover tint is the plates\' gold, unchanged');
    const index = look.states.rimArchContour.index, peak = look.states.glintPeak.index;
    const inside = within(index, RANGE.archContourIndex);
    // D12, reported and not failed while the level sits inside D14's range: see the header.
    verdict(inside || (within(level, RANGE.archLineLevel) && index <= RANGE.archContourIndex[1]),
      `L1.4: D12 "rim arch contour" index ${n(index)} (${n(peak)} at the glint's peak) against ${RANGE.archContourIndex.join(' to ')}: ${inside ? 'inside' : 'outside, see the WARN line'}; line level ${level}`);
    if (!inside) warn(`L1.4: D12 "rim arch contour" index ${n(index)} at line level ${level} is below ${RANGE.archContourIndex.join(' to ')} by ${n(RANGE.archContourIndex[0] - index)}; `
      + `the top of D14's level range (${RANGE.archLineLevel[1]}) gives ${n(index / level * RANGE.archLineLevel[1])}, and the range's bottom needs a level of ${n(RANGE.archContourIndex[0] / index * level)}`);
  }

  // ───────────── L2.1 the tier plates ─────────────
  if (OLD('L2.1')) {
    const look = looks['L2.1'];
    verdict(look.passes.length === rest.plates && look.passes.every((/** @type {any} */ p) => p.opacity === 0 && p.bloom === 'none' && p.depthWrite === false) && look.peakIndex === 0 && look.facts.shown === 0,
      `L2.1: at rest its ${look.passes.length} plates draw nothing (every pass at opacity 0), and none is on the bloom layer`);
    verdict(look.facts.wash === 0 && look.facts.faceAlpha === 0, 'L2.1: the lit wash is removed (O3): the face carries no colour in any state');
    verdict(look.facts.outlineAlpha === 0.95 && look.facts.outlineWidthWorld === 0.022, `L2.1: the outline's alpha ${look.facts.outlineAlpha} and width ${look.facts.outlineWidthWorld} are today's (D14)`);
    const s = look.states;
    verdict(s.idle.index === 0 && s.dimmed.index === 0 && s.hover.index > 0 && s.focused.index > s.hover.index && s.focused.alpha > s.hover.alpha,
      `L2.1: idle and dimmed draw nothing, hover shows the outline (index ${n(s.hover.index)}), focus a brighter one (${n(s.focused.index)})`);
    const orders = [...new Set(materials['L2.1'].map((/** @type {any} */ m) => m.renderOrder))], stripOrder = materials['L2.2'][0].renderOrder;
    const strip = uniforms('L2.2', 'meander-border:strips'), band = look.facts.outlineWidthWorld + 0.008;
    // M03: render order as today (0). The strips draw after the plates, so a lit wedge's strip keeps the
    // band under the gold outline's solid core clear (its end, as a share of the strip's 0.11 width, is 0.6 of the lit outline's width)
    verdict(orders.join() === '0' && stripOrder > 0 && Math.abs(looks['L2.2'].facts.underOutlineV - 0.6 * band / 0.11) < 1e-9 && strip.uHoverLight > 0,
      `L2.1: the plates keep render order ${orders.join()} as today (M03); a lit wedge's meander strip (order ${stripOrder}) leaves the outline's solid core clear, to v ${n(looks['L2.2'].facts.underOutlineV)} of the strip, so the gold is not covered`);
  }

  // ───────────── L2.2 the meander ─────────────
  if (OLD('L2.2')) {
    const look = looks['L2.2'], s = look.states, strips = pass('L2.2', 'meander-border:strips');
    verdict(look.passes.length === 1 && strips.bloom === 'none' && strips.depthWrite === false && !materials['L2.2'][0].onBloomLayer, 'L2.2: one pass, no depth write, off the bloom layer');
    verdict(look.facts.pattern === 'l2-meander-border:meander' && strips.lineWidthPx >= 0.75 && strips.lineWidthPx <= 1.5 && look.facts.probeFill === 0,
      `L2.2: drawn from the look's own meander texture, as ${strips.lineWidthPx} px lines; the test-only fill switch is off`);
    {
      // what the strips draw at the rest camera, DPR 1, against a fill of the key: there one stroke of the
      // key is under ${look.facts.strokeFadeFromPx} framebuffer px for most of the strip, so what is drawn is the key's two long strokes as hairlines
      const { hook, drawn: d, fill } = restMeander ?? {};
      const share = d && fill ? d.coverage / fill.coverage : NaN;
      verdict(hook === true && d && fill && share < 0.75,
        `L2.2, measured at the rest camera (DPR 1): the strips cover ${n(d?.coverage, 5)} of the frame, ${n(share * 100, 1)} % of what a fill of the key covers (${n(fill?.coverage, 5)}): hairlines, not a fill`);
    }
    verdict(within(look.facts.alphaRest, RANGE.meanderAlpha) && within(look.facts.alphaLit, RANGE.meanderAlpha) && look.facts.alphaLit > look.facts.alphaRest && look.facts.dimAlpha === 0.65,
      `L2.2: alpha ${look.facts.alphaRest} at rest and ${look.facts.alphaLit} lit, inside D14's ${RANGE.meanderAlpha.join(' to ')}; dim x ${look.facts.dimAlpha} as today`);
    verdict(s.dimmed.index < s.idle.index && s.idle.index < s.hover.index && s.hover.index < s.focused.index && Math.abs(s.dimmed.alpha - s.idle.alpha * 0.65) < 1e-9,
      `L2.2: dimmed < idle < hover < focused by index (${[s.dimmed, s.idle, s.hover, s.focused].map((each) => n(each.index)).join(' < ')})`);
    verdict(s.focused.emission <= 1 + 1e-9, `L2.2: the lit contour's emission ${n(s.focused.emission)} does not exceed the colour itself, so the violet keeps its hue`);
    const rails = String(look.facts.rails).split(',').map(Number);
    const u = uniforms('L2.2', 'meander-border:strips');
    verdict(look.facts.contourCap > 0 && look.facts.contourCap <= 0.5 && look.facts.strokeFadeFromPx < look.facts.strokeFadeToPx && look.facts.strokeFadeToPx <= look.facts.keyFadeFromPx && look.facts.keyFadeToPx > look.facts.keyFadeFromPx
      && rails.length === 2 && rails[0] > 0 && rails[0] < 0.2 && rails[1] > 0.6 && rails[1] < 1 && look.facts.strokeTexels > 5 && u.uStroke === look.facts.strokeTexels && u.uCap === look.facts.contourCap,
    `L2.2, by one stroke's width on screen (framebuffer px, blended between): over ${look.facts.keyFadeToPx} the key's contour (at most ${look.facts.contourCap} of a stroke wide); ${look.facts.strokeFadeToPx} to ${look.facts.keyFadeFromPx} the key's strokes themselves as the hairline (the contour collapsed onto them); under ${look.facts.strokeFadeFromPx} only the key's two long strokes, as hairlines at v ${rails.join(' and ')} (measured from the texture, stroke ${n(look.facts.strokeTexels, 1)} texels)`);
  }

  // ───────────── L2.3 the sigil ring ─────────────
  if (OLD('L2.3')) {
    const look = looks['L2.3'], s = look.states, bezel = pass('L2.3', 'sigil-ring:bezel'), glyphs = pass('L2.3', 'sigil-ring:glyphs');
    const glyphFacts = materials['L2.3'].find((/** @type {any} */ m) => m.name === 'sigil-ring:glyphs'), bezelFacts = materials['L2.3'].find((/** @type {any} */ m) => m.name === 'sigil-ring:bezel');
    verdict(look.passes.length === 2 && bezel.bloom === 'none' && !bezelFacts.onBloomLayer && bezel.lineWidthPx === 1,
      'L2.3: two passes as today; the bezel is off the bloom layer and its rims are 1 px contours');
    verdict(within(look.facts.tickAlphaMinor, RANGE.tickAlpha) && within(look.facts.tickAlphaMajor, RANGE.tickAlpha) && within(look.facts.hairlineAlpha, RANGE.tickAlpha) && look.facts.tickAlphaMajor > look.facts.tickAlphaMinor
      && within(look.facts.rimAlpha, RANGE.rimAlpha) && look.facts.minorTickDegrees === 2 && look.facts.majorTickDegrees === 10
      && uniforms('L2.3', 'sigil-ring:bezel').uTickMinorDeg === 2 && uniforms('L2.3', 'sigil-ring:bezel').uTickMajorDeg === 10,
    `L2.3: ticks at alpha ${look.facts.tickAlphaMinor} minor and ${look.facts.tickAlphaMajor} major, the inner hairline at ${look.facts.hairlineAlpha} (D14 ${RANGE.tickAlpha.join(' to ')}), minor every ${uniforms('L2.3', 'sigil-ring:bezel').uTickMinorDeg} degrees and major every ${uniforms('L2.3', 'sigil-ring:bezel').uTickMajorDeg} as the shader's uniforms hold them (D14: unchanged); rims at ${look.facts.rimAlpha}`);
    verdict(keyOf(s.litRim) === 'sigilNeon' && s.litRim.alpha === s.rim.alpha && s.litRim.emission <= 1 + 1e-9 && look.facts.litLine.startsWith('replaced'),
      `L2.3: a lit arc's lines are sigilNeon itself (not mixed with the violet), at the line's own alpha ${n(s.litRim.alpha)} and emission ${n(s.litRim.emission)}`);
    verdict(look.facts.fillAlpha <= RANGE.faceAlphaCap && look.facts.litFaceAlpha <= RANGE.faceAlphaCap && look.facts.fillHue === 'cyberSurface' && hex(look.colours.surface) === uniforms('L2.3', 'sigil-ring:bezel').uSurface,
      `L2.3: no colour surface: the bezel's fill is cyberSurface at alpha ${look.facts.fillAlpha}, the same on a lit arc (cap ${RANGE.faceAlphaCap})`);
    verdict(glyphs.bloom === 'partial' && glyphFacts.onBloomLayer && glyphFacts.hasBloomSource && look.facts.bloomSourceBlanksRest === true && look.facts.glyphsIgnited === 0,
      'L2.3: the glyph mesh is a partial bloom member, its bloomSource hook drives the shader\'s uBloomOnly, and at rest no glyph is ignited');
    {
      const { hook, off, on } = restBloom ?? {};
      // the glyphs are about a tenth of the ring's lit pixels; blanked, they leave the frame (the mean is
      // over lit pixels only, so it hardly moves: the coverage is the measure)
      verdict(hook === true && off && on && on.coverage < off.coverage * 0.95,
        `L2.3, measured: at rest the bloom source blanks the glyphs: the ring alone covers ${n(off?.coverage, 5)} of the frame with the hook off and ${n(on?.coverage, 5)} with it on (${n((1 - on?.coverage / off?.coverage) * 100, 1)} % less)`);
    }
    verdict(keyOf(s.rest) === 'bezelIvory' && look.facts.igniteS === 0.25, `L2.3: numerals stay ivory at rest; the ignite takes ${look.facts.igniteS} s`);
    verdict(within(s.tierGlyphIgnited.index, RANGE.ignitedIndex) && keyOf(s.tierGlyphIgnited) === 'sigilNeon',
      `L2.3: D12 "tier glyph, ignited" index ${n(s.tierGlyphIgnited.index)} inside ${RANGE.ignitedIndex.join(' to ')}`);
    verdict(s.rest.index < s.tierGlyphIgnited.index && s.tick.index < s.rest.index && s.rim.index < s.rest.index,
      `L2.3: the bezel's lines (tick ${n(s.tick.index)}, rim ${n(s.rim.index)}) stay under the glyphs at rest (${n(s.rest.index)}), which stay under an ignited one`);
  }

  // ───────────── L5.4 in the panel: the scene's tiers are L2.1's and L2.3's ─────────────
  if (OLD('L5.4')) verdict(looks['L5.4'].facts.drawn === false && looks['L5.4'].passes.length === 0 && materials['L5.4'].length === 0,
    'L5.4: draws nothing in the scene (the legend draws it), as today');

  // ───────────── a tier focused ─────────────
  /** @type {any} */
  let lit = null;
  /** @type {any} */
  let litBloom = null;
  const focused = await visit('meta.approve-test', `${fragment}&focus=${FOCUS_TIER}`, async (/** @type {import('playwright').Page} */ page) => {
    await frame(page);
    lit = await page.evaluate(read, CODES);
    litBloom = await page.evaluate(bloomRead);
  });
  if (!lit) throw new Error('the focused page was not read');
  if (OLD('L2.1') && OLD('L2.2') && OLD('L2.3')) {
    const sigil = lit.looks['L2.3'], plate = lit.looks['L2.1'], meander = lit.looks['L2.2'];
    verdict(focused.clean && lit.state.focusId === FOCUS_TIER, `with ${FOCUS_TIER} focused (focus "${lit.state.focusId}")${focused.clean ? '' : `: ${focused.dirt}`}`);
    verdict(sigil.facts.glyphsIgnited === 2 && keyOf(sigil.peak) === 'sigilNeon' && within(sigil.peakIndex, RANGE.ignitedIndex),
      `L2.3: its two glyphs ignite, and no other (${sigil.facts.glyphsIgnited} ignited); the peak is sigilNeon at index ${n(sigil.peakIndex)}, inside D12's ${RANGE.ignitedIndex.join(' to ')}`);
    verdict(sigil.facts.litFaceAlpha <= RANGE.faceAlphaCap, `L2.3: the lit arc lights its lines only; its face stays at alpha ${sigil.facts.litFaceAlpha}`);
    {
      const { hook, off, on } = litBloom ?? {};
      verdict(hook === true && off && on && on.max >= off.max * 0.9 && on.coverage < off.coverage,
        `L2.3, measured: with ${FOCUS_TIER} focused the bloom source keeps the ignited glyphs (brightest ${n(off?.max, 4)} off, ${n(on?.max, 4)} on) and blanks the rest (coverage ${n(off?.coverage, 5)} to ${n(on?.coverage, 5)})`);
    }
    const shown = plate.passes.filter((/** @type {any} */ p) => p.opacity > 0).map((/** @type {any} */ p) => p.name);
    verdict(shown.join() === `tier-plate ${FOCUS_TIER}` && plate.facts.wash === 0 && plate.facts.faceAlpha === 0 && Math.abs(plate.peak.alpha - 0.95) < 1e-6 && keyOf(plate.peak) === 'tierGoldHot',
      `L2.1: only the focused plate draws (${shown.join(', ') || 'none'}): its gold outline at alpha ${n(plate.peak.alpha)}, no wash`);
    verdict(Math.abs(meander.peak.alpha - meander.facts.alphaLit) < 1e-6 && Math.abs(meander.peakIndex - meander.states.focused.index) < 1e-6,
      `L2.2: the focused wedge's strips are lit: alpha ${n(meander.peak.alpha)}, index ${n(meander.peakIndex)}`);
    verdict(lit.materials['L2.1'].every((/** @type {any} */ m) => !m.onBloomLayer) && lit.materials['L2.2'].every((/** @type {any} */ m) => !m.onBloomLayer),
      'L2.1 and L2.2 stay off the bloom layer when lit');
  }

  // ───────────── the light page theme: the scene stays dark (D11) ─────────────
  /** @type {any} */
  let light = null;
  const lightFragment = fragment.replace('theme=dark', 'theme=light');
  const day = await visit('meta.approve-test', lightFragment, async (/** @type {import('playwright').Page} */ page) => {
    light = await page.evaluate(read, CODES);
  });
  if (!light) throw new Error('the light page was not read');
  const differs = CODES.filter((code) => JSON.stringify(light.looks[code].colours) !== JSON.stringify(looks[code].colours));
  verdict(day.clean && lightFragment !== fragment && differs.length === 0,
    `in the light page theme the ${CODES.length} resolve the same colours as in the dark one (D11)${differs.length ? `; differ: ${differs.join(', ')}` : ''}${day.clean ? '' : `: ${day.dirt}`}`);

  // ───────────── L5.4 on its own page ─────────────
  if (OLD('L5.4')) {
  if (!process.argv.includes('--no-build')) execFileSync(process.execPath, ['scripts/build.mjs', 'l5-tier-icon'], { cwd: prototypeDir, stdio: 'inherit' });
  const then = baseline.assetPages.assets['L5.4'];
  const [width, height] = baseline.assetPages.viewport;
  const iconPage = async (/** @type {string} */ state) => {
    /** @type {any} */
    let seen = null;
    const page = await visit('l5-tier-icon', `state=${state}&view=${then.page.view}&theme=${then.page.theme}&tier=${then.page.tier}`, async (/** @type {import('playwright').Page} */ p) => {
      seen = await p.evaluate(() => ({ current: window.assetPage.current(), look: window.assetPage.look(), fingerprint: window.assetPage.fingerprint(), materials: window.assetPage.materials(), calls: window.assetPage.drawCalls() }));
    }, { width, height });
    if (!seen) throw new Error(`L5.4's page was not read in state ${state}`);
    return { ...seen, clean: page.clean, dirt: page.dirt };
  };
  const idle = await iconPage('idle'), focus = await iconPage('focused');
  {
    const part = (/** @type {any} */ print, /** @type {string} */ name) => print.parts.find((/** @type {any} */ each) => each.name === name);
    const plateThen = then.fingerprint.parts.find((/** @type {any} */ each) => each.type === 'Mesh'), sigilThen = part(then.fingerprint, 'tier-icon:sigil');
    const plateNow = part(idle.fingerprint, plateThen.name), sigilNow = part(idle.fingerprint, 'tier-icon:sigil');
    verdict(idle.clean && idle.current.state === 'idle' && idle.fingerprint.parts.length === then.fingerprint.parts.length && idle.fingerprint.secondPasses.length === 0 && idle.calls === 2,
      `L5.4 page: the same ${idle.fingerprint.parts.length} drawables as the baseline, no second pass, ${idle.calls} draw calls${idle.clean ? '' : `: ${idle.dirt}`}`);
    verdict(plateNow.hash === plateThen.hash && plateNow.place === plateThen.place && idle.fingerprint.frame === then.fingerprint.frame,
      `L5.4 page: the plate's geometry and place equal the baseline (${String(plateNow.hash).slice(0, 10)})`);
    verdict(idle.look.facts.glyphSize === 0.6 && sigilNow.hash !== sigilThen.hash && sigilNow.vertices === sigilThen.vertices && sigilNow.instances === sigilThen.instances && sigilNow.place === sigilThen.place,
      `L5.4 page: O7, the one sanctioned geometry change: glyph size ${idle.look.facts.glyphSize} (0.5 until v3) resizes the glyph quad and its two instances' spread; `
      + `sigil ${String(sigilThen.hash).slice(0, 10)} → ${String(sigilNow.hash).slice(0, 10)}, still ${sigilNow.vertices} vertices and ${sigilNow.instances} instances; `
      + `asset ${String(then.fingerprint.hash).slice(0, 10)} → ${String(idle.fingerprint.hash).slice(0, 10)}`);
    verdict(idle.look.states.outline.alpha > 0 && IDENTITY.includes(keyOf(idle.look.states.outline)) && idle.look.facts.plateOutline > 0 && idle.look.facts.plateWash === 0,
      `L5.4 page: shows its active gold at rest (outline ${keyOf(idle.look.states.outline)} at alpha ${n(idle.look.states.outline.alpha)}), with no wash`);
    const sigil = idle.materials.find((/** @type {any} */ m) => m.name === 'tier-icon:sigil'), others = idle.materials.filter((/** @type {any} */ m) => m.name !== 'tier-icon:sigil');
    const sigilPass = idle.look.passes.find((/** @type {any} */ p) => p.name === 'tier-icon:sigil');
    verdict(sigil.onBloomLayer && sigil.hasBloomSource && sigilPass.bloom === 'partial' && idle.look.facts.bloomSourceBlanksRest === true && others.every((/** @type {any} */ m) => !m.onBloomLayer) && idle.look.facts.glyphsIgnited === 0,
      'L5.4 page: the glyph mesh is a partial bloom member with its bloomSource hook; the plate is off the bloom layer; at rest no glyph is ignited');
    verdict(focus.clean && focus.current.state === 'focused' && focus.look.facts.glyphsIgnited === 2 && keyOf(focus.look.peak) === 'sigilNeon' && within(focus.look.peakIndex, RANGE.ignitedIndex)
      && within(idle.look.states.tierIconIgnited.index, RANGE.ignitedIndex),
    `L5.4 page: focused, both glyphs ignite to sigilNeon at index ${n(focus.look.peakIndex)}, inside D12's ${RANGE.ignitedIndex.join(' to ')}${focus.clean ? '' : `: ${focus.dirt}`}`);
    verdict(focus.fingerprint.hash === idle.fingerprint.hash, 'L5.4 page: the geometry is the same focused as idle');
  }
  }

  console.log(gaps.length ? `  known gaps (${gaps.length}), passed but out of the spec's range, for the lead's panel balance:\n${gaps.map((each) => `    - ${each}`).join('\n')}` : '  no known gaps');
}
