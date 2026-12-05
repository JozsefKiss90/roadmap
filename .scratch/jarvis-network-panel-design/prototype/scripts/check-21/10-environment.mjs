/**
 * The environment of the redesign (spec D8, D13 "Transparency stacking", D14 "L0 Environment" and
 * its L1.2 row, D12 ranks 6 and 7, and the Environment assertion under "Redesign-specific
 * assertions"): L0.1 void-backdrop with the background wireframe, L0.2 far-starfield, L0.3
 * nebula-veils, L0.4 shooting-star and L1.2 galaxy-fog, in the test build that draws every asset for
 * real. Measured facts only, through window.metaPanel (look, materials, measure, fingerprint, drawn,
 * probe), never pixels of a screenshot.
 *
 * THE TWO CAPS ON THE WIREFRAME, and exactly what each compares:
 *
 *   index     D12 rank 6. The look report's D12 index of the wireframe line (cyberWire at the
 *             line's emission and alpha) and of a crossing (stated as an upper bound: cyberWireHot
 *             whole, where the shader goes only part of the way to it), each against 0.4 times the
 *             faint star's D12 TARGET index (0.12), which is 0.048: luminanceLimits('backgroundWireframe').
 *
 *   measured  D8 "Luminance cap", read literally. metaPanel.measure('L0.1').max, which is the
 *             linear relative luminance (Rec. 709) of the brightest pixel of one plain render of the
 *             void alone, wireframe and void glow included, at the panel's rest camera, before
 *             bloom and the grade, against
 *                 share x capAlpha x Y(toolGreenFaint)
 *             where Y is the linear relative luminance of the palette colour D8 names for the faint
 *             catalogued star, capAlpha is D8's 0.4 (that colour over black at alpha 0.4), and share
 *             is the asset's luminanceCap (0.4 in D8's range 0.25 to 0.5). So the brightest
 *             wireframe pixel, over the void it is mixed into, is held under 40% of a flat patch of
 *             the faint star's colour at alpha 0.4. It is read at rest only: nearer the horizon the
 *             void under a line is itself lighter (see the report of the piece for those numbers).
 *
 * WHAT IS REPORTED AND NOT FAILED. D12 rank 7 asks the starfield for an index of 0.04 or less, and
 * D14 holds its brightness gain in 0.4 to 0.7, which puts its brightest star several times above
 * that. The lead's rule is to stay inside the parameter range and report the gap, so this section
 * asserts the gain's range and the bound that range allows, and prints the gap to D12 as a line that
 * starts "GAP". Everything else here fails the run when it does not hold.
 */
import { deltaE, familyOf, inRange, luminance, luminanceLimits, MATERIALS, PALETTE, SCENE_THEME, valueOf } from '../../src/look/index.ts';
import { FOG_PROFILE, fogDensity } from '../../src/assets/l1-galaxy-fog/density.ts';
import { CENTRE_RADIUS } from '../../src/layout/index.ts';
import voidLook from '../../src/look/assets/l0-void-backdrop.ts';
import starLook from '../../src/look/assets/l0-far-starfield.ts';
import nebulaLook from '../../src/look/assets/l0-nebula-veils.ts';
import streakLook from '../../src/look/assets/l0-shooting-star.ts';
import fogLook from '../../src/look/assets/l1-galaxy-fog.ts';

export const title = 'Environment: the void and its wireframe, the starfield, the veils, the streak and the fog (D8, D12 ranks 6 and 7, D13, D14)';

const CODES = ['L0.1', 'L0.2', 'L0.3', 'L0.4', 'L1.2'];
const LOOKS = { 'L0.1': voidLook, 'L0.2': starLook, 'L0.3': nebulaLook, 'L0.4': streakLook, 'L1.2': fogLook };
/** D12 rank 7, and D14's own ceiling for the nebula (the look's table has 0.04 for it; D14 L0.3 says 0.03). */
const NEBULA_MAX = 0.03;
/** D3: the environment keeps this far (CIE76) from the idle teal, and from the active and attention colours. */
const RESERVED = ['statusIdle', 'statusActive', 'statusAttention'];
const RESERVED_DE = 15;
const fixed = (/** @type {number} */ value, digits = 4) => Number(value).toFixed(digits);
const hexOf = (/** @type {string} */ key) => PALETTE[SCENE_THEME][key];

/** Everything this section reads of the five assets, in one evaluate. */
const read = (/** @type {import('playwright').Page} */ page) => page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, {
  look: window.metaPanel.look(code),
  materials: window.metaPanel.materials(code),
  drawn: window.metaPanel.drawn(code),
  print: window.metaPanel.fingerprint(code),
  probe: window.metaPanel.probe(code),
}])), CODES);

/** @param {{ visit: Function, verdict: (ok: boolean, what: string) => void, frame: Function, baseline: any }} context */
export default async function environment({ visit, verdict, frame, baseline }) {
  const fragment = baseline.metaPage.fragment; // state=mock&theme=dark&tier=high
  /** @type {any} */ let rest = null;
  /** @type {any} */ let later = null;
  /** @type {any} */ let measured = null;
  /** @type {any} */ let tier = null;
  const opened = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
    tier = await page.evaluate(() => window.metaPanel.effects().tier);
    rest = await read(page);
    measured = await page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, window.metaPanel.measure(code)])), CODES);
    await page.waitForTimeout(700);
    await frame(page);
    later = await read(page);
  });
  if (!rest || !later || !measured) throw new Error('the test build was not read');
  const missing = CODES.filter((code) => !rest[code].look || !rest[code].materials || !rest[code].drawn || !rest[code].print);
  verdict(opened.clean && tier === 'high' && missing.length === 0,
    `read on the ${tier} tier at reduced-motion rest: each of ${CODES.join(', ')} gives a look report, its materials and its fingerprint${missing.length ? `; missing for ${missing.join(', ')}` : ''}${opened.clean ? '' : `: ${opened.dirt}`}`);
  if (missing.length) return;

  // ---------- every one of the five: its family, its file's colours, off the bloom layer, away from the reserved colours ----------
  for (const code of CODES) {
    const { look, materials } = rest[code];
    const own = LOOKS[code];
    const filed = familyOf(code);
    const wanted = Object.fromEntries(Object.entries(own.colours).map(([role, key]) => [role, hexOf(key)]));
    const blooms = materials.filter((/** @type {any} */ m) => m.onBloomLayer).map((/** @type {any} */ m) => m.name);
    const mayBloom = code === 'L0.4';
    verdict(look.family === filed.family && look.alsoFamily === filed.also && JSON.stringify(look.colours) === JSON.stringify(wanted)
      && (mayBloom ? blooms.length === materials.length : blooms.length === 0),
    `${code} reports family ${look.family}${look.alsoFamily ? ` + ${look.alsoFamily}` : ''}, the colours of its look file (${Object.entries(own.colours).map(([role, key]) => `${role} ${key}`).join(', ')}), and ${mayBloom ? 'its streak on the bloom layer, as v1' : 'nothing on the bloom layer'}${blooms.length && !mayBloom ? ` (on it: ${blooms.join(', ')})` : ''}`);
    const near = Object.values(own.colours).flatMap((key) => RESERVED.map((status) => ({ key, status, by: deltaE(hexOf(key), hexOf(status)) }))).filter((each) => each.by < RESERVED_DE);
    verdict(near.length === 0, `${code}: no colour within dE ${RESERVED_DE} of the idle teal, the active cyan or the attention magenta (D3)${near.length ? `; too near: ${near.map((each) => `${each.key} to ${each.status} ${fixed(each.by, 1)}`).join(', ')}` : ''}`);
  }

  // ---------- L0.1: one draw, the curves, the two caps ----------
  {
    const { look, materials, drawn, print } = rest['L0.1'];
    const then = baseline.metaPage.assets['L0.1'].fingerprint.parts;
    const [pass] = look.passes;
    verdict(materials.length === 1 && print.parts.length === then.length && then.length === 1 && print.secondPasses.length === 0 && look.facts.additionalDrawCalls === 0,
      `L0.1 is still one drawable, "${materials[0]?.name}", with no second pass: 0 additional draw calls for the wireframe (baseline ${then.length} part)`);
    verdict(pass.side === 'back' && pass.depthTest === false && pass.depthWrite === false && pass.renderOrder === valueOrOrder() && pass.bloom === 'none' && pass.blending === 'normal',
      `L0.1 draws behind everything: back faces, no depth test or write, render order ${pass.renderOrder}, never bloomed (M01)`);
    const W = voidLook.params.wire;
    verdict(look.facts.curves <= W.maxCurves.value && look.facts.curves === look.facts.arcs + look.facts.meridians && inRange(W.arcs, look.facts.arcs) && inRange(W.meridians, look.facts.meridians),
      `the wireframe evaluates ${look.facts.curves} curves per fragment (${look.facts.arcs} arcs, ${look.facts.meridians} meridians): at most ${W.maxCurves.value} (D8)`);
    verdict(pass.lineWidthPx === W.widthPx.value && inRange(W.widthPx) && look.facts.lineFeatherPx === 1.5,
      `its lines are ${pass.lineWidthPx} CSS px wide with a ${look.facts.lineFeatherPx} px falloff (D8: 1.0 in ${W.widthPx.min} to ${W.widthPx.max}, falloff 1.5)`);

    const cap = luminanceLimits('backgroundWireframe').max;
    const line = look.states.backgroundWireframe, crossing = look.states.wireframeCrossing;
    verdict(inRange(W.alpha, line.alpha) && line.colour === 'cyberWire' && line.index <= cap && crossing.index <= cap && look.peakIndex === crossing.index && look.facts.crossingLift <= 1.5,
      `D12 rank 6, by index: a line ${fixed(line.index)} (cyberWire, emission ${line.emission}, alpha ${line.alpha} in ${W.alpha.min} to ${W.alpha.max}), a crossing at most ${fixed(crossing.index)} (the hot colour whole; the shader goes ${fixed(look.facts.crossingHotShare, 2)} of the way, a lift of ${look.facts.crossingLift} in linear luminance); the cap is 0.4 x the faint star's target = ${fixed(cap, 3)}`);
    const glow = look.states.voidGlow, glowMax = luminanceLimits('voidGlow').max;
    verdict(glow.index <= glowMax && inRange(voidLook.params.void.glow, glow.alpha), `D12 rank 7: the void glow's index ${fixed(glow.index)} is at most ${glowMax} (voidGlow, emission ${glow.emission}, share ${glow.alpha} in 0.08 to 0.25)`);

    const share = W.luminanceCap.value, faint = MATERIALS.M02.references.cap;
    const shown = share * W.capAlpha.value * luminance(hexOf(faint));
    const m = measured['L0.1'];
    verdict(inRange(W.luminanceCap) && m.max <= shown && m.max > 0,
      `D8's cap, measured: the brightest pixel of the void drawn alone at rest has luminance ${fixed(m.max, 5)} (p99 of the lit pixels ${fixed(m.p99, 5)}, ${m.path} path), at most ${share} x ${W.capAlpha.value} x Y(${faint}) = ${fixed(shown, 5)}`);

    const u = drawn.objects[0].uniforms, after = later['L0.1'].drawn.objects[0].uniforms;
    verdict(drawn.objects[0].name === 'void-backdrop:sphere' && u.uReveal === 1 && u.uDetail === 1 && look.facts.reveal === u.uReveal,
      `uReveal (${u.uReveal}) and uDetail (${u.uDetail}) are on its first object, and the wireframe's alpha is multiplied by that same reveal, so it cannot show before the void`);
    verdict(u.uHue === 0 && u.uTurn === 0 && after.uHue === 0 && after.uTurn === 0, `under reduced motion the hue and the curves hold still (uHue ${after.uHue}, uTurn ${after.uTurn}, read twice 700 ms apart)`);
  }

  // ---------- L0.2: counts, no magenta, and the gap to D12 ----------
  {
    const { look, materials, print } = rest['L0.2'];
    const P = starLook.params;
    const counts = print.parts.map((/** @type {any} */ part) => part.vertices);
    const wanted = [P.shellCount.far.value, P.shellCount.mid.value, P.shellCount.near.value];
    verdict(JSON.stringify(counts) === JSON.stringify(wanted) && materials.filter((/** @type {any} */ m) => m.visible).length === 3 && look.facts.points === wanted.reduce((a, b) => a + b, 0),
      `L0.2 draws its three shells with ${counts.join(' / ')} points, as v1 (D14)`);
    const share = look.facts.tinted / look.facts.points;
    verdict(look.facts.magenta === 0 && valueOf(P.magentaShare) === 0 && Math.abs(share - valueOf(P.tintShare)) < 0.02,
      `no star is magenta, and ${look.facts.tinted} of ${look.facts.points} (${fixed(100 * share, 1)}%) take the lavender tint, the rest starWhite (D14: 15%)`);
    const max = luminanceLimits('starfield').max;
    const allowed = { low: look.peakIndex * (P.gain.min / P.gain.value), high: look.peakIndex * (P.gain.max / P.gain.value) };
    verdict(inRange(P.gain) && look.facts.gain === P.gain.value && look.peak.alpha === Math.min(1, P.shellBrightness.near.value * P.gain.value) && look.facts.twinkle === 0,
      `its brightness gain is ${P.gain.value}, inside D14's ${P.gain.min} to ${P.gain.max}; its brightest star is drawn at alpha ${fixed(look.peak.alpha, 3)}, index ${fixed(look.peakIndex)} (the range allows ${fixed(allowed.low)} to ${fixed(allowed.high)})`);
    console.log(look.peakIndex <= max
      ? `  PASS  D12 rank 7: the starfield's index ${fixed(look.peakIndex)} is at most ${max}`
      : `  GAP   D12 rank 7 asks the starfield for an index of at most ${max}; inside D14's gain range the least is ${fixed(allowed.low)} (this build: ${fixed(look.peakIndex)}, ${fixed(look.peakIndex / max, 1)} times the ceiling). ${max} would need a gain of ${fixed(P.gain.value * (max / look.peakIndex), 3)}. Reported, not failed: the parameter range wins (the lead's rule).`);
  }

  // ---------- L0.3: three veils where they were, and D14's ceiling ----------
  {
    const { look, materials } = rest['L0.3'];
    const P = nebulaLook.params;
    verdict(materials.length === P.veils.value && look.facts.shown === P.veils.value && materials.every((/** @type {any} */ m) => m.blending === 'additive' && !m.depthWrite),
      `L0.3 draws its ${materials.length} veils on the high tier, additive, writing no depth (their positions are held by the geometry section)`);
    verdict(inRange(P.alpha) && look.peak.alpha === valueOf(P.alpha) && look.peakIndex <= NEBULA_MAX,
      `D14 L0.3: a veil's index is at most ${fixed(look.peakIndex)} (cyberWire at the top of its strength ${look.peak.emission}, peak alpha ${look.peak.alpha} in ${P.alpha.proposed.min} to ${P.alpha.proposed.max}), under ${NEBULA_MAX}`);
  }

  // ---------- L0.4: nothing under reduced motion, timing as it was ----------
  {
    const { look, materials } = rest['L0.4'];
    const P = streakLook.params;
    verdict(materials.length === 1 && !materials[0].visible && !later['L0.4'].materials[0].visible && look.facts.flying === false,
      'L0.4 draws no streak under reduced motion (read twice 700 ms apart)');
    verdict(look.facts.flightS === 1.1 && look.facts.gapFromS === 20 && look.facts.gapToS === 40 && look.facts.halfWidth === 0.0022 && inRange(P.emission.scale) && look.peak.colour === 'cyberLavender',
      `its timing and half width are v1's (a flight of ${look.facts.flightS} s every ${look.facts.gapFromS} to ${look.facts.gapToS} s, half width ${look.facts.halfWidth}); its head is cyberLavender at emission ${fixed(look.peak.emission, 2)} (glow x ${P.emission.scale.value}, in ${P.emission.scale.min} to ${P.emission.scale.max})`);
  }

  // ---------- L1.2: the profile, the centre, the index ----------
  {
    const { look, materials, probe } = rest['L1.2'];
    const P = fogLook.params;
    const profile = probe.shaderProfile;
    const off = probe.samples.filter((/** @type {any} */ s) => Math.abs(s.density - fogDensity(s.r, 1)) > 1e-12);
    const inside = probe.samples.filter((/** @type {any} */ s) => s.r < CENTRE_RADIUS);
    verdict(JSON.stringify(profile) === JSON.stringify({ ...FOG_PROFILE }) && off.length === 0 && inside.length > 0 && inside.every((/** @type {any} */ s) => s.density === 0) && probe.innerRadius >= CENTRE_RADIUS - 1e-4 && probe.breath === 1,
      `L1.2's density profile is v1's (${Object.values(profile).join(', ')}), zero at all ${inside.length} radii sampled inside the centre, no card vertex inside it, breath 1 at rest`);
    const max = luminanceLimits('fog').max;
    const one = look.states.fog, stacked = look.states.fogStacked;
    verdict(materials.length === P.cardsHigh.value && look.facts.cards === P.cardsHigh.value && inRange(P.opacity) && look.facts.opacity === valueOf(P.opacity) && look.facts.liftShare === 0.3 && one.index <= max && stacked.index <= max,
      `D12 rank 7: the fog's index is at most ${fixed(one.index)} for one card and ${fixed(stacked.index)} where its ${look.facts.cards} cards overlap (both bounds: cyberViolet whole, where the fog is ${look.facts.mixed}, ${look.facts.liftShare} of the way to it), under ${max}; uOpacity ${look.facts.opacity} in ${P.opacity.proposed.min} to ${P.opacity.proposed.max}`);
    verdict(measured['L1.2'].max > 0 && measured['L1.2'].coverage > 0.05, `the fog still draws over the disc: drawn alone it lights ${fixed(100 * measured['L1.2'].coverage, 1)}% of the panel, its brightest pixel at luminance ${fixed(measured['L1.2'].max, 5)} (the depth cue is not lost)`);
  }

  // ---------- D13: the full-view transparent layers have not grown ----------
  {
    const veils = rest['L0.3'].materials.length, cards = rest['L1.2'].materials.length;
    verdict(veils === 3 && cards === 2, `the full-view transparent layers are v1's: ${veils} veils and ${cards} fog cards on the high tier (D13)`);
  }

  // ---------- D11: the light page paints the same environment ----------
  {
    /** @type {any} */ let light = null;
    const page2 = await visit('meta.approve-test', fragment.replace('theme=dark', 'theme=light'), async (/** @type {import('playwright').Page} */ page) => { light = await read(page); });
    const differ = CODES.filter((code) => JSON.stringify(light?.[code]?.look?.colours) !== JSON.stringify(rest[code].look.colours) || light[code].look.peakIndex !== rest[code].look.peakIndex);
    verdict(page2.clean && !!light && differ.length === 0, `on the light page each of the five reports the colours and the peak index it reports on the dark page (D11)${differ.length ? `; differ: ${differ.join(', ')}` : ''}${page2.clean ? '' : `: ${page2.dirt}`}`);
  }

  // ---------- the low tier: the wireframe unchanged, the glow off, one shell, no veils, one card ----------
  {
    /** @type {any} */ let low = null;
    /** @type {any} */ let lowTier = null;
    const page3 = await visit('meta.approve-test', fragment.replace('tier=high', 'tier=low'), async (/** @type {import('playwright').Page} */ page) => {
      lowTier = await page.evaluate(() => window.metaPanel.effects().tier);
      low = await read(page);
    });
    if (!low) throw new Error('the low tier was not read');
    const a = rest['L0.1'].look, b = low['L0.1'].look;
    verdict(page3.clean && lowTier === 'low' && b.facts.curves === a.facts.curves && b.facts.wireAlpha === a.facts.wireAlpha && b.states.backgroundWireframe.index === a.states.backgroundWireframe.index && b.states.voidGlow.alpha === 0 && low['L0.1'].drawn.objects[0].uniforms.uDetail === 0,
      `low tier: the wireframe is unchanged (${b.facts.curves} curves, alpha ${b.facts.wireAlpha}, index ${fixed(b.states.backgroundWireframe.index)}), the void glow is off (D13)${page3.clean ? '' : `: ${page3.dirt}`}`);
    const shown = (/** @type {string} */ code) => low[code].materials.filter((/** @type {any} */ m) => m.visible).length;
    verdict(shown('L0.2') === 1 && shown('L0.3') === 0 && shown('L1.2') === fogLook.params.cardsLow.value, `low tier: ${shown('L0.2')} star shell, ${shown('L0.3')} veils, ${shown('L1.2')} fog card, as v1`);
  }

  // ---------- full motion: the curves turn only on the hue-drift clock, within D8's 0.02 rad ----------
  {
    /** @type {any[]} */ const samples = [];
    const page4 = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
      for (let k = 0; k < 4; k += 1) {
        await page.waitForTimeout(350);
        samples.push(await page.evaluate(() => window.metaPanel.drawn('L0.1').objects[0].uniforms));
      }
    }, { reducedMotion: 'no-preference' });
    const V = voidLook.params.void, W = voidLook.params.wire;
    const ratio = W.drift.value / V.hueDrift.value;
    const inStep = samples.every((u) => Math.abs(u.uTurn - u.uHue * ratio) < 1e-9 && Math.abs(u.uTurn) <= 0.02 + 1e-12 && Math.abs(u.uHue) <= V.hueDrift.value + 1e-12);
    const moved = new Set(samples.map((u) => u.uHue)).size > 1;
    verdict(page4.clean && inRange(W.drift) && V.hueDrift.value === 0.05 && V.hueDriftPeriod.value === 90 && inStep && moved,
      `full motion: the curves turn in step with the void's hue drift and by no more than ${W.drift.value} rad (D8: at most 0.02), on the ${V.hueDriftPeriod.value} s clock of v1 (uHue ${samples.map((u) => fixed(u.uHue, 5)).join(', ')}; uTurn ${samples.map((u) => fixed(u.uTurn, 5)).join(', ')})${page4.clean ? '' : `: ${page4.dirt}`}`);
  }
}

/** M01's render order: behind everything. */
function valueOrOrder() {
  return MATERIALS.M01.renderOrder.values.host;
}
