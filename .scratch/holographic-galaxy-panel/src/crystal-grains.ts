/**
 * The REZ crystal's light grains: where the facet, edge and interior grains sit on the master crystal's
 * fixed hull (L4.1 and L5.3). It follows the L3.5 bipyramid's construction (bipyramid.ts), which itself
 * derives from the L3.4 sphere:
 *   - facet grains, uniform by area over the hull and displaced a clamped ±2.5σ draw of σ `jitter`
 *     along their facet's normal;
 *   - an edge cohort on the hull's real edges (the look's EdgesGeometry, not the triangulation's
 *     diagonals), so the edges are made of crowded light, each grain displaced along the mean of its
 *     two facets' normals by its own, tighter σ `jitterEdge` (L3.5's cohort hugs its edge within .045
 *     of a face's barycentre): the crystal draws no edge line, the cohort is its edges;
 *   - interior grains, a hull point scaled about the centre by .88·cbrt(u): the hollow's faint fill.
 * Each grain carries its edge score (1 on a real edge, falling smoothly to 0 at a tenth of the
 * crystal's width), a size scale of .5 + u² and a seed in [0, 1). Seeded, so the same seed gives the
 * same grains. Three.js maths only, no WebGL: Node tests it.
 */
import type * as THREE from 'three';
import { rng } from '@proto/look/rng.ts';
import type { CrystalShape } from '@proto/assets/l4-cluster-cartouche/crystal.ts';

/** The kinds, in buffer order. */
export const GRAIN = Object.freeze({ facet: 0, edge: 1, inner: 2 });

export interface GrainCounts { facet: number; edge: number; inner: number }

export interface CrystalGrains {
  /** x y z per grain, relative to the crystal's foot. */
  positions: Float32Array;
  /** The outward unit normal per facet or edge grain; (0, 0, 0) for interior grains. */
  normals: Float32Array;
  scale: Float32Array;
  seed: Float32Array;
  kind: Float32Array;
  edge: Float32Array;
}

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A standard normal draw (Box–Muller), clamped to ±2.5σ as the bipyramid's. */
function clampedNormal(r: () => number): number {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.max(-2.5, Math.min(2.5, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
}

/** The distance from p to the segment ab. */
function toSegment(p: V, a: V, b: V): number {
  const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
  return Math.hypot(...sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
}

/** An index picked by weight from a cumulative list. */
function pick(cumulative: number[], u: number): number {
  const target = u * cumulative[cumulative.length - 1]!;
  let lo = 0, hi = cumulative.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cumulative[mid]! < target) lo = mid + 1; else hi = mid; }
  return lo;
}

export function crystalGrains(seed: string, hull: THREE.BufferGeometry, shape: CrystalShape, counts: GrainCounts, jitter: number, jitterEdge = jitter): CrystalGrains {
  const r = rng(seed);
  const at = hull.getAttribute('position');
  const centre: V = [0, 0, 0];
  for (const p of shape.points) for (let c = 0; c < 3; c += 1) centre[c] += p[c]! / shape.points.length;
  // the hull's triangles with their outward normals, weighted by area
  const tris: { v: [V, V, V]; n: V }[] = [], byArea: number[] = [];
  for (let t = 0; t + 2 < at.count; t += 3) {
    const v = [0, 1, 2].map((k) => [at.getX(t + k), at.getY(t + k), at.getZ(t + k)] as V) as [V, V, V];
    const u = sub(v[1], v[0]), w = sub(v[2], v[0]);
    let n: V = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const area = Math.hypot(...n) / 2;
    if (area < 1e-12) continue;
    n = unit(n);
    if (dot(n, sub(v[0], centre)) < 0) n = [-n[0], -n[1], -n[2]];
    tris.push({ v, n });
    byArea.push((byArea[byArea.length - 1] ?? 0) + area);
  }
  // the real edges, weighted by length, each with the mean of its two facets' normals
  const edges = shape.edges.map(([a, b], i) => {
    const [m, q] = shape.normals[i]!;
    return { a: a as V, b: b as V, n: unit([m[0] + q[0], m[1] + q[1], m[2] + q[2]]) };
  });
  const byLength: number[] = [];
  for (const e of edges) byLength.push((byLength[byLength.length - 1] ?? 0) + Math.hypot(...sub(e.b, e.a)));
  const width = 2 * Math.max(...shape.points.map((p) => Math.hypot(p[0] - centre[0], p[2] - centre[2])));
  const reach = 0.1 * width;
  const edgeScore = (p: V) => {
    const t = Math.max(0, Math.min(1, Math.min(...edges.map((e) => toSegment(p, e.a, e.b))) / reach));
    return 1 - t * t * (3 - 2 * t);
  };
  const areaPoint = (): { p: V; n: V } => {
    const tri = tris[pick(byArea, r())]!;
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    return { p: [0, 1, 2].map((k) => w * tri.v[0][k]! + u * tri.v[1][k]! + v * tri.v[2][k]!) as V, n: tri.n };
  };

  const n = counts.facet + counts.edge + counts.inner;
  const positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), scale = new Float32Array(n),
    seeds = new Float32Array(n), kind = new Float32Array(n), edgeOf = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = i < counts.facet ? GRAIN.facet : i < counts.facet + counts.edge ? GRAIN.edge : GRAIN.inner;
    let p: V, nm: V = [0, 0, 0];
    if (k === GRAIN.facet) {
      const s = areaPoint(), d = clampedNormal(r) * jitter;
      p = [s.p[0] + s.n[0] * d, s.p[1] + s.n[1] * d, s.p[2] + s.n[2] * d];
      nm = s.n;
    } else if (k === GRAIN.edge) {
      const e = edges[pick(byLength, r())]!, t = r(), d = clampedNormal(r) * jitterEdge;
      p = [0, 1, 2].map((c) => e.a[c]! + (e.b[c]! - e.a[c]!) * t + e.n[c]! * d) as V;
      nm = e.n;
    } else {
      const q = areaPoint().p, s = 0.88 * Math.cbrt(r());
      p = [0, 1, 2].map((c) => centre[c]! + (q[c]! - centre[c]!) * s) as V;
    }
    positions.set(p, i * 3);
    normals.set(nm, i * 3);
    const u = r();
    scale[i] = 0.5 + u * u;
    seeds[i] = Math.min(r(), 0.99999994);
    kind[i] = k;
    edgeOf[i] = k === GRAIN.inner ? 0 : edgeScore(p);
  }
  return { positions, normals, scale, seed: seeds, kind, edge: edgeOf };
}

export interface RingGrains { positions: Float32Array; scale: Float32Array; seed: Float32Array }

/** A ring's volume: how far its grains spread either side of it, and how high they rise off the floor at its middle. */
export interface Volume { across: number; up: number }

/**
 * One draw in a ring's derby volume, the outer halo's band (L3.2) lifted off the floor: across the ring
 * as the halo spreads its specks (a sum of three uniforms, ~normal, in ±1), times `across`; up off the
 * floor under a dome, highest at the band's middle and down to the floor at its edges ((1 − g²) × u × `up`).
 * Returns [across, up].
 */
export function derby(r: () => number, volume: Volume): [number, number] {
  const g = (r() + r() + r() - 1.5) / 1.5;
  return [g * volume.across, volume.up * (1 - g * g) * r()];
}

/**
 * A ring of light grains on the floor (y 0), centred on the origin: the projector pads and the focus ring,
 * made of light as the crystal is. Stratified round the ring (one grain per equal arc, at a random place
 * in it) so the ring has no gap, each displaced radially by a clamped ±2.5σ draw of σ `jitter`, and, given a
 * `volume`, spread across the ring and up off the floor in its derby dome (`derby`). The same
 * size scale and seeds as the crystal's grains; seeded.
 */
export function ringGrains(seed: string, radius: number, count: number, jitter: number, volume?: Volume): RingGrains {
  const r = rng(seed);
  const positions = new Float32Array(count * 3), scale = new Float32Array(count), seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = ((i + r()) / count) * 2 * Math.PI;
    let d = radius + clampedNormal(r) * jitter, y = 0;
    if (volume) { const [across, up] = derby(r, volume); d += across; y = up; }
    positions.set([Math.cos(a) * d, y, Math.sin(a) * d], i * 3);
    const u = r();
    scale[i] = 0.5 + u * u;
    seeds[i] = Math.min(r(), 0.99999994);
  }
  return { positions, scale, seed: seeds };
}
