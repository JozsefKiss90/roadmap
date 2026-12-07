/**
 * L0.2 far-starfield: distant stars in three point shells at increasing radii, about 6,000 points
 * in three draw calls (one Points object per shell, every star of a shell drawn by that one call).
 *
 * - Look (redesign spec D14 L0.2): sparse cool pinpoints. The shared star sprite, most stars cool
 *   white and a few lavender, none magenta, every star dimmed by one gain; size and brightness by
 *   magnitude. A third of the stars crowd a tilted band. Its numbers are in
 *   src/look/assets/l0-far-starfield.ts.
 * - Twinkle: each star's brightness breathes at its own rate and phase, at half of v1's amplitude.
 *   Reduced motion: none.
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
import { attachLook, valueOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import own from '../../look/assets/l0-far-starfield.ts';
import { sceneBlend } from '../../look/blend.ts';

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
const P = own.params;
/** A number as a GLSL float literal. */
const f = (value: number): string => (Number.isInteger(value) ? `${value}.0` : value.toFixed(7));
const shell = (name: 'far' | 'mid' | 'near', follow: number): ShellSpec =>
  ({ name, count: P.shellCount[name].value, follow, size: P.shellSizePx[name].value, brightness: P.shellBrightness[name].value });
const SHELLS: readonly ShellSpec[] = [shell('far', 0.4), shell('mid', 0.2), shell('near', 0)];
const DEFAULT_RADII = [84, 72, 60] as const;
/** The share of stars that crowd the galactic band, and the band's tilt. */
const BAND_SHARE = 0.35;
const BAND_TILT = 0.42;
/**
 * Tint shares: each star draws one number, as it always has, and takes the tint above the first
 * mark (and, were its share not zero, magenta above the second). Only the marks moved with the
 * redesign, so the seeded stream that places the stars is the one it was.
 */
const TINTS = [1 - valueOf(P.tintShare) - valueOf(P.magentaShare), 1 - valueOf(P.magentaShare)] as const;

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
  uniform vec3 uTint;
  attribute float aMag;
  attribute float aTint;
  attribute float aPhase;
  varying vec3 vColour;
  varying float vAlpha;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float rate = 0.6 + aPhase * 1.9;
    float twinkle = 1.0 + uTwinkle * (${f(P.twinkleDepth.base.value)} + ${f(P.twinkleDepth.byDimness.value)} * (1.0 - aMag)) * sin(uTime * rate + aPhase * 6.2831853);
    gl_PointSize = uSize * uScale * (0.55 + 2.2 * aMag);
    vColour = aTint < 0.5 ? uWhite : uTint;
    vAlpha = clamp((${f(P.magnitudeAlpha.base.value)} + ${f(P.magnitudeAlpha.byMag.value)} * aMag) * twinkle * uBrightness, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uSprite;
  varying vec3 vColour;
  varying float vAlpha;
  void main() {
    // a round core: the sprite's four-point spikes are masked off (the look file's roundCore)
    float round = 1.0 - smoothstep(${f(P.roundCore.from.value)}, ${f(P.roundCore.to.value)}, 2.0 * length(gl_PointCoord - 0.5));
    float a = texture2D(uSprite, gl_PointCoord).a * round * vAlpha;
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
  const colours = { uWhite: { value: new THREE.Color() }, uTint: { value: new THREE.Color() } };
  const time = { value: 0 };
  const twinkle = { value: valueOf(P.twinkle) };
  const scale = { value: 1 };
  const gain = P.gain.value * P.emission.value;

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
        uBrightness: { value: spec.brightness * gain },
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
    const tints = Array.from(geometry.getAttribute('aTint').array as Float32Array);
    return { points, geometry, material, spec, tinted: tints.filter((t) => t === 1).length, magenta: tints.filter((t) => t === 2).length };
  });

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    colours.uWhite.value.copy(look.colour(theme, own.colours.star));
    colours.uTint.value.copy(look.colour(theme, own.colours.tint));
    for (const part of parts) sceneBlend(part.material, theme); // L9.7: additive on the void, multiply on paper
  };
  setTheme(props.theme);

  // The brightest star a shown shell can hold: magnitude 1, whose alpha is the shell's brightness
  // times the gain (the shader clamps it at 1), at the sprite's centre. At rest: the twinkle adds to it.
  // The twinkle's crest under full motion, as a factor on the brightest star's alpha: the most, over every
  // magnitude, of (alpha by magnitude) x (1 + twinkle depth), relative to magnitude 1 at rest.
  const twinkleCrest = Math.max(...Array.from({ length: 101 }, (_, i) => {
    const m = i / 100;
    return (P.magnitudeAlpha.base.value + P.magnitudeAlpha.byMag.value * m)
      * (1 + valueOf(P.twinkle) * (P.twinkleDepth.base.value + P.twinkleDepth.byDimness.value * (1 - m)));
  })) / (P.magnitudeAlpha.base.value + P.magnitudeAlpha.byMag.value);
  attachLook(group, (): LookAuthor => {
    const shown = parts.filter((part) => part.points.visible);
    const brightest = Math.max(0, ...shown.map((part) => part.spec.brightness)) * gain;
    return {
      family: 'M02',
      theme,
      colours: own.colours,
      peak: { role: 'the brightest star of the shells shown', colour: own.colours.star, emission: P.emission.value, alpha: Math.min(1, brightest) },
      states: {
        // at rest (no twinkle, as under reduced motion), and the most any star reaches with the full-motion twinkle at its crest
        starfield: { role: 'the brightest star of the shells shown, at rest', colour: own.colours.star, emission: P.emission.value, alpha: Math.min(1, brightest) },
        starfieldTwinklePeak: { role: 'the brightest star of the shells shown, at the twinkle crest under full motion', colour: own.colours.star, emission: P.emission.value, alpha: Math.min(1, brightest * twinkleCrest) },
      },
      facts: {
        shells: shown.length,
        points: shown.reduce((sum, part) => sum + part.spec.count, 0),
        gain: P.gain.value,
        tintShare: valueOf(P.tintShare),
        magentaShare: valueOf(P.magentaShare),
        tinted: parts.reduce((sum, part) => sum + part.tinted, 0),
        magenta: parts.reduce((sum, part) => sum + part.magenta, 0),
        twinkle: twinkle.value,
        twinkleCrest,
      },
    };
  });

  return {
    group,
    update(dt: number, state: AssetState) {
      const shown = look.effects[state.tier].starShells;
      parts.forEach((part, i) => (part.points.visible = i < shown));
      if (state.reduced) {
        twinkle.value = 0;
        return;
      }
      twinkle.value = valueOf(P.twinkle);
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
