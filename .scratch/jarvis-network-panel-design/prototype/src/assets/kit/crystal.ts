/**
 * The kit's crystal (spec revision 3, D3 and D7; promoted from the S0 drawings by ticket 32): the
 * holographic obsidian crystal.
 *
 * - `crystalPoints`: a seeded convex point set of 13 points (a foot, six lower, five upper, a tip),
 *   whose hull is the crystal. The same seed always gives the same crystal. Pure maths, Node tests it.
 * - `crystalSpecks`: the seeded specks inside a lit crystal, relative to its foot.
 * - `crystalPasses`: the two translucent passes over one hull geometry, back then front, neither
 *   writing depth, shaded by `look`'s crystal GLSL (src/look/glsl.ts, CRYSTAL_GLSL: flat facets from
 *   screen derivatives, with Fresnel). Colours are passed in.
 * The hull's edges are drawn as vector lines (an ink), and its nodes and specks as points (particles.ts).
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

/** The crystal's points as vectors. */
export function crystalPoints(seed: string, h: number, w: number): THREE.Vector3[] {
  return crystalPointList(seed, h, w).map(([x, y, z]) => new THREE.Vector3(x, y, z));
}

/** The convex hull of the points: the crystal's solid. */
export function crystalHull(points: readonly THREE.Vector3[]): ConvexGeometry {
  return new ConvexGeometry(points as THREE.Vector3[]);
}

/** `count` specks inside a crystal of height h and width w, relative to its foot; seeded by `<seed>:specks`. */
export function crystalSpecks(seed: string, h: number, w: number, count = 9): [number, number, number][] {
  const r = rng(`${seed}:specks`);
  const out: [number, number, number][] = [];
  for (let k = 0; k < count; k += 1) {
    const t = 0.15 + r() * 0.7, a = r() * Math.PI * 2, rr = w * 0.55 * Math.sin(Math.PI * t) * r();
    out.push([Math.cos(a) * rr, h * t, Math.sin(a) * rr]);
  }
  return out;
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
