/**
 * The kit's particles (spec revision 3, D3; promoted from the S0 drawings by ticket 32): fixed
 * screen-size point sets in size classes, seeded. The S0 orbit halo is a ring of them. (The lit
 * crystals' nodes and specks were two more sets until recolour 3, 2026-12-07.)
 *
 * `ringParticles` is the pure maths (Node tests it): positions in a ring, about normally spread across
 * it, each sorted into a size class by a uniform draw against the class thresholds. `pointSet` draws
 * one set as one THREE.Points of a fixed pixel size, in a colour passed in.
 */
import * as THREE from 'three';
import { polar } from '../../layout/index.ts';
import { rng } from '../../look/rng.ts';

/** The S0 size classes: a draw above `big` is big (3 %), above `mid` mid (17 %), else small (80 %). */
export const SIZE_CLASS_THRESHOLDS = Object.freeze({ big: 0.97, mid: 0.8 });
export type SizeClass = 'big' | 'mid' | 'small';

/** The class a uniform draw u in [0, 1) falls in. */
export function sizeClassOf(u: number, thresholds: { big: number; mid: number } = SIZE_CLASS_THRESHOLDS): SizeClass {
  return u > thresholds.big ? 'big' : u > thresholds.mid ? 'mid' : 'small';
}

export interface RingParticleOptions {
  seed: string;
  count: number;
  /** Inner and outer radius, layout units. */
  inner: number;
  outer: number;
  /** Height, world units, and the spread about it (each particle within ± half of it). */
  y: number;
  jitterY: number;
  thresholds?: { big: number; mid: number };
}

/** Positions (x y z, world units) in a ring, by size class. The same options give the same sets. */
export function ringParticles(options: RingParticleOptions): Record<SizeClass, number[]> {
  const r = rng(options.seed);
  const { inner, outer, y, jitterY } = options;
  const mid = (inner + outer) / 2;
  const sets: Record<SizeClass, number[]> = { big: [], mid: [], small: [] };
  for (let i = 0; i < options.count; i += 1) {
    const g = (r() + r() + r() - 1.5) / 1.5; // ~normal, in [-1, 1]
    const rr = mid + g * (outer - inner) * 0.5, a = r() * Math.PI * 2, u = r();
    sets[sizeClassOf(u, options.thresholds)].push(...polar(a, rr, y + (r() - 0.5) * jitterY));
  }
  return sets;
}

export interface PointSetOptions {
  /** A palette value, passed in. */
  colour: THREE.ColorRepresentation;
  /** Point size, CSS px, constant on screen. */
  sizePx: number;
  opacity: number;
  renderOrder?: number;
  name?: string;
}

/** One set of fixed screen-size points; `dispose` frees its geometry and material. */
export function pointSet(positions: readonly number[], options: PointSetOptions): { points: THREE.Points; dispose(): void } {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions as number[], 3));
  const material = new THREE.PointsMaterial({ color: new THREE.Color(options.colour), size: options.sizePx, sizeAttenuation: false, transparent: true, opacity: options.opacity, depthWrite: false, toneMapped: false });
  const points = new THREE.Points(geometry, material);
  if (options.renderOrder !== undefined) points.renderOrder = options.renderOrder;
  if (options.name) points.name = options.name;
  points.userData.kit = 'particles';
  return { points, dispose() { geometry.dispose(); material.dispose(); } };
}
