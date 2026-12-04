/**
 * L2.3 sigil-ring: the engraved bezel at the sigil radius (462), carrying per tier its Roman numeral
 * (T0 is N) and its zodiac sign (glyphs.ts, from the layout maths' sigilRing). Two draw calls:
 *
 *   - the bezel: one flat ring, a shader engraving its gold rims, an astrolabe scale of ticks and a
 *     faint ivory fill; the arc of a hovered or focused tier warms;
 *   - the glyphs: one instanced mesh of flat quads sampling the look's glyph atlas, numerals in
 *     ivory, signs in gold. A glyph ignites neon (sigilNeon, at the neon emissive level, on the bloom
 *     layer) when its tier is hovered or focused; under reduced motion the ignite is instant.
 *
 * Everything lies on y = 0 (the instances exactly, their faces a hair above). The glyph mesh is the
 * pick target: `userData.ids[instanceId]` names the tier. It fades in with the reveal.
 * The atlas is sampled through a clone that shares the look's image and is the asset's to dispose.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { RADII, S, type Sigil, type Wedge } from '../../layout/index.ts';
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

const LIFT = 0.003;
const BEZEL_IN = (RADII.sigilRing - 18) * S;
const BEZEL_OUT = (RADII.sigilRing + 22) * S;
const IGNITE_S = 0.25;
const MAX_TIERS = 12;

const bezelVertex = /* glsl */ `
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const bezelFragment = /* glsl */ `
  uniform vec3 uIvory;
  uniform vec3 uGold;
  uniform vec3 uNeon;
  uniform float uR0;
  uniform float uR1;
  uniform float uA0[${MAX_TIERS}];
  uniform float uA1[${MAX_TIERS}];
  uniform float uLight[${MAX_TIERS}];
  uniform float uReveal;
  varying vec3 vLocal;
  float line(float d, float w) {
    float f = fwidth(d);
    return 1.0 - smoothstep(w - f, w + f, abs(d));
  }
  void main() {
    float r = length(vLocal.xz);
    float a = atan(vLocal.x, -vLocal.z);
    if (a < 0.0) a += 6.28318530718;
    float u = (r - uR0) / (uR1 - uR0);
    // gold rims, an inner hairline
    float rims = line(r - uR0 - 0.012, 0.006) + line(r - uR1 + 0.012, 0.008) + line(r - uR0 - 0.05, 0.002) * 0.6;
    // the astrolabe scale on the outer band: minor ticks every 2 degrees, major every 10
    float deg = a * 57.2957795;
    float minor = line(fract(deg / 2.0 + 0.5) - 0.5, 0.06) * step(0.84, u) * step(u, 0.95);
    float major = line(fract(deg / 10.0 + 0.5) - 0.5, 0.018) * step(0.78, u) * step(u, 0.95);
    float lit = 0.0;
    for (int i = 0; i < ${MAX_TIERS}; i++) lit = max(lit, uLight[i] * step(uA0[i], a) * step(a, uA1[i]));
    vec3 col = uGold * clamp(rims + major, 0.0, 1.0) + uIvory * minor * 0.8;
    float alpha = clamp(rims + major + minor * 0.7, 0.0, 1.0) * 0.85 + 0.07;
    col = mix(col + uIvory * 0.07, col + uNeon * 0.16, lit);
    alpha = min(1.0, alpha + lit * 0.06);
    gl_FragColor = vec4(col, alpha * uReveal);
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
  uniform float uNeonLevel;
  uniform float uReveal;
  uniform float uBloomOnly;
  varying vec2 vUv;
  varying float vLit;
  varying float vKind;
  void main() {
    float ink = texture2D(uAtlas, vUv).a;
    if (ink * uReveal < 0.02) discard;
    vec3 rest = mix(uIvory, uGold, vKind) * 0.95 * (1.0 - uBloomOnly); // the bloom source sees only the neon
    vec3 col = mix(rest, uNeon * uNeonLevel, vLit);
    gl_FragColor = vec4(col, ink * uReveal);
    #include <colorspace_fragment>
  }
`;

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
  const bezelUniforms = {
    uIvory: { value: new THREE.Color() },
    uGold: { value: new THREE.Color() },
    uNeon: { value: new THREE.Color() },
    uR0: { value: BEZEL_IN },
    uR1: { value: BEZEL_OUT },
    uA0: { value: Array.from({ length: MAX_TIERS }, (_, i) => tiers[i]?.a0 ?? 9) },
    uA1: { value: Array.from({ length: MAX_TIERS }, (_, i) => tiers[i]?.a1 ?? 9) },
    uLight: { value: arcLight },
    uReveal: { value: 1 },
  };
  const bezelMaterial = new THREE.ShaderMaterial({
    name: 'sigil-ring bezel', uniforms: bezelUniforms, vertexShader: bezelVertex, fragmentShader: bezelFragment,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const bezel = new THREE.Mesh(bezelGeometry, bezelMaterial);
  bezel.name = 'sigil-ring:bezel';
  bezel.renderOrder = 2;
  bezel.layers.set(look.layers.base);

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
  const glyphUniforms = {
    uAtlas: { value: atlas },
    uIvory: { value: new THREE.Color() },
    uGold: { value: new THREE.Color() },
    uNeon: { value: new THREE.Color() },
    uNeonLevel: { value: look.emissive.neon },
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
  // L9.1 (ticket 17): in the bloom source pass only an ignited glyph's neon is drawn, so the ivory and
  // gold glyphs at rest (structure) never bloom
  glyphMesh.userData.bloomSource = (on: boolean) => void (glyphUniforms.uBloomOnly.value = on ? 1 : 0);
  const m = new THREE.Matrix4();
  glyphs.forEach((g, k) => glyphMesh.setMatrixAt(k, m.makeRotationY(g.turn).setPosition(g.world[0], 0, g.world[2])));
  glyphMesh.instanceMatrix.needsUpdate = true;
  glyphMesh.userData = { ids: glyphs.map((g) => g.tier) };
  glyphMesh.computeBoundingSphere();

  group.add(bezel, glyphMesh);
  // read-only, for a test hook: how lit each tier's glyphs and arc are now (0 at rest, 1 neon)
  group.userData.state = () => ({
    glyphs: glyphs.map((g, k) => ({ tier: g.tier, glyph: g.glyph, lit: lit[k]! })),
    arcs: Object.fromEntries(tierIds.map((id, k) => [id, arcLight[k]!])),
  });

  const setTheme = (theme: Theme) => {
    for (const u of [bezelUniforms, glyphUniforms]) {
      u.uIvory.value.copy(look.colour(theme, 'bezelIvory'));
      u.uGold.value.copy(look.colour(theme, 'bezelGold'));
      u.uNeon.value.copy(look.colour(theme, 'sigilNeon'));
    }
  };
  setTheme(props.theme);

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

