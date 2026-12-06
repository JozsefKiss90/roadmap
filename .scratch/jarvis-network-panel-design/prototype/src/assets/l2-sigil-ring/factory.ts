/**
 * L2.3 sigil-ring: the bezel at the sigil radius (462), carrying per tier its Roman numeral (T0 is N)
 * and its zodiac sign (glyphs.ts, from the layout maths' sigilRing). Two draw calls:
 *
 *   - the bezel: one flat ring, drawn by a shader as an instrument dial (v2, the cyberspace redesign,
 *     spec D5, D10 and D14; material family M03): two 1 px cyberViolet rim contours, an inner
 *     cyberLavender hairline, and a scale of cyberLavender hairline ticks, minor every 2 degrees and
 *     major every 10, over a cyberSurface fill inside the no-colour-surface cap. Every line is measured
 *     in screen pixels (the look's line chunk). The arc of a hovered or focused tier takes a sigilNeon
 *     light, tier identity, on its lines only: inside the arc each line IS sigilNeon at its own alpha
 *     and width (fix round 1: replaced, no longer mixed over the violet into a tan); its face stays
 *     the surface. Major ticks sit above minor ones in alpha;
 *   - the glyphs (family M05, tier identity): one instanced mesh of flat quads sampling the look's
 *     glyph atlas, numerals in ivory, signs in gold. A glyph ignites neon (sigilNeon, scaled to its D12
 *     index, on the bloom layer) when its tier is hovered or focused; under reduced motion the ignite
 *     is instant. Only an ignited glyph blooms: `userData.bloomSource` blanks the glyphs at rest in the
 *     bloom source pass.
 *
 * Everything lies on y = 0 (the instances exactly, their faces a hair above). The glyph mesh is the
 * pick target: `userData.ids[instanceId]` names the tier. It fades in with the reveal.
 * The atlas is sampled through a clone that shares the look's image and is the asset's to dispose.
 * Its numbers are in src/look/assets/l2-sigil-ring.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { RADII, S, type Sigil, type Wedge } from '../../layout/index.ts';
import { attachLook, emissionOf, lineGlsl, valueOf } from '../../look/index.ts';
import own from '../../look/assets/l2-sigil-ring.ts';
import { followPixelRatio } from '../l2-tier-plate/screen.ts';
import { approach, wedgeLook } from '../l2-tier-plate/states.ts';
import { sigilGlyphs } from './glyphs.ts';

export interface SigilRingProps extends AssetProps {
  /** One per tier, as sigilRing(layout) gives them. */
  sigils: readonly Sigil[];
  /** The wedges, for the bezel's lit arcs (the notes wedge is ignored). */
  wedges: readonly Wedge[];
  /** A glyph's side, in world units. */
  glyphSize?: number;
}

const B = own.params.bezel, G = own.params.glyph;
const LIFT = 0.003;
const BEZEL_IN = (RADII.sigilRing - 18) * S;
const BEZEL_OUT = (RADII.sigilRing + 22) * S;
const IGNITE_S = G.igniteS.value;
const MAX_TIERS = 12;

const bezelVertex = /* glsl */ `
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const bezelFragment = /* glsl */ `
  ${lineGlsl}
  uniform vec3 uSurface;
  uniform vec3 uRim;
  uniform vec3 uTick;
  uniform vec3 uNeon;
  uniform float uR0;
  uniform float uR1;
  uniform float uA0[${MAX_TIERS}];
  uniform float uA1[${MAX_TIERS}];
  uniform float uLight[${MAX_TIERS}];
  uniform float uReveal;
  uniform float uPixelRatio;
  uniform vec4 uAlpha;      // rims, minor ticks, major ticks, the inner hairline
  uniform vec3 uWidthPx;    // rims, ticks, the feather
  uniform float uEmission;
  uniform float uFill;      // the fill's alpha: the same on a lit arc, which lights its lines only
  uniform float uLitLevel;  // a lit arc's lines: sigilNeon at this level, in place of their own colour
  uniform float uTickMinorDeg; // a minor tick every this many degrees
  uniform float uTickMajorDeg; // a major tick every this many degrees
  varying vec3 vLocal;
  void main() {
    float r = length(vLocal.xz);
    float a = atan(vLocal.x, -vLocal.z);
    if (a < 0.0) a += 6.28318530718;
    float u = (r - uR0) / (uR1 - uR0);
    float feather = uWidthPx.z * uPixelRatio;
    // two rim contours, and an inner hairline
    float rimPx = uWidthPx.x * uPixelRatio, tickPx = uWidthPx.y * uPixelRatio;
    float rims = max(lookLine(r - uR0 - 0.012, rimPx, feather), lookLine(r - uR1 + 0.012, rimPx, feather));
    float hair = lookLine(r - uR0 - 0.05, tickPx, feather);
    // the scale on the outer band: minor ticks every 2 degrees, major every 10. Each family is the zero
    // set of a sine of the angle, so the field is smooth everywhere, across the angle's seam too.
    float deg = a * 57.2957795;
    float fu = fwidth(u);
    float outer = 1.0 - smoothstep(0.95 - fu, 0.95 + fu, u);
    float minor = lookLine(sin(deg * 3.141592653589793 / uTickMinorDeg), tickPx, feather) * smoothstep(0.84 - fu, 0.84 + fu, u) * outer;
    float major = lookLine(sin(deg * 3.141592653589793 / uTickMajorDeg), tickPx, feather) * smoothstep(0.78 - fu, 0.78 + fu, u) * outer;
    float lit = 0.0;
    for (int i = 0; i < ${MAX_TIERS}; i++) lit = max(lit, uLight[i] * step(uA0[i], a) * step(a, uA1[i]));

    // the lines over the fill, as straight alpha
    float rimA = rims * uAlpha.x, tickA = max(max(minor * uAlpha.y, major * uAlpha.z), hair * uAlpha.w);
    float lineA = max(rimA, tickA);
    // inside a lit arc the lines are sigilNeon itself: the colour is replaced, never mixed with the violet
    // or the lavender (a mix of the two reads as a dull tan); the alpha and the width stay the line's own
    vec3 own = (uRim * rimA + uTick * tickA) / max(rimA + tickA, 1e-5) * uEmission;
    vec3 lineCol = mix(own, uNeon * uLitLevel, lit);
    float fillA = uFill * (1.0 - lineA);
    float alpha = lineA + fillA;
    gl_FragColor = vec4((lineCol * lineA + uSurface * fillA) / max(alpha, 1e-5), alpha * uReveal);
    #include <colorspace_fragment>
  }
`;

/** The glyph quads' shaders, shared with L5.4 tier-icon. */
export const glyphVertex = /* glsl */ `
  attribute vec4 aRect;
  attribute float aLit;
  attribute float aKind;
  varying vec2 vUv;
  varying float vLit;
  varying float vKind;
  void main() {
    vUv = mix(aRect.xy, aRect.zw, uv);
    vLit = aLit;
    vKind = aKind;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

export const glyphFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uIvory;
  uniform vec3 uGold;
  uniform vec3 uNeon;
  uniform float uRestLevel;
  uniform float uNeonLevel;
  uniform float uReveal;
  uniform float uBloomOnly;
  varying vec2 vUv;
  varying float vLit;
  varying float vKind;
  void main() {
    float ink = texture2D(uAtlas, vUv).a;
    if (ink * uReveal < 0.02) discard;
    vec3 rest = mix(uIvory, uGold, vKind) * uRestLevel * (1.0 - uBloomOnly); // the bloom source sees only the neon
    vec3 col = mix(rest, uNeon * uNeonLevel, vLit);
    gl_FragColor = vec4(col, ink * uReveal);
    #include <colorspace_fragment>
  }
`;

/**
 * Whether a glyph mesh's bloom-source hook really blanks the glyphs at rest: calls it on and off and
 * reads back the uniform the glyph shader multiplies the rest colour by (1 - uBloomOnly), restoring
 * the value it found. False for a missing or a no-op hook. Shared with L5.4.
 */
export function bloomSourceBlanks(mesh: THREE.Object3D, uniform: { value: number }): boolean {
  const hook = mesh.userData.bloomSource as ((on: boolean) => void) | undefined;
  if (typeof hook !== 'function') return false;
  const was = uniform.value;
  hook(true);
  const on = uniform.value;
  hook(false);
  const off = uniform.value;
  uniform.value = was;
  return on === 1 && off === 0 && glyphFragment.includes('(1.0 - uBloomOnly)');
}

export const createSigilRing: AssetFactory<SigilRingProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l2-sigil-ring';
  const tiers = props.wedges.filter((w) => !w.notes).slice(0, MAX_TIERS);
  const tierIds = tiers.map((w) => w.id);
  const wedgeIds = props.wedges.map((w) => w.id);

  // ---- the bezel ----
  const bezelGeometry = new THREE.RingGeometry(BEZEL_IN, BEZEL_OUT, 256, 1);
  bezelGeometry.rotateX(-Math.PI / 2);
  bezelGeometry.translate(0, LIFT * 0.5, 0);
  const arcLight = new Array<number>(MAX_TIERS).fill(0);
  const tickAlphaMinor = valueOf(B.tickAlphaMinor), tickAlphaMajor = valueOf(B.tickAlphaMajor);
  const tickAlpha = Math.max(tickAlphaMinor, tickAlphaMajor), rimAlpha = valueOf(B.rimAlpha), hairlineAlpha = valueOf(B.hairlineAlpha);
  const litLineLevel = emissionOf(B.litLineEmission);
  const bezelUniforms = {
    uSurface: { value: new THREE.Color() },
    uRim: { value: new THREE.Color() },
    uTick: { value: new THREE.Color() },
    uNeon: { value: new THREE.Color() },
    uR0: { value: BEZEL_IN },
    uR1: { value: BEZEL_OUT },
    uA0: { value: Array.from({ length: MAX_TIERS }, (_, i) => tiers[i]?.a0 ?? 9) },
    uA1: { value: Array.from({ length: MAX_TIERS }, (_, i) => tiers[i]?.a1 ?? 9) },
    uLight: { value: arcLight },
    uReveal: { value: 1 },
    uPixelRatio: { value: 1 },
    uAlpha: { value: new THREE.Vector4(rimAlpha, tickAlphaMinor, tickAlphaMajor, hairlineAlpha) },
    uWidthPx: { value: new THREE.Vector3(valueOf(B.rimWidthPx), valueOf(B.tickWidthPx), valueOf(B.featherPx)) },
    uEmission: { value: emissionOf(B.lineEmission) },
    uFill: { value: valueOf(B.fillAlpha) },
    uLitLevel: { value: litLineLevel },
    uTickMinorDeg: { value: B.tickMinorDeg.value },
    uTickMajorDeg: { value: B.tickMajorDeg.value },
  };
  const bezelMaterial = new THREE.ShaderMaterial({
    name: 'sigil-ring bezel', uniforms: bezelUniforms, vertexShader: bezelVertex, fragmentShader: bezelFragment,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const bezel = new THREE.Mesh(bezelGeometry, bezelMaterial);
  bezel.name = 'sigil-ring:bezel';
  bezel.renderOrder = 2;
  bezel.layers.set(look.layers.base);
  followPixelRatio(bezel, bezelUniforms.uPixelRatio);

  // ---- the glyphs ----
  const glyphs = sigilGlyphs(props.sigils);
  const size = props.glyphSize ?? 0.26;
  const glyphGeometry = new THREE.PlaneGeometry(size, size);
  glyphGeometry.rotateX(-Math.PI / 2);
  glyphGeometry.translate(0, LIFT, 0);
  const rects = new Float32Array(glyphs.length * 4), lit = new Float32Array(glyphs.length), kinds = new Float32Array(glyphs.length);
  glyphs.forEach((g, k) => {
    const cell = look.glyph(g.glyph);
    rects.set([cell.u0, cell.v0, cell.u1, cell.v1], k * 4);
    kinds[k] = g.kind === 'zodiac' ? 1 : 0;
  });
  const litAttribute = new THREE.InstancedBufferAttribute(lit, 1);
  litAttribute.setUsage(THREE.DynamicDrawUsage);
  glyphGeometry.setAttribute('aRect', new THREE.InstancedBufferAttribute(rects, 4));
  glyphGeometry.setAttribute('aLit', litAttribute);
  glyphGeometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1));
  const atlas = look.textures.glyphAtlas!.clone();
  atlas.name = 'l2-sigil-ring:glyphAtlas';
  atlas.needsUpdate = true;
  const ignited = emissionOf(G.ignited);
  const glyphUniforms = {
    uAtlas: { value: atlas },
    uIvory: { value: new THREE.Color() },
    uGold: { value: new THREE.Color() },
    uNeon: { value: new THREE.Color() },
    uRestLevel: { value: G.restLevel.value },
    uNeonLevel: { value: ignited },
    uReveal: { value: 1 },
    uBloomOnly: { value: 0 },
  };
  const glyphMaterial = new THREE.ShaderMaterial({
    name: 'sigil-ring glyphs', uniforms: glyphUniforms, vertexShader: glyphVertex, fragmentShader: glyphFragment,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const glyphMesh = new THREE.InstancedMesh(glyphGeometry, glyphMaterial, glyphs.length);
  glyphMesh.name = 'sigil-ring:glyphs';
  glyphMesh.renderOrder = 3;
  glyphMesh.frustumCulled = false;
  glyphMesh.layers.set(look.layers.base);
  glyphMesh.layers.enable(look.layers.bloom);
  const m = new THREE.Matrix4();
  glyphs.forEach((g, k) => glyphMesh.setMatrixAt(k, m.makeRotationY(g.turn).setPosition(g.world[0], 0, g.world[2])));
  glyphMesh.instanceMatrix.needsUpdate = true;
  // the pick target's element names
  glyphMesh.userData.ids = glyphs.map((g) => g.tier);
  // L9.1 (ticket 17): in the bloom source pass only an ignited glyph's neon is drawn, so the ivory and
  // gold glyphs at rest never bloom. (v1 set this hook and then replaced userData, which dropped it.)
  glyphMesh.userData.bloomSource = (on: boolean) => void (glyphUniforms.uBloomOnly.value = on ? 1 : 0);
  glyphMesh.computeBoundingSphere();

  group.add(bezel, glyphMesh);
  // read-only, for a test hook: how lit each tier's glyphs and arc are now (0 at rest, 1 neon)
  // It also carries, not enumerable (so nothing that serialises the state sees it), the glyph mesh's
  // bloom-source hook, for a measured check of its effect inside the page (scripts/check-21/25-substrate.mjs).
  group.userData.state = () => Object.defineProperty({
    glyphs: glyphs.map((g, k) => ({ tier: g.tier, glyph: g.glyph, lit: lit[k]! })),
    arcs: Object.fromEntries(tierIds.map((id, k) => [id, arcLight[k]!])),
  }, 'bloomSource', { value: glyphMesh.userData.bloomSource, enumerable: false });

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    bezelUniforms.uSurface.value.copy(look.colour(theme, own.colours.surface));
    bezelUniforms.uRim.value.copy(look.colour(theme, own.colours.rim));
    bezelUniforms.uTick.value.copy(look.colour(theme, own.colours.tick));
    bezelUniforms.uNeon.value.copy(look.colour(theme, own.colours.ignited));
    glyphUniforms.uIvory.value.copy(look.colour(theme, own.colours.numeral));
    glyphUniforms.uGold.value.copy(look.colour(theme, own.colours.sign));
    glyphUniforms.uNeon.value.copy(look.colour(theme, own.colours.ignited));
  };
  setTheme(props.theme);

  // the look report: the peak is an ignited glyph while one is lit, else the ivory numeral at rest
  const restPeak = () => ({ role: 'numeral', colour: own.colours.numeral, emission: G.restLevel.value, alpha: glyphUniforms.uReveal.value });
  const ignitedPeak = (level = 1) => ({ role: 'glyph, ignited', colour: own.colours.ignited, emission: ignited * level, alpha: glyphUniforms.uReveal.value });
  attachLook(group, () => {
    const most = lit.reduce((best, each) => Math.max(best, each), 0);
    return {
      family: 'M03',
      alsoFamily: 'M05',
      theme,
      colours: { ...own.colours },
      peak: most > 0.5 ? ignitedPeak(most) : restPeak(),
      states: {
        rest: restPeak(),
        tierGlyphIgnited: ignitedPeak(),
        tick: { role: 'tick', colour: own.colours.tick, emission: emissionOf(B.lineEmission), alpha: tickAlpha * bezelUniforms.uReveal.value },
        minorTick: { role: 'tick', colour: own.colours.tick, emission: emissionOf(B.lineEmission), alpha: tickAlphaMinor * bezelUniforms.uReveal.value },
        rim: { role: 'rim', colour: own.colours.rim, emission: emissionOf(B.lineEmission), alpha: rimAlpha * bezelUniforms.uReveal.value },
        // a lit arc's rim: sigilNeon itself in place of the violet, at the rim's own alpha
        litRim: { role: 'rim, lit', colour: own.colours.ignited, emission: litLineLevel, alpha: rimAlpha * bezelUniforms.uReveal.value },
      },
      facts: {
        tickAlpha,
        tickAlphaMinor,
        tickAlphaMajor,
        hairlineAlpha,
        rimAlpha,
        litLine: 'replaced by sigilNeon inside a lit arc, never mixed',
        fillAlpha: valueOf(B.fillAlpha),
        litFaceAlpha: valueOf(B.fillAlpha),
        fillHue: own.colours.surface,
        // read back from the uniforms the bezel shader draws its ticks with
        minorTickDegrees: bezelUniforms.uTickMinorDeg.value,
        majorTickDegrees: bezelUniforms.uTickMajorDeg.value,
        passOpacity: 'the bezel pass: its brightest line\'s alpha; a lit arc keeps each line\'s own alpha, so it does not change with the state',
        igniteS: IGNITE_S,
        glyphsIgnited: lit.filter((each) => each > 0.5).length,
        bloomSourceBlanksRest: bloomSourceBlanks(glyphMesh, glyphUniforms.uBloomOnly),
      },
      passes: {
        'sigil-ring:bezel': { opacity: Math.max(rimAlpha, tickAlpha) * bezelUniforms.uReveal.value, lineWidthPx: valueOf(B.rimWidthPx) },
        'sigil-ring:glyphs': { opacity: glyphUniforms.uReveal.value },
      },
    };
  });

  return {
    group,
    pick: [glyphMesh],
    update(dt: number, state: AssetState) {
      const reveal = (state as AssetState & { reveal?: number }).reveal ?? 1;
      const fade = Math.max(0, Math.min(1, (reveal - 0.45) / 0.55));
      bezelUniforms.uReveal.value = fade;
      glyphUniforms.uReveal.value = fade;
      const on = (id: string) => { const mode = wedgeLook(id, state, wedgeIds); return mode === 'focused' || mode === 'hover' ? 1 : 0; };
      tierIds.forEach((id, k) => (arcLight[k] = approach(arcLight[k]!, on(id), dt, IGNITE_S, state.reduced)));
      let changed = false;
      glyphs.forEach((g, k) => {
        const next = approach(lit[k]!, on(g.tier), dt, IGNITE_S, state.reduced);
        if (next !== lit[k]) { lit[k] = next; changed = true; }
      });
      if (changed) litAttribute.needsUpdate = true;
    },
    setTheme,
    dispose() {
      group.remove(bezel, glyphMesh);
      bezelGeometry.dispose();
      bezelMaterial.dispose();
      glyphGeometry.dispose();
      glyphMaterial.dispose();
      glyphMesh.dispose();
      atlas.dispose();
    },
  };
};
