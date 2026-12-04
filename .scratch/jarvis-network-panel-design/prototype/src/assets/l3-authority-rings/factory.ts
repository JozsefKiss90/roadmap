/**
 * L3.1 authority-rings: the existing three guide rings (authority falls off outward), engraved like
 * an astrolabe's limb. Each ring at RADII.guideRings (160, 280, 360 layout units) is a hairline with
 * a fainter groove line just inside it, and a degree scale of ticks pointing inward: short ticks,
 * longer ones every 15 degrees and the longest every 30. The scale gets finer and the line fainter
 * from the inner ring outward. All of it lies on the plane (lifted RING_LIFT so it does not fight
 * the plates' top face), in thin, faint ivory (ringIvory).
 *
 * Focus fades the rings: with a focus they ease down to a fraction of their rest opacity, and back
 * when it clears; under reduced motion the change is instant. No other motion.
 *
 * One draw call: one LineSegments object, its per-line strength in a grey vertex colour that
 * multiplies the material's ivory.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII } from '../../layout/index.ts';

/** How far above y = 0 the lines are drawn, so they do not fight the plates' top face for depth. */
export const RING_LIFT = 0.002;
const SEGMENTS = 256;
/** Per ring, inner to outer: line strength, tick step (degrees), and tick lengths (layout units). */
const ENGRAVING = [
  { strength: 1, step: 10, ticks: [4, 7, 11] },
  { strength: 0.82, step: 5, ticks: [4, 7, 11] },
  { strength: 0.66, step: 2.5, ticks: [3.5, 7, 12] },
] as const;
/** The groove line's distance inside its ring (layout units) and its share of the ring's strength. */
const GROOVE = { inset: 3, share: 0.45 };
/** Rest opacity per theme, and the share of it that is left under focus. */
const OPACITY: Record<Theme, number> = { dark: 0.5, light: 0.75 };
const FOCUS_SHARE = 0.3;
/** The fade's speed: the gap to the target closes by this much per second (exponential). */
const FADE_RATE = 6;

export const createAuthorityRings: AssetFactory<AssetProps> = (props, look) => {
  const positions: number[] = [];
  const strengths: number[] = [];
  const segment = (a0: number, r0: number, a1: number, r1: number, strength: number) => {
    positions.push(...polar(a0, r0, RING_LIFT), ...polar(a1, r1, RING_LIFT));
    strengths.push(strength, strength, strength, strength, strength, strength);
  };
  RADII.guideRings.forEach((r, k) => {
    const { strength, step, ticks } = ENGRAVING[k]!;
    for (let i = 0; i < SEGMENTS; i++) {
      const a0 = (i / SEGMENTS) * Math.PI * 2, a1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
      segment(a0, r, a1, r, strength);
      segment(a0, r - GROOVE.inset, a1, r - GROOVE.inset, strength * GROOVE.share);
    }
    const n = Math.round(360 / step);
    for (let i = 0; i < n; i++) {
      const degrees = i * step;
      const length = degrees % 30 === 0 ? ticks[2] : degrees % 15 === 0 ? ticks[1] : ticks[0];
      const a = (degrees / 180) * Math.PI;
      segment(a, r - GROOVE.inset, a, r - GROOVE.inset - length, strength * (degrees % 30 === 0 ? 1 : 0.75));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(strengths, 3));
  const material = new THREE.LineBasicMaterial({ name: 'authority-rings', vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'authority-rings:engraving';
  lines.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l3-authority-rings';
  group.add(lines);

  let rest = OPACITY[props.theme];
  const setTheme = (theme: Theme) => {
    material.color.copy(look.colour(theme, 'ringIvory'));
    const share = material.opacity / rest;
    rest = OPACITY[theme];
    material.opacity = rest * (Number.isFinite(share) ? share : 1);
  };
  material.opacity = rest;
  setTheme(props.theme);

  return {
    group,
    update(dt: number, state: AssetState) {
      const target = state.focus ? rest * FOCUS_SHARE : rest;
      const gap = target - material.opacity;
      if (state.reduced || Math.abs(gap) < 1e-3) material.opacity = target;
      else material.opacity += gap * Math.min(1, dt * FADE_RATE);
    },
    setTheme,
    dispose() {
      group.remove(lines);
      geometry.dispose();
      material.dispose();
    },
  };
};
