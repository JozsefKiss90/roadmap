/**
 * L1.1 disc-dust: the dust lanes of the galaxy. One instanced mesh of soft camera-facing sprites
 * (one draw call), laid along one log-spiral arm per tier wedge (arms.ts, from the layout maths'
 * wedges), in a thin slab just above the plane. Warm violet to orange, additive.
 *
 * Motion: the dust field turns slowly by flowing along its arms, outward and clockwise, so every
 * sprite stays inside its own wedge; sprites fade in near the arm's start and out near its end, so
 * the wrap is never seen. A faint twinkle rides on top. Focus (any focus) dims the field. Under
 * reduced motion nothing flows or twinkles and the dimming is instant. The low tier draws
 * `look.effects.low.dustSprites` sprites, the high tier `look.effects.high.dustSprites`.
 *
 * Sprite centres are written into the instance matrices on the CPU, so anything that reads the
 * mesh (the meta prototype's centre check) measures where the dust really is.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, S } from '../../layout/index.ts';
import { DUST_R_IN, DUST_R_OUT, dustField, dustPoint } from './arms.ts';

export interface DiscDustProps extends AssetProps {
  /** The layout maths' wedges (tier wedges and the notes wedge, which gets no arm). */
  wedges: readonly { id: string; a0: number; a1: number; notes?: boolean }[];
}

/** Seconds for a sprite to flow the whole length of its arm. */
const FLOW_PERIOD_S = 240;
/** The field's brightness when anything is focused, against 1 at rest. */
const FOCUS_DIM = 0.3;
/** How fast the dimming follows the focus (per second). */
const DIM_RATE = 4;

const vertexShader = /* glsl */ `
  attribute float aMix;
  attribute float aPhase;
  uniform float uTime;
  uniform float uRIn;
  uniform float uROut;
  varying vec2 vUv;
  varying float vWarm;
  varying float vAlpha;
  void main() {
    vec4 centre = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float size = length(instanceMatrix[0].xyz);
    float r = length(centre.xz);
    float along = clamp((r - uRIn) / (uROut - uRIn), 0.0, 1.0);
    float fade = smoothstep(uRIn, uRIn + 0.4, r) * (1.0 - smoothstep(uROut - 0.6, uROut, r));
    float twinkle = 0.78 + 0.22 * sin(uTime * 0.8 + aPhase);
    vec4 mv = modelViewMatrix * centre;
    mv.xy += position.xy * size;
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vWarm = clamp(aMix * 1.25 - along * 0.7, 0.0, 1.0);
    vAlpha = fade * twinkle;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uViolet;
  uniform vec3 uOrange;
  uniform float uOpacity;
  uniform float uDim;
  varying vec2 vUv;
  varying float vWarm;
  varying float vAlpha;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float soft = exp(-d * d * 3.5) * (1.0 - smoothstep(0.75, 1.0, d));
    vec3 col = mix(uViolet, uOrange, vWarm);
    gl_FragColor = vec4(col, soft * vAlpha * uOpacity * uDim);
    #include <colorspace_fragment>
  }
`;

export const createDiscDust: AssetFactory<DiscDustProps> = (props, look) => {
  const most = Math.max(look.effects.high.dustSprites, look.effects.low.dustSprites);
  const field = dustField(props.wedges, most, props.seed ?? 11);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const mix = new Float32Array(most), phase = new Float32Array(most);
  field.forEach((s, i) => { mix[i] = s.mix; phase[i] = s.phase; });
  geometry.setAttribute('aMix', new THREE.InstancedBufferAttribute(mix, 1));
  geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  const uniforms = {
    uViolet: { value: new THREE.Color() },
    uOrange: { value: new THREE.Color() },
    uOpacity: { value: 0.6 },
    uDim: { value: 1 },
    uTime: { value: 0 },
    uRIn: { value: DUST_R_IN * S },
    uROut: { value: DUST_R_OUT * S },
  };
  const material = new THREE.ShaderMaterial({
    name: 'disc-dust',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.name = 'disc-dust:sprites';
  mesh.frustumCulled = false;
  mesh.layers.set(look.layers.base);
  mesh.layers.enable(look.layers.bloom); // an L1 glow: on the bloom layer too (L9.1, ticket 17)
  const m = mesh.instanceMatrix.array as Float32Array;
  field.forEach((s, i) => {
    m.fill(0, i * 16, i * 16 + 16);
    m[i * 16] = s.size;
    m[i * 16 + 5] = s.size;
    m[i * 16 + 10] = s.size;
    m[i * 16 + 15] = 1;
  });
  const place = (count: number, clock: number) => {
    for (let i = 0; i < count; i += 1) {
      const s = field[i]!;
      const p = dustPoint(s.arm, s.f + clock / FLOW_PERIOD_S, s.ja, s.jr);
      const [x, y, z] = polar(p.a, p.r, s.y);
      m[i * 16 + 12] = x;
      m[i * 16 + 13] = y;
      m[i * 16 + 14] = z;
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.count = look.effects.high.dustSprites;
  place(most, 0);

  const group = new THREE.Group();
  group.name = 'l1-disc-dust';
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uViolet.value.copy(look.colour(theme, 'dustViolet'));
    uniforms.uOrange.value.copy(look.colour(theme, 'dustOrange'));
    uniforms.uOpacity.value = theme === 'light' ? 0.5 : 0.6;
  };
  setTheme(props.theme);

  // What a test reads, measured from the instance matrices as drawn now: how many sprites, on how
  // many arms, how many lie outside their own wedge, the smallest radius any reaches (layout units,
  // sprite half-diagonal included), a checksum of their places, and the dimming.
  group.userData.probe = () => {
    let outside = 0, minRadius = Infinity, sum = 0;
    for (let i = 0; i < mesh.count; i += 1) {
      const s = field[i]!, x = m[i * 16 + 12]!, z = m[i * 16 + 14]!;
      const a = (Math.atan2(x, -z) + Math.PI * 2) % (Math.PI * 2);
      if (a < s.arm.a0 || a > s.arm.a1) outside += 1;
      minRadius = Math.min(minRadius, (Math.hypot(x, z) - (s.size / 2) * Math.SQRT2) / S);
      sum += x * (i + 1) + z;
    }
    return { sprites: mesh.count, arms: new Set(field.slice(0, mesh.count).map((s) => s.arm.id)).size, outside, minRadius, checksum: sum, dim: uniforms.uDim.value };
  };

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      mesh.count = look.effects[state.tier].dustSprites;
      const dim = state.focus ? FOCUS_DIM : 1;
      if (state.reduced) {
        uniforms.uDim.value = dim;
        return;
      }
      const k = 1 - Math.exp(-DIM_RATE * dt);
      uniforms.uDim.value += (dim - uniforms.uDim.value) * k;
      if (Math.abs(uniforms.uDim.value - dim) < 1e-3) uniforms.uDim.value = dim;
      clock = (clock + dt) % (FLOW_PERIOD_S * 1000);
      uniforms.uTime.value = clock;
      place(mesh.count, clock);
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
};
