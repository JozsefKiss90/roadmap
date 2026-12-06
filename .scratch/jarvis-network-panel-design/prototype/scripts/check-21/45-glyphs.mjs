/**
 * The need glyph, the free note and the three liveness marks (L5.2, L5.5, L6.6, L6.7, L6.8) after
 * the redesign: spec D12 (their luminance indices), D6 row M05, their D14 rows, D2 and D11. Read on
 * the test build that draws every asset for real, at reduced-motion rest, through window.metaPanel:
 * look(code), materials(code), drawn(code), probe(code) and measure(code). Never pixels.
 *
 *   1. each asset reports its look: family M05, one host pass on the bloom layer whole (no second
 *      draw, no partial bloom), blending and depth as today;
 *   2. D12: every state's index is the look's own function of the peak it states, the uniforms the
 *      shaders draw with are that peak's emission and alpha (every moved value is a scalar uniform,
 *      read back through drawn(code)), and the index lies in its D12 range. The marks that cannot
 *      reach their range inside what D6 and D14 permit are held as numbers: the idle halo (the top of
 *      D14's alpha range is the nearest it may come, and its drawn alpha is also measured on screen),
 *      the focused need and note (D12 rank 1), and the active ring's running head in motion;
 *   3. the ranks keep their order among these marks, by index and by what the page measures on
 *      screen where the two can be compared;
 *   4. the D14 "Accept" cells no numbered check holds: the need's body and edge, the note's sheen
 *      and bob, the marks' periods, forms and stillness at rest; and the brackets and the need's edge
 *      keep their hue on screen (measured: no channel clipped past the semantic colour);
 *   5. D11: in the page's light theme the five assets resolve the very same colours.
 *
 * The geometry (the ankh's hole, the scroll, the brackets, the ring, the disc) is section 01's
 * fingerprint and the silhouette test's; the gate, the counts and the placement are check-meta-11's
 * and check-meta-12's.
 */
import { EMISSIVE, luminanceIndex, luminanceLimits, luminanceRowsFor, PALETTE, withinLuminance } from '../../src/look/index.ts';
import need from '../../src/look/assets/l5-need-glyph.ts';
import note from '../../src/look/assets/l5-free-note.ts';
import attention from '../../src/look/assets/l6-in-attention.ts';
import active from '../../src/look/assets/l6-active.ts';
import idle from '../../src/look/assets/l6-idle.ts';

export const title = 'Need glyph, free note and the liveness marks: look reports, D12 indices, D14 accepts';

const CODES = ['L5.2', 'L5.5', 'L6.6', 'L6.7', 'L6.8'];
/** What each asset's one drawable is, and how it is drawn today (kept: M05 "as today"). */
const PASS = {
  'L5.2': { name: 'need-glyph:needs', blending: 'normal', depthWrite: true, renderOrder: 0 },
  'L5.5': { name: 'free-note:notes', blending: 'normal', depthWrite: true, renderOrder: 0 },
  'L6.6': { name: 'liveness:attention', blending: 'normal', depthWrite: false, renderOrder: 1 },
  'L6.7': { name: 'liveness:active', blending: 'normal', depthWrite: false, renderOrder: 1 },
  'L6.8': { name: 'liveness:idle', blending: 'additive', depthWrite: false, renderOrder: -1 },
};
/** The D12 rows these assets answer for, and the one that cannot be reached inside D14's parameters. */
const ROWS = { 'L5.2': ['servedNeed', 'unservedNeed'], 'L5.5': ['note'], 'L6.6': ['attentionBrackets'], 'L6.7': ['activeRing'], 'L6.8': ['idleHalo'] };
const KNOWN_GAP = 'idleHalo';
const near = (/** @type {number} */ a, /** @type {number} */ b, eps = 1e-9) => Math.abs(a - b) <= eps;
const fix = (/** @type {number} */ x) => x.toFixed(3);
/** The display luminance (Rec. 709, linear) of a palette colour shown at most at 1 per channel, times a scale. */
function shownLuminance(/** @type {string} */ key, scale = 1) {
  const toLinear = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [0, 2, 4].map((i) => Math.min(1, toLinear(parseInt(hexOf(key).replace('#', '').slice(i, i + 2), 16) / 255) * scale));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const hexOf = (/** @type {string} */ key) => /** @type {Record<string, string>} */ (PALETTE.dark)[key];
const sameHex = (/** @type {string} */ uniform, /** @type {string} */ key) => `#${uniform}`.toLowerCase() === hexOf(key).toLowerCase();
/** A colour uniform that is a palette colour times a factor: each channel within one 8-bit step. */
function scaledHex(/** @type {string} */ uniform, /** @type {string} */ key, /** @type {number} */ factor) {
  const channels = (/** @type {string} */ hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16) / 255);
  // the uniform is linear light times the factor, shown by the hook as an sRGB hex
  const toLinear = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toSrgb = (/** @type {number} */ c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const want = channels(hexOf(key)).map((c) => toSrgb(toLinear(c) * factor));
  return channels(uniform).every((c, i) => Math.abs(c - want[i]) <= 1.5 / 255);
}

const read = (/** @type {string[]} */ codes) => (/** @type {import('playwright').Page} */ page) => page.evaluate((list) => {
  const h = window.metaPanel;
  return Object.fromEntries(list.map((code) => {
    const probe = h.probe(code);
    return [code, {
      look: h.look(code), materials: h.materials(code), drawn: h.drawn(code).objects, measure: h.measure(code),
      // the uniforms as the plain on-screen render of measure() left them
      afterMeasure: h.drawn(code).objects[0]?.uniforms ?? null,
      kinds: probe?.kinds ?? null, bobMax: probe?.bobMax ?? null,
      bobs: probe?.notes?.map((/** @type {{ bob: number }} */ each) => each.bob) ?? null,
      needs: probe?.needs?.map((/** @type {{ served: boolean, fill: number, edge: number, opacity: number }} */ each) => ({ served: each.served, fill: each.fill, edge: each.edge, opacity: each.opacity })) ?? null,
    }];
  }));
}, codes);

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, baseline: any }} context */
export default async function glyphs({ visit, verdict, baseline }) {
  // the mock data has no notes: the page's notes=demo fragment places seven, as check-meta-12 does
  const fragment = `${baseline.metaPage.fragment}&notes=demo`;
  /** @type {Record<string, any>} */
  let dark = {};
  /** @type {Record<string, any>} */
  let light = {};
  const p1 = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => { dark = await read(CODES)(page); });
  const p2 = await visit('meta.approve-test', fragment.replace('theme=dark', 'theme=light'), async (/** @type {import('playwright').Page} */ page) => { light = await read(CODES)(page); });
  verdict(p1.clean && p2.clean && fragment.includes('theme=dark'), `the test build opens clean in both themes${p1.clean && p2.clean ? '' : `: ${p1.dirt} ${p2.dirt}`}`);

  // ---------- 1. the look reports and the passes ----------
  for (const code of CODES) {
    const { look, materials } = dark[code];
    const want = PASS[/** @type {keyof typeof PASS} */ (code)];
    const pass = look?.passes?.[0];
    verdict(!!look && look.family === 'M05' && look.alsoFamily === undefined, `${code} reports its look: family ${look?.family} (M05, D6)`);
    verdict(look?.passes?.length === 1 && materials?.length === 1 && pass.name === want.name && pass.role === 'host',
      `${code} is one draw of its own geometry, with no second pass: ${look?.passes?.map((/** @type {{ name: string, role: string }} */ each) => `${each.name} (${each.role})`).join(', ')}`);
    verdict(pass?.bloom === 'all' && materials?.[0]?.onBloomLayer === true && materials?.[0]?.hasBloomSource === false,
      `${code} blooms whole, as today (D12 "Bloom: yes"): on the bloom layer, with no bloomSource hook`);
    verdict(pass?.blending === want.blending && pass.depthTest === true && pass.depthWrite === want.depthWrite && pass.renderOrder === want.renderOrder && pass.transparent === true,
      `${code} keeps today's blending, depth and order (M05 "as today"): ${pass?.blending}, depth write ${pass?.depthWrite}, order ${pass?.renderOrder}`);
  }

  // ---------- 2. D12: the indices ----------
  /** @type {Record<string, number>} */
  const index = {};
  for (const code of CODES) {
    const rows = ROWS[/** @type {keyof typeof ROWS} */ (code)];
    const states = dark[code].look?.states ?? {};
    verdict(JSON.stringify(Object.keys(states).sort()) === JSON.stringify([...rows].sort()) && JSON.stringify(luminanceRowsFor(code).map((row) => row.id).sort()) === JSON.stringify([...rows].sort()),
      `${code} reports a peak for each D12 row it answers for: ${Object.keys(states).join(', ')}`);
    for (const id of rows) {
      const peak = states[id];
      if (!peak) continue;
      index[id] = peak.index;
      const { min, max, target } = luminanceLimits(id);
      const own = near(peak.index, luminanceIndex({ emission: peak.emission, alpha: peak.alpha, colour: peak.colour }));
      if (id === KNOWN_GAP) continue;
      verdict(own && withinLuminance(id, peak.index), `D12 ${id}: index ${fix(peak.index)} in ${min} to ${max} (target ${target}); ${peak.colour} at emission ${fix(peak.emission)}, alpha ${fix(peak.alpha)}`);
    }
  }
  {
    // the idle halo: D14 permits its alpha alone (0.4 to 0.7) at the glow level with k = 0.8 at rest
    const peak = dark['L6.8'].look?.states?.idleHalo;
    const alpha = idle.params.alpha.proposed;
    const u = dark['L6.8'].drawn?.[0]?.uniforms ?? {};
    const { min } = luminanceLimits(KNOWN_GAP);
    const ceiling = luminanceIndex({ emission: EMISSIVE.glow, alpha: alpha.max * idle.params.restK.value, colour: idle.colours.halo });
    verdict(!!peak && alpha.min === 0.4 && alpha.max === 0.7 && u.uHaloAlpha >= alpha.min && u.uHaloAlpha <= alpha.max && near(u.uEmit, EMISSIVE.glow) && u.uMotion === 0
      && near(peak.emission, u.uEmit) && near(peak.alpha, u.uHaloAlpha * u.uHaloRestK),
      `D14 L6.8: the halo is drawn at alpha ${u.uHaloAlpha} (inside 0.4 to 0.7), at the glow level, k ${u.uHaloRestK} at rest, and its reported peak is that (alpha ${peak ? fix(peak.alpha) : 'none'})`);
    // on screen: the halo's centre, drawn alone over black, additive, is statusIdle × glow × alpha × k
    const expected = shownLuminance(idle.colours.halo, u.uEmit * u.uHaloAlpha * u.uHaloRestK);
    const seen = dark['L6.8'].measure?.max ?? 0;
    verdict(Math.abs(seen - expected) <= 0.06 * expected,
      `D14 L6.8, measured: the halo's brightest pixel ${fix(seen)} is within 6% of what alpha ${u.uHaloAlpha} × k ${u.uHaloRestK} draws (${fix(expected)}); alpha 0.4 would draw ${fix(shownLuminance(idle.colours.halo, u.uEmit * 0.4 * u.uHaloRestK))}`);
    verdict(!!peak && near(peak.index, ceiling) && ceiling < min,
      `D12 idleHalo, a gap held as a number: index ${peak ? fix(peak.index) : 'none'} is the most D14's alpha range allows (${fix(ceiling)}), which is below D12's ${min}; reaching ${min} would take alpha ${fix((alpha.max * min) / ceiling)} or the glow level × ${fix(min / ceiling)}`);
  }
  {
    // D12 rank 1, the focused mark (1.1 to 1.4): the need and the note lift their edge by today's
    // highlight factor when hovered or focused, and stay below the rank. Held as numbers: the note's
    // edge is at its D12 index at rest, and the need's served edge at neon; the lift would have to take
    // kindNeedEdge past neon × 1.5 (it reads cyan there) and the note past neon × 0.75.
    const { min, max } = luminanceLimits('focusedMark');
    const need2 = dark['L5.2'], note2 = dark['L5.5'];
    const servedHi = luminanceIndex({ colour: need.colours.edge, emission: need2.drawn[0].uniforms.uEdgeEmit * (1 + need2.drawn[0].uniforms.uHighlight), alpha: 1 });
    const hollowHi = luminanceIndex({ colour: need.colours.edge, emission: need2.drawn[0].uniforms.uEdgeEmit * need.params.hollowEdge.proposed.value * (1 + need2.drawn[0].uniforms.uHighlight), alpha: 1 });
    const noteHi = luminanceIndex({ colour: note.colours.edge, emission: note2.drawn[0].uniforms.uEdgeEmit * (1 + note2.drawn[0].uniforms.uHighlight), alpha: 1 });
    verdict(near(need2.look.facts.servedHighlighted, servedHi, 1e-6) && near(servedHi, 1.070, 0.005) && servedHi < min,
      `D12 focusedMark, a gap held as a number: a focused served need's edge is ${fix(servedHi)}, below ${min} to ${max}`);
    verdict(near(need2.look.facts.unservedHighlighted, hollowHi, 1e-6) && near(hollowHi, 0.674, 0.005) && hollowHi < min,
      `D12 focusedMark, a gap held as a number: a focused hollow need's edge is ${fix(hollowHi)}, below ${min} to ${max}`);
    verdict(near(note2.look.facts.highlighted, noteHi, 1e-6) && near(noteHi, 0.683, 0.005) && noteHi < min,
      `D12 focusedMark, a gap held as a number: a focused note's edge is ${fix(noteHi)}, below ${min} to ${max}`);
  }
  {
    // the active ring's running head, in motion: above every D12 range, but no brighter than today's
    // head (neon × 1.85). Held as a number for the panel balance.
    const u = dark['L6.7'].drawn[0].uniforms;
    const crest = u.uEmit * (1 + u.uHeadGain);
    const head = luminanceIndex({ colour: active.colours.ring, emission: crest, alpha: 1 });
    verdict(near(dark['L6.7'].look.facts.activeHead, head, 1e-6) && crest <= EMISSIVE.neon * 1.85 + 1e-9 && near(head, 1.771, 0.005),
      `L6.7's running head peaks at neon × ${fix(crest / EMISSIVE.neon)} in motion (today's neon × 1.85), index ${fix(head)}: above D12's highest range (1.4), held as a number`);
  }
  {
    // the shaders draw with what the reports state
    const uniform = (/** @type {string} */ code, /** @type {string} */ name) => dark[code].drawn?.[0]?.uniforms?.[name];
    const states = (/** @type {string} */ code) => dark[code].look?.states ?? {};
    verdict(near(uniform('L5.2', 'uEdgeEmit'), states('L5.2').servedNeed?.emission) && near(uniform('L5.5', 'uEdgeEmit'), states('L5.5').note?.emission)
      && near(uniform('L6.6', 'uEmit'), states('L6.6').attentionBrackets?.emission) && near(uniform('L6.7', 'uEmit'), states('L6.7').activeRing?.emission) && near(uniform('L6.8', 'uEmit'), states('L6.8').idleHalo?.emission),
    `the emission uniforms are the reported peaks': need ${uniform('L5.2', 'uEdgeEmit')}, note ${uniform('L5.5', 'uEdgeEmit')}, brackets ${fix(uniform('L6.6', 'uEmit') ?? NaN)}, ring ${fix(uniform('L6.7', 'uEmit') ?? NaN)}, halo ${uniform('L6.8', 'uEmit')}`);
    const hollow = dark['L5.2'].needs?.filter((/** @type {{ served: boolean }} */ each) => !each.served) ?? [];
    const served = dark['L5.2'].needs?.filter((/** @type {{ served: boolean }} */ each) => each.served) ?? [];
    const share = need.params.hollowEdge.proposed.value;
    verdict(hollow.length > 0 && served.length > 0 && hollow.every((/** @type {{ edge: number, fill: number }} */ each) => near(each.edge, share, 1e-6) && each.fill === 0) && served.every((/** @type {{ edge: number, fill: number }} */ each) => near(each.edge, 1, 1e-6) && each.fill === 1)
      && near(states('L5.2').unservedNeed?.emission, states('L5.2').servedNeed?.emission * share),
    `L5.2 draws ${served.length} served needs at the whole edge and ${hollow.length} hollow ones at ${share} of it, as the two peaks state`);
  }

  // ---------- 3. the ranks, among these marks ----------
  verdict(Math.min(index.attentionBrackets, index.activeRing) > index.servedNeed && index.servedNeed > Math.max(index.unservedNeed, index.note, index.idleHalo),
    `rank 2 (brackets ${fix(index.attentionBrackets)}, ring ${fix(index.activeRing)}) > rank 3 (served need ${fix(index.servedNeed)}) > rank 5 (hollow need ${fix(index.unservedNeed)}, note ${fix(index.note)}, idle halo ${fix(index.idleHalo)})`);
  {
    const u = dark['L6.6'].drawn[0].uniforms;
    const at = (/** @type {number} */ k) => luminanceIndex({ colour: attention.colours.bracket, emission: u.uEmit * k, alpha: 1 });
    const low = at(u.uPulseLow), high = at(u.uPulseLow + u.uPulseGain);
    verdict(index.attentionBrackets < 1.2 && index.activeRing < 1.2 && high <= luminanceLimits('attentionBrackets').max
      && near(dark['L6.6'].look.facts.attentionHigh, high, 1e-6) && near(dark['L6.6'].look.facts.attentionLow, low, 1e-6),
    `the brackets' pulse, drawn at uEmit ${fix(u.uEmit)} × (${u.uPulseLow} + ${u.uPulseGain} × beat), stays inside the D12 range at its crest: ${fix(low)} to ${fix(high)} in motion`);
  }
  {
    // on screen, each asset drawn alone (display luminance, 0 to 1): the halo is the dimmest of the five, and nothing of these is absent
    const seen = Object.fromEntries(CODES.map((code) => [code, dark[code].measure]));
    verdict(CODES.every((code) => seen[code] && seen[code].coverage > 0 && seen[code].max > 0), `each of the five draws something at rest: ${CODES.map((code) => `${code} max ${fix(seen[code]?.max ?? 0)}`).join(', ')}`);
    // by the mean over its lit pixels: the halo's centre is about as bright as the brackets' hue-kept
    // contour (both near statusAttention's own 0.25), but the halo is a soft disc, quiet over its area
    verdict(CODES.filter((code) => code !== 'L6.8').every((code) => seen[code].mean > seen['L6.8'].mean), `measured on screen, the idle halo (mean ${fix(seen['L6.8'].mean)}, max ${fix(seen['L6.8'].max)}) is the dimmest of the five marks over its area: ${CODES.map((code) => `${code} ${fix(seen[code].mean)}`).join(', ')}`);
    verdict(seen['L6.7'].max > seen['L6.8'].max * 2, `measured on screen, the active ring (${fix(seen['L6.7'].max)}) is over twice the idle halo (${fix(seen['L6.8'].max)}): active and idle differ by light as well as form`);
  }

  // ---------- 4. the D14 accepts ----------
  {
    // L5.2: body × 0.08 in [0.05, 0.12]; edge 1.0 px on screen; the served fill unchanged
    const { look, drawn } = dark['L5.2'];
    const body = need.params.body.proposed;
    verdict(near(look.facts.body, body.value) && body.value >= 0.05 && body.value <= 0.12 && body.min === 0.05 && body.max === 0.12 && scaledHex(drawn[0].uniforms.uBody, need.colours.body, body.value),
      `L5.2 body: the edge colour × ${body.value}, inside 0.05 to 0.12, and the shader's body colour is that (${drawn[0].uniforms.uBody})`);
    verdict(drawn[0].uniforms.uEdgeWidthPx === 1 && look.passes[0].lineWidthPx === drawn[0].uniforms.uEdgeWidthPx && near(look.facts.edgeWidthPx, 1) && drawn[0].uniforms.uPixelRatio > 0,
      `L5.2 edge: drawn ${drawn[0].uniforms.uEdgeWidthPx} CSS px wide on screen (× pixel ratio ${drawn[0].uniforms.uPixelRatio} in the shader), feather ${drawn[0].uniforms.uEdgeFeatherPx} px: a width in pixels, not in barycentric units`);
    // on screen the edge keeps kindNeedEdge's hue (no channel past 1, not clipped toward cyan): the
    // served core is brighter than the edge, so the page's measure cannot isolate the edge; the plain
    // render it makes leaves the edge's clamp on (uScreenClamp 1), and the brackets' measure below
    // shows the same clamp at work
    // the panel's frame draws the bloom source last, so before measure() the uniform is as the bloom
    // source left it: 0, the whole emission
    verdict(dark['L5.2'].afterMeasure?.uScreenClamp === 1 && dark['L6.6'].afterMeasure?.uScreenClamp === 1 && drawn[0].uniforms.uScreenClamp === 0 && dark['L6.6'].drawn[0].uniforms.uScreenClamp === 0,
      `L5.2 edge and L6.6 brackets are clamped to their hue in an on-screen render (uScreenClamp ${dark['L5.2'].afterMeasure?.uScreenClamp}, ${dark['L6.6'].afterMeasure?.uScreenClamp}) and drawn whole into the bloom source (${drawn[0].uniforms.uScreenClamp}, ${dark['L6.6'].drawn[0].uniforms.uScreenClamp})`);
    verdict(sameHex(drawn[0].uniforms.uCore, 'kindNeedCore') && near(drawn[0].uniforms.uGlow, EMISSIVE.glow) && near(drawn[0].uniforms.uNeon, EMISSIVE.neon) && near(drawn[0].uniforms.uInner, 0.22) && near(drawn[0].uniforms.uFlash, 0.6),
      'L5.2 served fill unchanged: the core is kindNeedCore at the glow level, its inner light 0.22 and its flash 0.6');
    verdict(sameHex(drawn[0].uniforms.uEdge, 'kindNeedEdge') && look.colours.edge === hexOf('kindNeedEdge') && look.colours.core === hexOf('kindNeedCore'), 'L5.2 keeps its semantic colours (D3): kindNeedEdge and kindNeedCore');
  }
  {
    // L5.5: edge crisper, sheen × 0.6, bob 0.03 over 3.2 s unchanged
    const { look, drawn, bobMax, bobs } = dark['L5.5'];
    verdict(drawn[0].uniforms.uEdgeWidthPx === 1 && look.passes[0].lineWidthPx === drawn[0].uniforms.uEdgeWidthPx && near(drawn[0].uniforms.uSheen, 0.12 * 0.6) && near(look.facts.sheen, 0.072),
      `L5.5: edge drawn ${drawn[0].uniforms.uEdgeWidthPx} CSS px wide on screen, sheen ${drawn[0].uniforms.uSheen} (0.12 × 0.6)`);
    verdict(bobMax === 0.03 && note.params.bob.value === 0.03 && note.params.bobPeriod.value === 3.2 && note.params.bob.grounded && note.params.bobPeriod.grounded && bobs?.length === 7 && bobs.every((/** @type {number} */ each) => each === 0),
      `L5.5 bob unchanged: at most ${bobMax} over ${note.params.bobPeriod.value} s, and none at reduced-motion rest (${bobs?.length} notes)`);
    verdict(sameHex(drawn[0].uniforms.uEdge, 'kindNoteEdge') && sameHex(drawn[0].uniforms.uPapyrus, 'kindNoteCore'), 'L5.5 keeps its semantic colours (D3): kindNoteEdge and the papyrus kindNoteCore');
  }
  {
    // L6.6 to L6.8: periods, stillness at rest, three forms, the reserved colours
    const kinds = ['L6.6', 'L6.7', 'L6.8'].map((code) => dark[code].kinds?.[0]);
    const uniforms = ['L6.6', 'L6.7', 'L6.8'].map((code) => dark[code].drawn[0].uniforms);
    verdict(JSON.stringify(kinds.map((each) => each?.period)) === '[1.2,2,6]' && JSON.stringify(uniforms.map((each) => each.uPeriod)) === '[1.2,2,6]'
      && attention.params.period.grounded && active.params.period.grounded && idle.params.period.grounded,
    `periods unchanged: pulse ${uniforms[0].uPeriod} s, precession ${uniforms[1].uPeriod} s, breath ${uniforms[2].uPeriod} s`);
    verdict(uniforms.every((each) => each.uMotion === 0 && each.uTime === 0) && kinds.every((each) => each?.motion === 0), 'at reduced-motion rest none of the three moves (uMotion 0, uTime 0)');
    verdict(JSON.stringify(kinds.map((each) => each?.kind)) === '["attention","active","idle"]' && kinds.every((each) => each.count > 0)
      && ['statusAttention', 'statusActive', 'statusIdle'].every((key, i) => sameHex(uniforms[i].uColour, key)),
    `three marks, three reserved colours (D3): brackets statusAttention × ${kinds[0]?.count}, ring statusActive × ${kinds[1]?.count}, halo statusIdle × ${kinds[2]?.count}`);
    const forms = ['L6.6', 'L6.7', 'L6.8'].map((code) => dark[code].look.passes[0]);
    verdict(forms[0].blending === 'normal' && forms[1].blending === 'normal' && forms[2].blending === 'additive' && forms[2].renderOrder < forms[0].renderOrder && forms[2].opacity < 1 && forms[0].opacity === 1 && forms[1].opacity === 1,
      `the forms stay apart beyond hue: brackets and ring solid over the star, the halo additive behind it at alpha ${fix(forms[2].opacity)}`);
    const ua = uniforms[0];
    const fill = attention.params.fill.proposed, contour = attention.params.contourPx;
    verdict(attention.params.arm.grounded && attention.params.width.grounded && ua.uArm === 0.42 && ua.uWidth === 0.11
      && ua.uContourPx >= contour.min && ua.uContourPx <= contour.max && forms[0].lineWidthPx === ua.uContourPx
      && ua.uFill >= fill.min && ua.uFill <= fill.max && near(dark['L6.6'].look.facts.attentionFill, ua.uFill),
      `L6.6: arm ${ua.uArm} and width ${ua.uWidth} unchanged; the sharpened edge is a ${ua.uContourPx} CSS px contour (feather ${ua.uContourFeatherPx} px) over a face at alpha ${ua.uFill}, as drawn`);
    // on screen the brackets keep the attention hue: scaled so no channel passes 1, not clipped toward magenta
    const cap = shownLuminance('statusAttention');
    verdict(dark['L6.6'].measure.max <= cap * 1.02 + 1 / 255,
      `L6.6 keeps its pink-red on screen at emission ${fix(ua.uEmit)}: brightest pixel ${fix(dark['L6.6'].measure.max)}, statusAttention itself ${fix(cap)} (clipped per channel it would be about 0.35)`);
    // D6 M05: its one Fresnel term is an edge-on boost of 0 to 0.5; the ring carries none (a flat tube, as today)
    verdict(!Object.keys(uniforms[1]).some((name) => /rim|fresnel/i.test(name)),
      `L6.7 is a flat tube as today, with no Fresnel term outside M05's edge-on range 0 to 0.5: uniforms ${Object.keys(uniforms[1]).join(', ')}`);
  }

  // ---------- 5. D11: the light theme paints the same colours ----------
  for (const code of CODES) {
    const a = dark[code].look?.colours, b = light[code].look?.colours;
    verdict(!!a && Object.keys(a).length > 0 && JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(dark[code].look.states) === JSON.stringify(light[code].look.states),
      `${code} in the light theme resolves its dark colours: ${Object.entries(b ?? {}).map(([role, hex]) => `${role} ${hex}`).join(', ')}`);
  }
}
