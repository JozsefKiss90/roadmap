/**
 * L0.3 nebula-veils: distant depth veils, three large billboards of violet haze at a near-invisible
 * alpha (redesign spec D14 L0.3: no magenta, no teal), one draw call each. Each is a domain-warped noise field under a ragged soft edge, set far
 * out on the sky below the horizon (where the panel's camera looks past the disc) and turned to face
 * the panel's centre, so from anywhere near it the veil is seen face on.
 *
 * - Motion: the noise drifts and curls slowly (a full change takes minutes). Reduced motion: still.
 * - Low tier: off (look.effects.low.nebula).
 *
 * Colours come only from the shared look, and its numbers from src/look/assets/l0-nebula-veils.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { attachLook, valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l0-nebula-veils.ts';
import { sceneBlend } from '../../look/blend.ts';

export interface NebulaVeilsProps extends AssetProps {
  /** How far out the veils hang; inside the void backdrop (radius 90). */
  distance?: number;
}

interface VeilSpec {
  name: string;
  /** A colour role of the look file. */
  colour: keyof typeof own.colours;
  /** Azimuth from -z toward +x, and elevation, in degrees. */
  azimuth: number;
  elevation: number;
  size: readonly [number, number];
  roll: number;
  seed: number;
}

// The names are v1's, kept because the object names identify the drawables to the checks and the
// baseline; the colours they once named are gone (see `colour`).
const VEILS: readonly VeilSpec[] = [
  { name: 'magenta', colour: 'veil', azimuth: -28, elevation: -30, size: [78, 46], roll: 0.35, seed: 1.7 },
  { name: 'teal', colour: 'deep', azimuth: 34, elevation: -42, size: [70, 40], roll: -0.5, seed: 7.3 },
  { name: 'magenta-far-side', colour: 'veil', azimuth: 165, elevation: -24, size: [60, 34], roll: 0.9, seed: 12.9 },
];
const P = own.params;
/** Peak alpha: near-invisible, so the veils give the void depth and never compete with the disc or the wireframe. */
const ALPHA = valueOf(P.alpha);
/** The colour's strength follows the noise between these two. */
const STRENGTH = [P.strengthFloor.value, P.strengthFloor.value + P.strengthSwing.value] as const;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  uniform float uAlpha;
  uniform float uTime;
  uniform float uSeed;
  uniform float uAspect;
  uniform vec2 uStrength;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0, amp = 0.5;
    for (int i = 0; i < 5; i++) { sum += amp * noise(p); p = p * 2.03 + vec2(1.7, 9.2); amp *= 0.5; }
    return sum;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
    vec2 q = p * 1.6 + vec2(uSeed);
    float t = uTime;
    vec2 warp = vec2(fbm(q + vec2(t * 0.018, 0.0)), fbm(q + vec2(5.2, 1.3) - vec2(0.0, t * 0.014)));
    float n = fbm(q + warp * 1.8 + vec2(t * 0.006, -t * 0.004));
    vec2 d = (vUv - 0.5) * 2.0;
    float edge = length(d) + (n - 0.5) * 0.55;
    // a ragged soft edge, and a window that is zero at the quad's border so no straight edge shows
    float body = smoothstep(0.95, 0.15, edge) * smoothstep(1.0, 0.7, max(abs(d.x), abs(d.y)));
    float a = body * smoothstep(0.3, 0.8, n) * uAlpha;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColour * mix(uStrength.x, uStrength.y, n), a);
    #include <colorspace_fragment>
  }
`;

const toRad = THREE.MathUtils.degToRad;

export const createNebulaVeils: AssetFactory<NebulaVeilsProps> = (props, look) => {
  const distance = props.distance ?? 74;
  const time = { value: 0 };
  const alpha = { value: ALPHA };
  const strength = { value: new THREE.Vector2(STRENGTH[0], STRENGTH[1]) };
  const group = new THREE.Group();
  group.name = 'l0-nebula-veils';
  const parts = VEILS.map((spec, i) => {
    const geometry = new THREE.PlaneGeometry(spec.size[0], spec.size[1]);
    const material = new THREE.ShaderMaterial({
      name: `nebula-veils:${spec.name}`,
      uniforms: {
        uColour: { value: new THREE.Color() },
        uAlpha: alpha,
        uTime: time,
        uSeed: { value: spec.seed },
        uAspect: { value: spec.size[0] / spec.size[1] },
        uStrength: strength,
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `nebula-veils:${spec.name}`;
    const a = toRad(spec.azimuth), e = toRad(spec.elevation);
    mesh.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(distance);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(spec.roll);
    mesh.frustumCulled = false;
    mesh.renderOrder = -950 + i;
    mesh.layers.set(look.layers.base);
    group.add(mesh);
    return { mesh, geometry, material, spec };
  });

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    for (const part of parts) {
      const colour = part.material.uniforms.uColour!.value.copy(look.colour(theme, own.colours[part.spec.colour]));
      // the deep veil leans toward the wireframe's violet, or it draws nothing visible
      if (part.spec.colour === 'deep') colour.lerp(look.colour(theme, own.colours.toward), P.deepMix.value);
      sceneBlend(part.material, theme); // L9.7: additive on the void, multiply on paper
    }
  };
  setTheme(props.theme);

  // The brightest a veil gets: its lighter colour at the top of the noise's strength, at the peak alpha.
  attachLook(group, (): LookAuthor => ({
    family: 'M01',
    theme,
    colours: own.colours,
    peak: { role: 'veil peak (upper bound: full strength at the peak alpha)', colour: own.colours.veil, emission: STRENGTH[1], alpha: alpha.value },
    facts: { veils: parts.length, shown: parts.filter((part) => part.mesh.visible).length, peakAlpha: alpha.value },
    passes: Object.fromEntries(parts.map((part) => [part.mesh.name, { opacity: alpha.value }])),
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      const on = look.effects[state.tier].nebula;
      for (const part of parts) part.mesh.visible = on;
      if (state.reduced || !on) return;
      // wrapped long after any drift would show a seam
      time.value = (time.value + dt) % 7200;
    },
    setTheme,
    dispose() {
      for (const part of parts) {
        group.remove(part.mesh);
        part.geometry.dispose();
        part.material.dispose();
      }
    },
  };
};
