/**
 * The kit's crystal (spec revision 3, D3 and D7; promoted from the S0 drawings by ticket 32): the
 * holographic obsidian crystal.
 *
 * - `crystalPoints`: a seeded convex point set of 13 points (a foot, six lower, five upper, a tip),
 *   whose hull is the crystal. The same seed always gives the same crystal. Pure maths, Node tests it.
 * - `MASTER_CRYSTAL`, `masterCrystalPointList`: the one designed crystal every cluster gem has been
 *   drawn from since the owner's request of 2026-12-07 (L4.1 v6). The seeded points stay in the kit.
 * - `crystalPasses`: the two translucent passes over one hull geometry, back then front, neither
 *   writing depth, shaded by `look`'s crystal GLSL (src/look/glsl.ts, CRYSTAL_GLSL: flat facets from
 *   screen derivatives, with Fresnel). Colours are passed in.
 * The hull's edges are drawn as vector lines (an ink). (Its nodes and specks, drawn as points until
 * recolour 3, 2026-12-07, are gone: the owner asked for no white dots on the lit crystals.)
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { CRYSTAL_GLSL } from '../../look/glsl.ts';
import { rng } from '../../look/rng.ts';

/** The hull's point counts: a foot, the lower ring, the upper ring, a tip. */
export const CRYSTAL_RINGS = Object.freeze({ lower: 6, upper: 5 });
export const CRYSTAL_POINT_COUNT = 1 + CRYSTAL_RINGS.lower + CRYSTAL_RINGS.upper + 1;

/** The crystal's points as plain numbers [x, y, z], foot at y = 0, tip at y = h; width w. Seeded. */
export function crystalPointList(seed: string, h: number, w: number): [number, number, number][] {
  const r = rng(seed);
  const pts: [number, number, number][] = [[(r() - 0.5) * w * 0.3, 0, (r() - 0.5) * w * 0.3]];
  const { lower, upper } = CRYSTAL_RINGS, turn = r() * Math.PI;
  for (let i = 0; i < lower; i += 1) {
    const a = turn + (i / lower) * Math.PI * 2 + (r() - 0.5) * 0.5, rr = w * (0.8 + r() * 0.35);
    pts.push([Math.cos(a) * rr, h * (0.26 + r() * 0.1), Math.sin(a) * rr]);
  }
  for (let i = 0; i < upper; i += 1) {
    const a = turn + 0.6 + (i / upper) * Math.PI * 2 + (r() - 0.5) * 0.5, rr = w * (0.55 + r() * 0.3);
    pts.push([Math.cos(a) * rr, h * (0.6 + r() * 0.12), Math.sin(a) * rr]);
  }
  pts.push([(r() - 0.5) * w * 0.4, h, (r() - 0.5) * w * 0.4]);
  return pts;
}

/**
 * The master crystal (the owner's request, 2026-12-07: "All cluster gems should be homogenous in
 * shape. Create one master asset, then replace them all."), after the reference
 * screenshots/jarvis/Screenshot from 2026-12-01 15-10-27.png: one designed, unseeded obsidian
 * crystal that every cluster gem is drawn from. A pointed foot, a narrow lower ring, a broad
 * shoulder ring turned half a step, a four-point crown and an off-centre tip. The small fixed
 * offsets of angle and radius give the facets the reference's uneven sizes, so they catch the light
 * one by one, and are the same on every gem. Unit space: foot at y = 0, tip at y = 1, radius in
 * units of the crystal's width. Every point is a vertex of its hull.
 */
export const MASTER_CRYSTAL: readonly (readonly [number, number, number])[] = Object.freeze((() => {
  const pts: [number, number, number][] = [[0, 0, 0]];
  const ring = (count: number, y: number, r: number, turn: number, wobble: readonly number[], swell: readonly number[]) => {
    for (let i = 0; i < count; i += 1) {
      const a = turn + (i / count) * Math.PI * 2 + wobble[i]!, rr = r * swell[i]!;
      pts.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
  };
  ring(6, 0.22, 0.78, 0, [0, 0.1, -0.06, 0.04, -0.1, 0.07], [1, 0.94, 1.05, 0.97, 1.03, 0.92]);
  ring(6, 0.58, 1.0, Math.PI / 6, [0.05, -0.08, 0.1, -0.04, 0.06, -0.1], [1.04, 0.96, 1, 1.06, 0.93, 1]);
  ring(4, 0.86, 0.6, Math.PI / 12, [0, 0.18, -0.12, 0.08], [1, 0.9, 1.08, 0.95]);
  pts.push([0.12, 1, -0.06]);
  return pts.map((p) => Object.freeze(p) as readonly [number, number, number]);
})());
export const MASTER_CRYSTAL_POINT_COUNT = MASTER_CRYSTAL.length;

/** The master crystal's points at a height h and width w, foot at y = 0. Every call, every gem: the same shape. */
export function masterCrystalPointList(h: number, w: number): [number, number, number][] {
  return MASTER_CRYSTAL.map(([x, y, z]) => [x * w, y * h, z * w]);
}

/** The crystal's points as vectors. */
export function crystalPoints(seed: string, h: number, w: number): THREE.Vector3[] {
  return crystalPointList(seed, h, w).map(([x, y, z]) => new THREE.Vector3(x, y, z));
}

/** The convex hull of the points: the crystal's solid. */
export function crystalHull(points: readonly THREE.Vector3[]): ConvexGeometry {
  return new ConvexGeometry(points as THREE.Vector3[]);
}

export interface CrystalPassOptions {
  name: string;
  /** Palette values, passed in; `tintScale` multiplies the tint (S0: 1 lit, 0.55 unlit). */
  interior: THREE.ColorRepresentation;
  tint: THREE.ColorRepresentation;
  tintScale?: number;
  /** The S0 alphas: back 0.7 + 0.1 × Fresnel, front 0.4 + 0.45 × Fresnel. */
  back?: { alpha: number; fresnelAlpha: number };
  front?: { alpha: number; fresnelAlpha: number };
  /** Render orders of the two passes (S0: 5 and 6). */
  order?: [number, number];
}

/** The two passes of one crystal geometry: back faces first, then front faces; transparent, no depth written. */
export function crystalPasses(geometry: THREE.BufferGeometry, options: CrystalPassOptions): { meshes: THREE.Mesh[]; materials: THREE.ShaderMaterial[] } {
  const back = options.back ?? { alpha: 0.7, fresnelAlpha: 0.1 }, front = options.front ?? { alpha: 0.4, fresnelAlpha: 0.45 };
  const [backOrder, frontOrder] = options.order ?? [5, 6];
  const materials: THREE.ShaderMaterial[] = [], meshes: THREE.Mesh[] = [];
  const pass = (side: THREE.Side, isBack: boolean, order: number) => {
    const values = isBack ? back : front;
    const material = new THREE.ShaderMaterial({
      name: `${options.name}:${isBack ? 'back' : 'front'}`,
      side, transparent: true, depthWrite: false, toneMapped: false, vertexShader: CRYSTAL_GLSL.vertex, fragmentShader: CRYSTAL_GLSL.fragment,
      uniforms: {
        uInterior: { value: new THREE.Color(options.interior) }, uTint: { value: new THREE.Color(options.tint).multiplyScalar(options.tintScale ?? 1) },
        uAlpha: { value: values.alpha }, uFresnelAlpha: { value: values.fresnelAlpha }, uBack: { value: isBack ? 1 : 0 },
      },
    });
    material.userData.kit = 'crystal';
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    materials.push(material);
    meshes.push(mesh);
  };
  pass(THREE.BackSide, true, backOrder);
  pass(THREE.FrontSide, false, frontOrder);
  return { meshes, materials };
}
