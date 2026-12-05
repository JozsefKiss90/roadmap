/**
 * L1.2 galaxy-fog: a faint radial depth gradient over the disc (redesign spec D14 L1.2: the void's
 * deep violet lifted a little toward the electric violet, at a third of v1's opacity; its numbers
 * are in src/look/assets/l1-galaxy-fog.ts). Layered fog cards, each a flat annulus just above
 * the plane (one draw call each): two on the high tier, one on the low tier.
 *
 * The density is density.ts's radial profile (zero up to the reserved centre radius, full
 * mid-disc, gone past the rim) times the breath and a slow noise. Each card's geometry starts at the
 * reserved centre radius, and the shader multiplies by a hard mask r ≥ inner as well, so no fog
 * fragment is drawn inside the centre. The breath swings the density over 12 seconds; under
 * reduced motion it holds at 1 and the noise stops.
 *
 * `group.userData.probe()` reports what the cards measure: the smallest radius any card vertex
 * reaches, the profile the shader reads (its uniforms), and the density sampled along a radius at
 * the current breath. The meta prototype's test hook reads it.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { CENTRE_RADIUS, S } from '../../layout/index.ts';
import { FOG_PROFILE, breathOf, fogDensity } from './density.ts';
import { attachLook, valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l1-galaxy-fog.ts';

export type GalaxyFogProps = AssetProps;

/** Heights of the cards above the plane, world units; the low tier draws the first only. */
const CARD_Y = [0.05, 0.17] as const;

const vertexShader = /* glsl */ `
  varying vec2 vPlane;
  void main() {
    vPlane = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uBreath;
  uniform float uDrift;
  uniform float uSeed;
  uniform float uS;
  uniform float uHazeFloor;
  uniform vec4 uProfile; // inner, full, fade, outer (layout units)
  varying vec2 vPlane;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int k = 0; k < 4; k++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return v;
  }

  void main() {
    float r = length(vPlane) / uS;
    float density = smoothstep(uProfile.x, uProfile.y, r) * (1.0 - smoothstep(uProfile.z, uProfile.w, r));
    float mask = step(uProfile.x, r);
    float c = cos(uDrift), s = sin(uDrift);
    vec2 q = mat2(c, -s, s, c) * vPlane;
    float haze = mix(uHazeFloor, 1.0, fbm(q * 0.9 + uSeed));
    gl_FragColor = vec4(uColour, density * mask * uBreath * haze * uOpacity);
    #include <colorspace_fragment>
  }
`;

export const createGalaxyFog: AssetFactory<GalaxyFogProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l1-galaxy-fog';
  const geometry = new THREE.RingGeometry(FOG_PROFILE.inner * S, FOG_PROFILE.outer * S, 160, 12);
  geometry.rotateX(-Math.PI / 2);
  const colour = new THREE.Color();
  const profile = new THREE.Vector4(FOG_PROFILE.inner, FOG_PROFILE.full, FOG_PROFILE.fade, FOG_PROFILE.outer);
  const breath = { value: 1 };
  const drift = { value: 0 };
  const opacity = { value: valueOf(own.params.opacity) };
  const lift = new THREE.Color();
  const cards = CARD_Y.map((y, i) => {
    const material = new THREE.ShaderMaterial({
      name: `galaxy-fog:card-${i}`,
      uniforms: {
        uColour: { value: colour },
        uOpacity: opacity,
        uBreath: breath,
        uDrift: drift,
        uSeed: { value: 3.7 * (i + 1) },
        uS: { value: S },
        uHazeFloor: { value: own.params.hazeFloor.value },
        uProfile: { value: profile },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `galaxy-fog:card-${i}`;
    mesh.position.y = y;
    mesh.renderOrder = 5;
    mesh.layers.set(look.layers.base);
    group.add(mesh);
    return mesh;
  });

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    // the deep violet, mixed toward the electric violet in linear light
    colour.copy(look.colour(theme, own.colours.deep)).lerp(lift.copy(look.colour(theme, own.colours.lift)), own.params.liftShare.value);
  };
  setTheme(props.theme);

  // What a test reads: the cards' innermost radius as measured from their vertices, and the profile.
  const position = geometry.getAttribute('position');
  let innermost = Infinity;
  for (let i = 0; i < position.count; i += 1) innermost = Math.min(innermost, Math.hypot(position.getX(i), position.getZ(i)) / S);
  group.userData.probe = () => ({
    centreRadius: CENTRE_RADIUS,
    innerRadius: innermost,
    cards: cards.filter((c) => c.visible).length,
    breath: breath.value,
    shaderProfile: { inner: profile.x, full: profile.y, fade: profile.z, outer: profile.w },
    samples: Array.from({ length: 53 }, (_, k) => {
      const r = k * 10;
      return { r, density: fogDensity(r, breath.value) };
    }),
  });

  // The fog's colour is a mix, so its peak is stated as an upper bound: the lift colour whole, at
  // one card's peak alpha (density 1, haze 1) at the breath it has now. `stacked` is the same bound
  // where the cards shown lie over each other.
  attachLook(group, (): LookAuthor => {
    const shown = cards.filter((card) => card.visible).length;
    const one = Math.min(1, opacity.value * breath.value);
    return {
      family: 'M01',
      theme,
      colours: own.colours,
      peak: { role: 'one card at its densest (upper bound: the lift colour whole)', colour: own.colours.lift, emission: 1, alpha: one },
      states: {
        fog: { role: 'one card at its densest (upper bound: the lift colour whole)', colour: own.colours.lift, emission: 1, alpha: one },
        fogStacked: { role: 'the cards shown, one over another (upper bound: the lift colour whole)', colour: own.colours.lift, emission: 1, alpha: 1 - Math.pow(1 - one, Math.max(1, shown)) },
      },
      facts: { cards: shown, opacity: opacity.value, liftShare: own.params.liftShare.value, mixed: `#${colour.getHexString()}`, centreRadius: CENTRE_RADIUS, innerRadius: innermost },
      passes: Object.fromEntries(cards.map((card) => [card.name, { opacity: one }])),
    };
  });

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      cards.forEach((card, i) => (card.visible = i < look.effects[state.tier].fogCards));
      if (state.reduced) {
        breath.value = 1;
        return;
      }
      clock = (clock + dt) % 1200;
      breath.value = breathOf(clock, false);
      drift.value = (clock / 1200) * Math.PI * 2; // one slow turn of the haze in 20 minutes, seamless at the wrap
    },
    setTheme,
    dispose() {
      cards.forEach((card) => {
        group.remove(card);
        (card.material as THREE.Material).dispose();
      });
      geometry.dispose();
    },
  };
};
