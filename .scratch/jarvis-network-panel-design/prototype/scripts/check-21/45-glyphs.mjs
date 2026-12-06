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
 *      the focused hollow need and the focused note (D12 rank 1), and the active ring's running head
 *      in motion. Each emission uniform is tied to what its shader draws: through the probe's
 *      emissionTest seam the mark is drawn at a low emission that clips nowhere, and measure(code)
 *      must see that emission's luminance, in proportion;
 *   3. the ranks keep their order among these marks, by index and by what the page measures on
 *      screen where the two can be compared;
 *   4. the D14 "Accept" cells no numbered check holds: the need's body and edge, the note's sheen
 *      and bob, the marks' periods, forms and stillness at rest; and the brackets and the need's edge
 *      keep their hue above emission 1 (keep-hue.ts, in every pass alike) while what is drawn still
 *      rises with emission: measured, the brackets' pulse and the need's hollow, served and focused
 *      edges stay apart on screen;
 *   5. D11: in the page's light theme the five assets resolve the very same colours.
 *
 * The geometry (the ankh's hole, the scroll, the brackets, the ring, the disc) is section 01's
 * fingerprint and the silhouette test's; the gate, the counts and the placement are check-meta-11's
 * and check-meta-12's.
 */
import { emissionOf, EMISSIVE, luminanceIndex, valueOf, luminanceLimits, luminanceRowsFor, PALETTE, withinLuminance } from '../../src/look/index.ts';
import need from '../../src/look/assets/l5-need-glyph.ts';
import note from '../../src/look/assets/l5-free-note.ts';
import attention from '../../src/look/assets/l6-in-attention.ts';
import active from '../../src/look/assets/l6-active.ts';
import idle from '../../src/look/assets/l6-idle.ts';
import { PENDING } from './00-coherence.mjs';
import { keepHue } from '../../src/assets/l6-liveness/keep-hue.ts';

export const title = 'Need glyph, free note and the liveness marks: look reports, D12 indices, D14 accepts';

/**
 * The entries a landed spec revision 3 ticket redrew: their revision 2 checks here no longer apply, and
 * the ticket's own section holds them (ticket 37: L5.2 and L5.5 in 37-needs-notes.mjs; ticket 36:
 * L6.6 to L6.8 in 36-voxel-tools.mjs). Once both have landed this section has nothing left to check.
 */
const LIVE = PENDING.has(36);
const PORTED = new Set(['L5.2', 'L5.5', ...(LIVE ? [] : ['L6.6', 'L6.7', 'L6.8'])]);
const CODES = ['L5.2', 'L5.5', 'L6.6', 'L6.7', 'L6.8'].filter((code) => !PORTED.has(code));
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

const toLinear = (/** @type {number} */ c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A palette colour in linear light. */
const linearOf = (/** @type {string} */ key) => /** @type {[number, number, number]} */ ([0, 2, 4].map((i) => toLinear(parseInt(hexOf(key).replace('#', '').slice(i, i + 2), 16) / 255)));
/** The display luminance of a linear colour, each channel shown at most at 1. */
const lumOf = (/** @type {number[]} */ c) => 0.2126 * Math.min(1, c[0]) + 0.7152 * Math.min(1, c[1]) + 0.0722 * Math.min(1, c[2]);
/** What keepHue draws for a palette colour at an emission, as display luminance. */
const keptLuminance = (/** @type {string} */ key, /** @type {number} */ e, /** @type {number} */ lift, /** @type {number} */ reach) => lumOf(keepHue(/** @type {[number, number, number]} */ (linearOf(key).map((c) => c * e)), lift, reach));
/** The hue angle (degrees, HSV) of a linear colour once shown. */
function hueOf(/** @type {number[]} */ c) {
  const [r, g, b] = c.map((x) => Math.min(1, x));
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  if (d === 0) return 0;
  const h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/**
 * Draws each mark at the emissions given, through its probe's emissionTest seam, and measures it
 * alone on screen each time; the seam puts the uniforms back after each. Nothing runs the page's
 * frame in between.
 */
const tied = (/** @type {Record<string, number[]>} */ plan) => (/** @type {import('playwright').Page} */ page) => page.evaluate((list) => {
  const h = window.metaPanel;
  return Object.fromEntries(Object.entries(list).map(([code, emissions]) => {
    const probe = h.probe(code);
    return [code, emissions.map((e) => {
      probe.emissionTest(e);
      try { return { e, max: h.measure(code).max }; } finally { probe.emissionTest(null); }
    })];
  }));
}, plan);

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
  if (CODES.length === 0) { console.log('  NOTE  every entry of this section is redrawn by a landed ticket (36, 37): their own sections hold them'); return; }
  // the mock data has no notes: the page's notes=demo fragment places seven, as check-meta-12 does
  const fragment = `${baseline.metaPage.fragment}&notes=demo`;
  /** @type {Record<string, any>} */
  let dark = {};
  /** @type {Record<string, any>} */
  let light = {};
  // the emissions each mark is drawn at through the seam: two that clip nowhere (the shader must draw
  // them in proportion), and the states that differ only in emission (they must stay apart on screen)
  const att = emissionOf(attention.params.rest);
  const LOW = [0.5, 0.25];
  const plan = {
    'L6.6': [...LOW, att * valueOf(attention.params.pulseLow), att, att * (valueOf(attention.params.pulseLow) + valueOf(attention.params.pulseGain))],
    'L6.7': LOW,
  };
  /** @type {Record<string, { e: number, max: number }[]>} */
  let shown = {};
  /** @type {Record<string, any>} */
  let restored = {};
  const p1 = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    dark = await read(CODES)(page);
    shown = await tied(plan)(page);
    restored = await page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, window.metaPanel.drawn(code).objects[0]?.uniforms ?? null])), CODES);
  });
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
  if (LIVE) {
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
  if (!PORTED.has('L5.2')) {
    // D12 rank 1, the focused mark (1.1 to 1.4): the need lifts its edge by its highlight (0.75, fix
    // round 2), which takes a focused served need into the rank; a focused hollow need and a focused
    // note stay below it and are held as numbers. The hollow share and the note's edge are at their
    // own D12 indices at rest; lifting them into rank 1 would put a focused served need at 1.75 and
    // the pale note past neon x 1.2, where it draws white.
    const { min, max } = luminanceLimits('focusedMark');
    const need2 = dark['L5.2'], note2 = dark['L5.5'];
    const h = need2.drawn[0].uniforms.uHighlight;
    const servedHi = luminanceIndex({ colour: need.colours.edge, emission: need2.drawn[0].uniforms.uEdgeEmit * (1 + h), alpha: 1 });
    const hollowHi = luminanceIndex({ colour: need.colours.edge, emission: need2.drawn[0].uniforms.uEdgeEmit * need.params.hollowEdge.proposed.value * (1 + h), alpha: 1 });
    const noteHi = luminanceIndex({ colour: note.colours.edge, emission: note2.drawn[0].uniforms.uEdgeEmit * (1 + note2.drawn[0].uniforms.uHighlight), alpha: 1 });
    const range = need.params.highlight.proposed;
    verdict(near(h, range.value) && h >= range.min && h <= range.max && near(need2.look.facts.servedHighlighted, servedHi, 1e-6) && servedHi >= min && servedHi <= max,
      `D12 focusedMark: a focused served need's edge, lifted by ${h} (inside ${range.min} to ${range.max}), is ${fix(servedHi)}, in ${min} to ${max}`);
    verdict(near(need2.look.facts.unservedHighlighted, hollowHi, 1e-6) && near(hollowHi, 0.787, 0.005) && hollowHi < min,
      `D12 focusedMark, a gap held as a number: a focused hollow need's edge is ${fix(hollowHi)}, below ${min} to ${max}`);
    verdict(near(note2.look.facts.highlighted, noteHi, 1e-6) && near(noteHi, 0.683, 0.005) && noteHi < min,
      `D12 focusedMark, a gap held as a number: a focused note's edge is ${fix(noteHi)}, below ${min} to ${max}`);
  }
  if (LIVE) {
    // the active ring's running head, in motion: above every D12 range, but no brighter than today's
    // head (neon × 1.85). Held as a number for the panel balance.
    const u = dark['L6.7'].drawn[0].uniforms;
    const crest = u.uEmit * (1 + u.uHeadGain);
    const head = luminanceIndex({ colour: active.colours.ring, emission: crest, alpha: 1 });
    verdict(near(dark['L6.7'].look.facts.activeHead, head, 1e-6) && crest <= EMISSIVE.neon * 1.85 + 1e-9 && near(head, 1.771, 0.005),
      `L6.7's running head peaks at neon × ${fix(crest / EMISSIVE.neon)} in motion (today's neon × 1.85), index ${fix(head)}: above D12's highest range (1.4), held as a number`);
  }
  if (!PORTED.has('L5.2')) {
    // the shaders draw with what the reports state
    const uniform = (/** @type {string} */ code, /** @type {string} */ name) => dark[code]?.drawn?.[0]?.uniforms?.[name];
    const states = (/** @type {string} */ code) => dark[code].look?.states ?? {};
    verdict(near(uniform('L5.2', 'uEdgeEmit'), states('L5.2').servedNeed?.emission) && near(uniform('L5.5', 'uEdgeEmit'), states('L5.5').note?.emission)
      && (!LIVE || near(uniform('L6.6', 'uEmit'), states('L6.6').attentionBrackets?.emission) && near(uniform('L6.7', 'uEmit'), states('L6.7').activeRing?.emission) && near(uniform('L6.8', 'uEmit'), states('L6.8').idleHalo?.emission)),
    `the emission uniforms are the reported peaks': need ${uniform('L5.2', 'uEdgeEmit')}, note ${uniform('L5.5', 'uEdgeEmit')}, brackets ${fix(uniform('L6.6', 'uEmit') ?? NaN)}, ring ${fix(uniform('L6.7', 'uEmit') ?? NaN)}, halo ${uniform('L6.8', 'uEmit')}`);
    const hollow = dark['L5.2'].needs?.filter((/** @type {{ served: boolean }} */ each) => !each.served) ?? [];
    const served = dark['L5.2'].needs?.filter((/** @type {{ served: boolean }} */ each) => each.served) ?? [];
    const share = need.params.hollowEdge.proposed.value;
    verdict(hollow.length > 0 && served.length > 0 && hollow.every((/** @type {{ edge: number, fill: number }} */ each) => near(each.edge, share, 1e-6) && each.fill === 0) && served.every((/** @type {{ edge: number, fill: number }} */ each) => near(each.edge, 1, 1e-6) && each.fill === 1)
      && near(states('L5.2').unservedNeed?.emission, states('L5.2').servedNeed?.emission * share),
    `L5.2 draws ${served.length} served needs at the whole edge and ${hollow.length} hollow ones at ${share} of it, as the two peaks state`);
  }

  {
    // each emission uniform is what its shader draws: at an emission that clips nowhere the mark's
    // brightest pixel is its colour times that emission (contour, ring, edge at full coverage), and
    // half the emission draws half the light. A shader that ignored its uniform fails here.
    const KEY = Object.fromEntries(Object.entries({ 'L6.6': attention.colours.bracket, 'L6.7': active.colours.ring, 'L5.2': need.colours.edge, 'L5.5': note.colours.edge }).filter(([code]) => !PORTED.has(code)));
    for (const [code, key] of Object.entries(KEY)) {
      const [a, b] = shown[code] ?? [];
      const want = shownLuminance(key, a?.e ?? NaN);
      verdict(!!a && !!b && Math.abs(a.max - want) <= 0.08 * want && Math.abs(a.max / b.max - a.e / b.e) <= 0.1 * (a.e / b.e),
        `${code}'s emission uniform is what its shader draws: at ${a?.e} it measures ${fix(a?.max ?? NaN)} (${key} x ${a?.e} is ${fix(want)}), at ${b?.e} ${fix(b?.max ?? NaN)} (ratio ${fix((a?.max ?? NaN) / (b?.max ?? NaN))}, want ${fix((a?.e ?? NaN) / (b?.e ?? NaN))})`);
    }
    const back = CODES.every((code) => ['uEmit', 'uEdgeEmit', 'uGlow', 'uNeon', 'uInner', 'uSheetBase', 'uSheetShade', 'uRoller'].every((name) => restored[code]?.[name] === dark[code].drawn[0].uniforms[name]));
    verdict(back, 'the emissionTest seam puts every uniform back as it was');
  }

  // ---------- 3. the ranks, among these marks ----------
  if (!PORTED.has('L5.2')) verdict(Math.min(index.attentionBrackets, index.activeRing) > index.servedNeed && index.servedNeed > Math.max(index.unservedNeed, index.note, index.idleHalo),
    `rank 2 (brackets ${fix(index.attentionBrackets)}, ring ${fix(index.activeRing)}) > rank 3 (served need ${fix(index.servedNeed)}) > rank 5 (hollow need ${fix(index.unservedNeed)}, note ${fix(index.note)}, idle halo ${fix(index.idleHalo)})`);
  if (LIVE) {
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
    if (LIVE) verdict(CODES.filter((code) => code !== 'L6.8').every((code) => seen[code].max > seen['L6.8'].max), `measured on screen, the idle halo (max ${fix(seen['L6.8'].max)}) is the dimmest of the five marks at its brightest: ${CODES.map((code) => `${code} ${fix(seen[code].max)}`).join(', ')}`);
    if (LIVE) verdict(seen['L6.7'].max > seen['L6.8'].max * 2, `measured on screen, the active ring (${fix(seen['L6.7'].max)}) is over twice the idle halo (${fix(seen['L6.8'].max)}): active and idle differ by light as well as form`);
  }

  // ---------- 4. the D14 accepts ----------
  if (!PORTED.has('L5.2')) {
    // L5.2: body × 0.08 in [0.05, 0.12]; edge 1.0 px on screen; the served fill unchanged
    const { look, drawn } = dark['L5.2'];
    const body = need.params.body.proposed;
    verdict(near(look.facts.body, body.value) && body.value >= 0.05 && body.value <= 0.12 && body.min === 0.05 && body.max === 0.12 && scaledHex(drawn[0].uniforms.uBody, need.colours.body, body.value),
      `L5.2 body: the edge colour × ${body.value}, inside 0.05 to 0.12, and the shader's body colour is that (${drawn[0].uniforms.uBody})`);
    verdict(drawn[0].uniforms.uEdgeWidthPx === 1 && look.passes[0].lineWidthPx === drawn[0].uniforms.uEdgeWidthPx && near(look.facts.edgeWidthPx, 1) && drawn[0].uniforms.uPixelRatio > 0,
      `L5.2 edge: drawn ${drawn[0].uniforms.uEdgeWidthPx} CSS px wide on screen (× pixel ratio ${drawn[0].uniforms.uPixelRatio} in the shader), feather ${drawn[0].uniforms.uEdgeFeatherPx} px: a width in pixels, not in barycentric units`);
    // above emission 1 the edge and the brackets keep their hue on screen (keep-hue.ts); the bloom
    // source takes the need's whole emission (its glow as today's) and the brackets' up to today's
    // neon x 1 (their halo stands to the stroke as today's). The panel's frame draws the bloom source
    // last, so before measure() each switch is as the bloom source left it (0); the plain on-screen
    // render measure() makes leaves it at 1
    const hueOk = (/** @type {Record<string, any>} */ u, /** @type {any} */ params) => u.uScreenClamp === undefined && near(u.uHueLift, valueOf(params.hueLift)) && near(u.uHueReach, valueOf(params.hueReach))
      && u.uHueLift >= params.hueLift.min && u.uHueLift <= params.hueLift.max && u.uHueReach >= params.hueReach.min && u.uHueReach <= params.hueReach.max;
    const ub = LIVE ? dark['L6.6'].drawn[0].uniforms : {};
    verdict(hueOk(drawn[0].uniforms, need.params) && (!LIVE || hueOk(ub, attention.params))
      && dark['L5.2'].afterMeasure?.uKeepHue === 1 && (!LIVE || dark['L6.6'].afterMeasure?.uKeepHue === 1) && drawn[0].uniforms.uKeepHue === 0 && (!LIVE || ub.uKeepHue === 0),
      `L5.2 edge and L6.6 brackets keep their hue on screen (lift ${drawn[0].uniforms.uHueLift} and ${ub.uHueLift}, reach ${drawn[0].uniforms.uHueReach} and ${ub.uHueReach}; uKeepHue ${dark['L5.2'].afterMeasure?.uKeepHue}, ${dark['L6.6']?.afterMeasure?.uKeepHue} on screen and ${drawn[0].uniforms.uKeepHue}, ${ub.uKeepHue} in the bloom source)`);
    verdict(drawn[0].uniforms.uBloomHighlight === need.params.bloomHighlight.value && need.params.bloomHighlight.grounded && drawn[0].uniforms.uBloomHighlight < drawn[0].uniforms.uHighlight,
      `L5.2's bloom source lifts a highlighted edge by today's ${drawn[0].uniforms.uBloomHighlight}; the screen by ${drawn[0].uniforms.uHighlight} (D12 rank 1), so a focused need's glow does not grow over its form`);
    if (LIVE) verdict(near(ub.uBloomEmit, EMISSIVE.neon) && attention.params.bloom.scale.grounded && ub.uBloomEmit < ub.uEmit,
      `L6.6's bloom source takes the emission up to today's neon x 1 (${ub.uBloomEmit}), not the rest emission ${fix(ub.uEmit)}: the rise to the D12 index is notional beyond the screen's keep-hue`);
    {
      // measured: the served, hollow and focused edges stay apart on screen, and each is what keepHue draws
      const u = drawn[0].uniforms;
      const [, , hollowSeen, servedSeen, focusSeen] = shown['L5.2'] ?? [];
      const want = (/** @type {number} */ e) => keptLuminance(need.colours.edge, e, u.uHueLift, u.uHueReach);
      const ok = [hollowSeen, servedSeen, focusSeen].every((each) => each && Math.abs(each.max - want(each.e)) <= 0.08 * want(each.e));
      verdict(ok && hollowSeen.max < servedSeen.max * 0.95 && servedSeen.max < focusSeen.max * 0.95,
        `L5.2 measured on screen: hollow edge ${fix(hollowSeen?.max ?? NaN)} < served ${fix(servedSeen?.max ?? NaN)} < focused ${fix(focusSeen?.max ?? NaN)} (keepHue predicts ${[hollowSeen, servedSeen, focusSeen].map((each) => fix(want(each?.e ?? NaN))).join(', ')})`);
      const hues = [hollowSeen, servedSeen, focusSeen].map((each) => hueOf(keepHue(/** @type {[number, number, number]} */ (linearOf(need.colours.edge).map((c) => c * (each?.e ?? 0))), u.uHueLift, u.uHueReach)));
      const own = hueOf(linearOf(need.colours.edge));
      verdict(hues.every((each) => Math.abs(each - own) <= 8), `L5.2 stays blue above 1: hues ${hues.map((each) => each.toFixed(0)).join(', ')} deg against kindNeedEdge's ${own.toFixed(0)} (clipped per channel the served edge would be ${hueOf(linearOf(need.colours.edge).map((c) => c * served)).toFixed(0)}, toward cyan)`);
    }
    verdict(sameHex(drawn[0].uniforms.uCore, 'kindNeedCore') && near(drawn[0].uniforms.uGlow, EMISSIVE.glow) && near(drawn[0].uniforms.uNeon, EMISSIVE.neon) && near(drawn[0].uniforms.uInner, 0.22) && near(drawn[0].uniforms.uFlash, 0.6),
      'L5.2 served fill unchanged: the core is kindNeedCore at the glow level, its inner light 0.22 and its flash 0.6');
    verdict(sameHex(drawn[0].uniforms.uEdge, 'kindNeedEdge') && look.colours.edge === hexOf('kindNeedEdge') && look.colours.core === hexOf('kindNeedCore'), 'L5.2 keeps its semantic colours (D3): kindNeedEdge and kindNeedCore');
  } else {
    // the brackets' half of the checks above, once L5.2 is ported (ticket 37)
    const ub = dark['L6.6'].drawn[0].uniforms;
    const hueOk = near(ub.uHueLift, valueOf(attention.params.hueLift)) && near(ub.uHueReach, valueOf(attention.params.hueReach))
      && ub.uHueLift >= attention.params.hueLift.min && ub.uHueLift <= attention.params.hueLift.max && ub.uHueReach >= attention.params.hueReach.min && ub.uHueReach <= attention.params.hueReach.max;
    verdict(ub.uScreenClamp === undefined && hueOk && dark['L6.6'].afterMeasure?.uKeepHue === 1 && ub.uKeepHue === 0,
      `L6.6 brackets keep their hue on screen (lift ${ub.uHueLift}, reach ${ub.uHueReach}; uKeepHue ${dark['L6.6'].afterMeasure?.uKeepHue} on screen and ${ub.uKeepHue} in the bloom source)`);
    verdict(near(ub.uBloomEmit, EMISSIVE.neon) && attention.params.bloom.scale.grounded && ub.uBloomEmit < ub.uEmit,
      `L6.6's bloom source takes the emission up to today's neon x 1 (${ub.uBloomEmit}), not the rest emission ${fix(ub.uEmit)}: the rise to the D12 index is notional beyond the screen's keep-hue`);
  }
  if (!PORTED.has('L5.5')) {
    // L5.5: edge crisper, sheen × 0.6, bob 0.03 over 3.2 s unchanged
    const { look, drawn, bobMax, bobs } = dark['L5.5'];
    verdict(drawn[0].uniforms.uEdgeWidthPx === 1 && look.passes[0].lineWidthPx === drawn[0].uniforms.uEdgeWidthPx && near(drawn[0].uniforms.uSheen, 0.12 * 0.6) && near(look.facts.sheen, 0.072),
      `L5.5: edge drawn ${drawn[0].uniforms.uEdgeWidthPx} CSS px wide on screen, sheen ${drawn[0].uniforms.uSheen} (0.12 × 0.6)`);
    verdict(bobMax === 0.03 && note.params.bob.value === 0.03 && note.params.bobPeriod.value === 3.2 && note.params.bob.grounded && note.params.bobPeriod.grounded && bobs?.length === 7 && bobs.every((/** @type {number} */ each) => each === 0),
      `L5.5 bob unchanged: at most ${bobMax} over ${note.params.bobPeriod.value} s, and none at reduced-motion rest (${bobs?.length} notes)`);
    verdict(sameHex(drawn[0].uniforms.uEdge, 'kindNoteEdge') && sameHex(drawn[0].uniforms.uPapyrus, 'kindNoteCore'), 'L5.5 keeps its semantic colours (D3): kindNoteEdge and the papyrus kindNoteCore');
  }
  if (LIVE) {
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
    // the brackets keep the attention hue above 1 and the pulse still shows on screen: measured at the
    // pulse's trough, at rest and at its crest, each what keepHue draws and each brighter than the last
    {
      const [, , trough, rest, crest] = shown['L6.6'] ?? [];
      const want = (/** @type {number} */ e) => keptLuminance('statusAttention', e, ua.uHueLift, ua.uHueReach);
      const ok = [trough, rest, crest].every((each) => each && Math.abs(each.max - want(each.e)) <= 0.08 * want(each.e));
      verdict(ok && trough.max < rest.max * 0.95 && rest.max < crest.max && near(rest.e, ua.uEmit) && Math.abs(dark['L6.6'].measure.max - rest.max) <= 0.02 * rest.max,
        `L6.6's pulse shows on screen: trough ${fix(trough?.max ?? NaN)}, rest ${fix(rest?.max ?? NaN)}, crest ${fix(crest?.max ?? NaN)} (keepHue predicts ${[trough, rest, crest].map((each) => fix(want(each?.e ?? NaN))).join(', ')})`);
      const hues = [trough, rest, crest].map((each) => hueOf(keepHue(/** @type {[number, number, number]} */ (linearOf('statusAttention').map((c) => c * (each?.e ?? 0))), ua.uHueLift, ua.uHueReach)));
      const own = hueOf(linearOf('statusAttention'));
      verdict(hues.every((each) => Math.abs(each - own) <= 10), `L6.6 stays pink-red, not magenta: hues ${hues.map((each) => each.toFixed(0)).join(', ')} deg against statusAttention's ${own.toFixed(0)} (clipped per channel at rest: ${hueOf(linearOf('statusAttention').map((c) => c * ua.uEmit)).toFixed(0)})`);
    }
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
