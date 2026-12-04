/**
 * L0.2 far-starfield: distant stars in three point shells at increasing radii, about 6,000 points
 * in three draw calls (one Points object per shell, every star of a shell drawn by that one call).
 *
 * - Look: the shared star sprite, cool white with faint cyan and magenta tints, size and brightness
 *   by magnitude. A third of the stars crowd a tilted band, a faint Milky Way across the void.
 * - Twinkle: each star's brightness breathes at its own rate and phase. Reduced motion: none.
 * - Parallax: as the camera turns, each shell follows the camera's rotation by its own factor (the
 *   farthest the most, the nearest not at all), so the shells slide against each other. It is set
 *   when the shell is drawn (onBeforeRender, which sees the camera), so the shell's world rotation
 *   measures it. It answers the camera, not time, so reduced motion keeps it.
 * - Low tier: one shell (look.effects.low.starShells).
 *
 * The sprite is the look's shared starSprite; the factory draws it through its own clone (the same
 * pixels), so the GPU copy is the asset's to free and dispose() leaves the renderer at baseline.
 * The shared texture itself is never disposed. Colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';

export interface FarStarfieldProps extends AssetProps {
  /** Shell radii, far to near; they must sit inside the void backdrop (radius 90). */
  radii?: readonly [number, number, number];
}

interface ShellSpec {
  name: string;
  count: number;
  /** How much of the camera's rotation the shell follows (0 holds still in the world). */
  follow: number;
  /** Point size in CSS pixels at magnitude 0. */
  size: number;
  brightness: number;
}

/** Far to near. The low tier keeps the first. */
const SHELLS: readonly ShellSpec[] = [
  { name: 'far', count: 3000, follow: 0.4, size: 2.4, brightness: 0.95 },
  { name: 'mid', count: 1900, follow: 0.2, size: 3.0, brightness: 1.1 },
  { name: 'near', count: 1100, follow: 0, size: 3.8, brightness: 1.3 },
];
const DEFAULT_RADII = [84, 72, 60] as const;
/** The share of stars that crowd the galactic band, and the band's tilt. */
const BAND_SHARE = 0.35;
const BAND_TILT = 0.42;
/** Tint shares: most stars white, some cyan, a few magenta. */
const TINTS = [0.72, 0.9] as const;
/** The light theme dims the stars a little: the void there is lighter. */
const THEME_GAIN: Record<Theme, number> = { dark: 1, light: 0.7 };

/** A small seeded random source (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shellGeometry(spec: ShellSpec, radius: number, random: () => number): THREE.BufferGeometry {
  const positions = new Float32Array(spec.count * 3);
  const magnitude = new Float32Array(spec.count);
  const tint = new Float32Array(spec.count);
  const phase = new Float32Array(spec.count);
  const band = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.3, 0, 1).normalize(), BAND_TILT);
  const v = new THREE.Vector3();
  for (let i = 0; i < spec.count; i += 1) {
    const theta = random() * Math.PI * 2;
    if (random() < BAND_SHARE) {
      // in the band: a gaussian-ish spread about its great circle
      const spread = (random() + random() + random() - 1.5) * 0.18;
      v.set(Math.cos(theta), spread, Math.sin(theta)).normalize().applyQuaternion(band);
    } else {
      const y = random() * 2 - 1;
      const ring = Math.sqrt(1 - y * y);
      v.set(ring * Math.cos(theta), y, ring * Math.sin(theta));
    }
    v.multiplyScalar(radius);
    positions.set([v.x, v.y, v.z], i * 3);
    // few bright stars, many faint ones
    magnitude[i] = Math.pow(random(), 3.2);
    const t = random();
    tint[i] = t < TINTS[0] ? 0 : t < TINTS[1] ? 1 : 2;
    phase[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aMag', new THREE.BufferAttribute(magnitude, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uSize;
  uniform float uScale;
  uniform float uBrightness;
  uniform vec3 uWhite;
  uniform vec3 uCyan;
  uniform vec3 uMagenta;
  attribute float aMag;
  attribute float aTint;
  attribute float aPhase;
  varying vec3 vColour;
  varying float vAlpha;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float rate = 0.6 + aPhase * 1.9;
    float twinkle = 1.0 + uTwinkle * (0.35 + 0.3 * (1.0 - aMag)) * sin(uTime * rate + aPhase * 6.2831853);
    gl_PointSize = uSize * uScale * (0.55 + 2.2 * aMag);
    vColour = aTint < 0.5 ? uWhite : (aTint < 1.5 ? uCyan : uMagenta);
    vAlpha = clamp((0.38 + 0.62 * aMag) * twinkle * uBrightness, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uSprite;
  varying vec3 vColour;
  varying float vAlpha;
  void main() {
    float a = texture2D(uSprite, gl_PointCoord).a * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColour, a);
    #include <colorspace_fragment>
  }
`;

export const createFarStarfield: AssetFactory<FarStarfieldProps> = (props, look) => {
  const random = seeded(props.seed ?? 20261204);
  const radii = props.radii ?? DEFAULT_RADII;
  const sprite = look.textures.starSprite!.clone();
  sprite.name = 'far-starfield:sprite';
  sprite.needsUpdate = true;
  const colours = { uWhite: { value: new THREE.Color() }, uCyan: { value: new THREE.Color() }, uMagenta: { value: new THREE.Color() } };
  const time = { value: 0 };
  const twinkle = { value: 1 };
  const scale = { value: 1 };
  const gain = { value: 1 };

  const group = new THREE.Group();
  group.name = 'l0-far-starfield';
  const parts = SHELLS.map((spec, i) => {
    const geometry = shellGeometry(spec, radii[i]!, random);
    const material = new THREE.ShaderMaterial({
      name: `far-starfield:${spec.name}`,
      uniforms: {
        ...colours,
        uSprite: { value: sprite },
        uTime: time,
        uTwinkle: twinkle,
        uScale: scale,
        uSize: { value: spec.size },
        uBrightness: { value: spec.brightness },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const points = new THREE.Points(geometry, material);
    points.name = `far-starfield:shell-${spec.name}`;
    points.frustumCulled = false;
    points.renderOrder = -900 + i;
    points.layers.set(look.layers.base);
    points.userData.follow = spec.follow;
    const parentTurn = new THREE.Quaternion();
    const cameraTurn = new THREE.Quaternion();
    points.onBeforeRender = (renderer, _scene, camera) => {
      scale.value = renderer.getPixelRatio();
      // follow the camera's rotation by this shell's factor, in the parent's frame
      camera.getWorldQuaternion(cameraTurn);
      const turn = new THREE.Quaternion().slerp(cameraTurn, spec.follow);
      if (points.parent) points.parent.getWorldQuaternion(parentTurn).invert();
      else parentTurn.identity();
      points.quaternion.copy(parentTurn.multiply(turn));
      points.updateMatrixWorld();
    };
    group.add(points);
    return { points, geometry, material, spec };
  });

  const setTheme = (theme: Theme) => {
    colours.uWhite.value.copy(look.colour(theme, 'starWhite'));
    colours.uCyan.value.copy(look.colour(theme, 'starCyan'));
    colours.uMagenta.value.copy(look.colour(theme, 'starMagenta'));
    gain.value = THEME_GAIN[theme];
    for (const part of parts) part.material.uniforms.uBrightness!.value = part.spec.brightness * gain.value;
  };
  setTheme(props.theme);

  return {
    group,
    update(dt: number, state: AssetState) {
      const shown = look.effects[state.tier].starShells;
      parts.forEach((part, i) => (part.points.visible = i < shown));
      if (state.reduced) {
        twinkle.value = 0;
        return;
      }
      twinkle.value = 1;
      // wrapped well past every star's period, so the clock never grows large
      time.value = (time.value + dt) % 3600;
    },
    setTheme,
    dispose() {
      for (const part of parts) {
        group.remove(part.points);
        part.geometry.dispose();
        part.material.dispose();
      }
      sprite.dispose();
    },
  };
};
