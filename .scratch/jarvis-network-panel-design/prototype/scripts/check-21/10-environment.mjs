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
 *   measured  D8 "Luminance cap", read literally: the WHOLE pixel, void included. metaPanel.measure
 *             ('L0.1').max, which is the linear relative luminance (Rec. 709) of the brightest pixel
 *             of one plain render of the void alone, wireframe and void glow included, before bloom
 *             and the grade, against
 *                 share x capAlpha x Y(toolGreenFaint)
 *             where Y is the linear relative luminance of the palette colour D8 names for the faint
 *             catalogued star, capAlpha is D8's 0.4 (that colour over black at alpha 0.4), and share
 *             is the asset's luminanceCap, which must be 0.4: the share D14's Accept cell and D12
 *             rank 6 name (D8's own range is 0.25 to 0.5). It is read at ten cameras, each reached by
 *             dragging the panel as a person does: the rest camera; the shallow polar limit (1.2
 *             rad, where the void under a line is lightest) at azimuths 0, 0.8, -0.8, 1.57, 3.14 and
 *             -1.57; the camera facing the convergence point (polar 0.957, azimuth 0.35) and the one
 *             facing away from it (0.957, 2.8); the top-down limit (0.18 rad); and the rest camera
 *             and the 1.2 limit again at DPR 2. The renderer string is printed with the figures, and
 *             a NOTE is printed where the margin under the cap is under 10%, since the figures move
 *             a little from one renderer to another.
 *
 *   lift      What the lines themselves add. The same render with the wireframe switched off
 *             through the asset's test seam (probe().showWire(false)): the void alone. At rest the
 *             wireframe must lift the brightest pixel by a documented margin (LIFT_FLOOR), so an
 *             invisible wireframe fails. The lift (max with lines minus max without) is printed at
 *             every camera beside 0.4 x capAlpha x Y(toolGreenFaint), D12's own share, as an
 *             estimate of the lines' own light against the faint star's (the two maxima need not
 *             be the same pixel, so it is printed, not asserted).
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
/**
 * At rest the wireframe must lift the brightest pixel of the void by at least this much linear
 * luminance: under half of what it adds in this build (0.0039 at rest on SwiftShader), and well above
 * what the readback's rounding can make (one 8-bit step of the void's colour is under 0.0003 there).
 */
const LIFT_FLOOR = 0.0015;
/** The cameras the measured cap is read at: the rest camera and the controls' polar limits (rad), and the DPR. */
const CAMERAS = [
  { name: 'rest', polar: null, azimuth: 0, scale: 1 },
  { name: 'polar 1.2 (shallow limit)', polar: 1.2, azimuth: 0, scale: 1 },
  { name: 'polar 1.2 at azimuth 0.8', polar: 1.2, azimuth: 0.8, scale: 1 },
  { name: 'polar 1.2 at azimuth -0.8', polar: 1.2, azimuth: -0.8, scale: 1 },
  { name: 'polar 1.2 at azimuth 1.57', polar: 1.2, azimuth: 1.57, scale: 1 },
  { name: 'polar 1.2 at azimuth 3.14', polar: 1.2, azimuth: 3.14, scale: 1 },
  { name: 'polar 1.2 at azimuth -1.57', polar: 1.2, azimuth: -1.57, scale: 1 },
  { name: 'facing the convergence point (0.957, 0.35)', polar: 0.957, azimuth: 0.35, scale: 1 },
  { name: 'facing away from it (0.957, 2.8)', polar: 0.957, azimuth: 2.8, scale: 1 },
  { name: 'polar 0.18 (top-down limit)', polar: 0.18, azimuth: 0, scale: 1 },
  { name: 'rest at DPR 2', polar: null, azimuth: 0, scale: 2 },
  { name: 'polar 1.2 at DPR 2', polar: 1.2, azimuth: 0, scale: 2 },
];
const fixed = (/** @type {number} */ value, digits = 4) => Number(value).toFixed(digits);

/**
 * Turns the panel's camera to a polar angle and an azimuth by dragging on the canvas, as a person
 * does (OrbitControls: a drag of dx px turns the azimuth by 2 pi x rotateSpeed x dx / height), and
 * returns the camera it reached.
 * @param {import('playwright').Page} page
 */
async function orbitTo(page, polar, azimuth) {
  const box = await page.evaluate(() => { const r = document.querySelector('[data-region=centre] canvas, canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const perRad = box.h / (2 * Math.PI * 0.55);
  for (let i = 0; i < 6; i += 1) {
    const c = await page.evaluate(() => window.metaPanel.state().camera);
    let da = azimuth - c.azimuth;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    const dp = polar - c.polar;
    if (Math.abs(da) < 0.01 && Math.abs(dp) < 0.01) break;
    const dx = Math.max(-box.w * 0.45, Math.min(box.w * 0.45, -da * perRad));
    const dy = Math.max(-box.h * 0.45, Math.min(box.h * 0.45, -dp * perRad));
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let s = 1; s <= 20; s += 1) await page.mouse.move(cx + (dx * s) / 20, cy + (dy * s) / 20);
    await page.mouse.up();
    await page.waitForTimeout(900);
  }
  return page.evaluate(() => window.metaPanel.state().camera);
}

/** measure('L0.1') with the wireframe, and the same render without it (the asset's test seam). */
const measureWire = (/** @type {import('playwright').Page} */ page) => page.evaluate(() => {
  const withLines = window.metaPanel.measure('L0.1');
  const seam = window.metaPanel.probe('L0.1');
  seam.showWire(false);
  try {
    return { withLines, voidOnly: window.metaPanel.measure('L0.1') };
  } finally {
    seam.showWire(true);
  }
});
const hexOf = (/** @type {string} */ key) => PALETTE[SCENE_THEME][key];
/** The WebGL renderer string of the page's browser, recorded with the measured figures. */
const rendererOf = () => {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'no WebGL 2';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
};

/** Everything this section reads of the five assets, in one evaluate. */
const read = (/** @type {import('playwright').Page} */ page) => page.evaluate((codes) => Object.fromEntries(codes.map((code) => [code, {
  look: window.metaPanel.look(code),
  materials: window.metaPanel.materials(code),
  drawn: window.metaPanel.drawn(code),
  print: window.metaPanel.fingerprint(code),
  probe: window.metaPanel.probe(code),
  camera: window.metaPanel.state().camera,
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
    verdict(share === 0.4 && inRange(W.luminanceCap), `the measured cap uses the share D14 L0.1 and D12 rank 6 name: luminanceCap ${share} (D8's range ${W.luminanceCap.min} to ${W.luminanceCap.max})`);
    // D8: family B converges toward a point below and behind the disc, as the rest camera sees it
    {
      const point = [look.facts.convergePointX, look.facts.convergePointY, look.facts.convergePointZ], cam = rest['L0.1'].camera;
      const toCamera = [Math.sin(cam.polar) * Math.sin(cam.azimuth), Math.cos(cam.polar), Math.sin(cam.polar) * Math.cos(cam.azimuth)];
      const facing = -(point[0] * toCamera[0] + point[1] * toCamera[1] + point[2] * toCamera[2]);
      verdict(point[1] < 0 && facing > 0.5,
        `D8: the meridians converge toward a point below the horizon (elevation ${fixed(Math.asin(point[1]) * 180 / Math.PI, 1)} degrees) on the far side of the disc from the rest camera (cosine ${fixed(facing, 3)} between the point and the rest camera's view toward the disc), and the half through its antipode fades (dot ${look.facts.antipodeFadeFrom} to ${look.facts.antipodeFadeTo})`);
    }
    const yFaint = luminance(hexOf(faint));
    const shown = share * W.capAlpha.value * yFaint;
    const ownShare = 0.4 * W.capAlpha.value * yFaint;
    /** @type {string | null} */ let renderer = null;
    let worst = 0;
    for (const camera of CAMERAS) {
      /** @type {any} */ let got = null;
      /** @type {any} */ let at = null;
      const opened2 = await visit('meta.approve-test', fragment, async (/** @type {import('playwright').Page} */ page) => {
        if (!renderer) renderer = await page.evaluate(rendererOf);
        at = camera.polar === null ? await page.evaluate(() => window.metaPanel.state().camera) : await orbitTo(page, camera.polar, camera.azimuth);
        await frame(page);
        got = await measureWire(page);
      }, { scale: camera.scale });
      if (!got || !at) { verdict(false, `D8's cap at ${camera.name}: not measured${opened2.clean ? '' : `: ${opened2.dirt}`}`); continue; }
      const m = got.withLines, lift = got.withLines.max - got.voidOnly.max;
      const reached = camera.polar === null || Math.abs(at.polar - camera.polar) < 0.02;
      verdict(opened2.clean && reached && inRange(W.luminanceCap) && m.max <= shown && m.max > 0,
        `D8's cap, measured at ${camera.name} (polar ${fixed(at.polar, 3)}, azimuth ${fixed(at.azimuth, 3)}, ${m.width} x ${m.height} device px, ${m.path} path): the brightest pixel of the void drawn alone, lines included, has luminance ${fixed(m.max, 5)}, at most ${share} x ${W.capAlpha.value} x Y(${faint}) = ${fixed(shown, 5)}${opened2.clean ? '' : `: ${opened2.dirt}`}`);
      worst = Math.max(worst, m.max);
      if (m.max > 0.9 * shown) console.log(`  NOTE  at ${camera.name} the margin under the cap is ${fixed(100 * (1 - m.max / shown), 1)}%, under 10% (renderer: ${renderer})`);
      console.log(`  NOTE  at ${camera.name} the void alone peaks at ${fixed(got.voidOnly.max, 5)}; the lines lift the peak by ${fixed(lift, 5)} (D12's own share, 0.4 x ${W.capAlpha.value} x Y(${faint}), is ${fixed(ownShare, 5)})`);
      if (camera.name === 'rest') {
        verdict(lift >= LIFT_FLOOR,
          `the wireframe is there: at rest it lifts the void's brightest pixel by ${fixed(lift, 5)} (from ${fixed(got.voidOnly.max, 5)} with the lines switched off to ${fixed(m.max, 5)}), at least ${LIFT_FLOOR}`);
      }
    }

    console.log(`  NOTE  the brightest pixel over all ${CAMERAS.length} cameras is ${fixed(worst, 5)} against the cap ${fixed(shown, 5)}: a margin of ${fixed(100 * (1 - worst / shown), 1)}%, measured on ${renderer}`);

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
    const crest = look.states.starfieldTwinklePeak;
    verdict(look.states.starfield.index === look.peakIndex && crest.index >= look.peakIndex && crest.alpha === Math.min(1, look.peak.alpha * look.facts.twinkleCrest),
      `it also reports its brightest star at the full-motion twinkle's crest: alpha ${fixed(crest.alpha, 3)} (x ${fixed(look.facts.twinkleCrest, 3)} of rest), index ${fixed(crest.index)}`);
    console.log(crest.index <= max
      ? `  PASS  D12 rank 7: the starfield's index ${fixed(crest.index)} at the twinkle's crest is at most ${max}`
      : `  GAP   D12 rank 7 asks the starfield for an index of at most ${max}; its brightest star reaches ${fixed(crest.index)} at the full-motion twinkle's crest (${fixed(crest.index / max, 1)} times the ceiling; ${fixed(look.peakIndex)} at rest, ${fixed(look.peakIndex / max, 1)} times). Inside D14's gain range the least at rest is ${fixed(allowed.low)}; ${max} at the crest would need a gain of ${fixed(P.gain.value * (max / crest.index), 3)}. Reported, not failed: the parameter range wins (the lead's rule).`);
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

  // ---------- D12: rank 6 above rank 7? reported, not failed (the lead balances the panel) ----------
  {
    const wire = rest['L0.1'].look.states;
    const six = { line: wire.backgroundWireframe.index, crossing: wire.wireframeCrossing.index };
    const seven = {
      'fog, one card': rest['L1.2'].look.states.fog.index,
      'fog, two cards': rest['L1.2'].look.states.fogStacked.index,
      'void glow': wire.voidGlow.index,
      nebula: rest['L0.3'].look.peakIndex,
      starfield: rest['L0.2'].look.peakIndex,
    };
    const above = Object.entries(seven).filter(([, index]) => index > six.line);
    console.log(above.length === 0
      ? `  PASS  D12 order: every rank 7 index is under the wireframe line's ${fixed(six.line)} (rank 6)`
      : `  ORDER D12 asks rank 6 (the wireframe: a line ${fixed(six.line)}, a crossing at most ${fixed(six.crossing)}) to sit above rank 7, but ${above.map(([name, index]) => `${name} ${fixed(index)}`).join(', ')} ${above.length > 1 ? 'are' : 'is'} above the line. The fog's two figures are upper bounds (cyberViolet whole, where it draws a mix 0.3 of the way from cyberVoidViolet); the starfield's is its GAP above. Reported, not failed: every value is inside its own range, and the lead balances ranks 6 and 7 at integration.`);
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
