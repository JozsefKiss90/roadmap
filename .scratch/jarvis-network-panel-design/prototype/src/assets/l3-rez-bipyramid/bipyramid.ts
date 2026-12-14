/**
 * The REZ luminous bipyramid's pure maths, derived from the approved L3.4 sphere: where the facet,
 * interior and band particles sit on a fixed square-bipyramid hull. Seeded: the same seed gives the
 * same point set. Lengths are world units from the centre; the local hull is
 * max(abs(x), abs(z)) / halfWidth + abs(y) / halfHeight <= 1, with equatorial corners (±A, 0, ±A) and
 * apices (0, ±H, 0). Node runs it without a renderer; the object's .20 centre lift and any motion
 * belong to the factory and its material.
 */
import { rng } from '../../look/rng.ts';

export interface BipyramidParticles {
  /** x y z per particle. */
  positions: Float32Array;
  /** Outward unit face normal per facet particle; (0, 0, 0) for interior and band points. */
  normals: Float32Array;
  /** Per particle: its size scale, a seed in [0, 1) for its colour, and its kind (0 facet, 1 interior, 2 primary band, 3 accent). */
  scale: Float32Array;
  seed: Float32Array;
  kind: Float32Array;
  /** 1 - smoothstep(0, .10, min barycentric) on facet points; 0 elsewhere. */
  edge: Float32Array;
  /** Face id 0-7 on facet points (0-3 upper, 4-7 their lower mirrors); -1 elsewhere. */
  face: Float32Array;
  /** Band lane 0-4 on band points; -1 elsewhere. */
  lane: Float32Array;
}

type Vec3 = [number, number, number];

/** A standard normal draw (Box–Muller) from a uniform source. */
function normal(r: () => number): number {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** The weighted edge score: 1 on the triangle's edges, falling smoothly to 0 at a min barycentric of .10. */
function edgeScore(minBary: number): number {
  const t = Math.max(0, Math.min(1, minBary / 0.10));
  return 1 - t * t * (3 - 2 * t);
}

/** Barycentrics (apex first) uniform over the triangle's area, by reflection of the unit square. */
function areaBarycentrics(r: () => number): Vec3 {
  let u = r(), v = r();
  if (u + v > 1) { u = 1 - u; v = 1 - v; }
  return [1 - u - v, u, v];
}

/** The triangle's point at barycentrics w over its vertices v. */
function baryPoint(w: Vec3, v: Vec3[]): Vec3 {
  return [
    w[0] * v[0][0] + w[1] * v[1][0] + w[2] * v[2][0],
    w[0] * v[0][1] + w[1] * v[1][1] + w[2] * v[2][1],
    w[0] * v[0][2] + w[1] * v[1][2] + w[2] * v[2][2],
  ];
}

interface Face {
  /** The triangle: the apex, then the two equatorial corners. */
  v: Vec3[];
  /** Its outward unit normal, from the cross product checked against the triangle's centroid. */
  n: Vec3;
}

/** The eight congruent faces: 0-3 over the upper apex, 4-7 the same edges under the lower apex. */
function faceSet(A: number, H: number): Face[] {
  const c: Vec3[] = [[A, 0, A], [A, 0, -A], [-A, 0, -A], [-A, 0, A]];
  const list: Face[] = [];
  for (let s = 0; s < 2; s += 1) {
    const apex: Vec3 = [0, s === 0 ? H : -H, 0];
    for (let f = 0; f < 4; f += 1) {
      const b = c[f], d = c[(f + 1) % 4];
      const ux = b[0] - apex[0], uy = b[1] - apex[1], uz = b[2] - apex[2];
      const vx = d[0] - apex[0], vy = d[1] - apex[1], vz = d[2] - apex[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const cx = (apex[0] + b[0] + d[0]) / 3, cy = (apex[1] + b[1] + d[1]) / 3, cz = (apex[2] + b[2] + d[2]) / 3;
      if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const len = Math.hypot(nx, ny, nz);
      list.push({ v: [apex, b, d], n: [nx / len, ny / len, nz / len] });
    }
  }
  return list;
}

/** The five lane centres (y ×H, z ×A) and the broken x intervals ×A; the gaps between them stay empty. */
const LANE_Y = [-0.050, -0.025, 0, 0.025, 0.050];
const LANE_Z = [-0.44, -0.22, 0, 0.22, 0.44];
const X_INTERVALS: [number, number][] = [[-1.40, -0.94], [-0.78, -0.20], [-0.05, 0.47], [0.65, 1.40]];
const X_SPAN = X_INTERVALS.reduce((s, [lo, hi]) => s + hi - lo, 0);

/** A band point of lane l: x by interval length across the broken run, y and z jittered about the centres. */
function bandPoint(r: () => number, lane: number, A: number, H: number): Vec3 {
  const y = LANE_Y[lane] * H + (r() * 2 - 1) * 0.008 * H;
  const z = LANE_Z[lane] * A + (r() * 2 - 1) * 0.03 * A;
  let t = r() * X_SPAN, lo = X_INTERVALS[3][0], hi = X_INTERVALS[3][1];
  for (const [a, b] of X_INTERVALS) {
    if (t < b - a) { lo = a; hi = b; break; }
    t -= b - a;
  }
  return [A * (lo + r() * (hi - lo)), y, z];
}

/**
 * The point buffers in kind order: the 4,800 facet points (600 per face: 480 uniform by area plus
 * 120 hugging a random edge, each displaced by a clamped ±2.5σ draw of σ .009A along the face
 * normal, no reprojection), the 640 interior points (a random face's area point scaled by
 * .88·cbrt(u)), then the five broken X lanes' 720 primary and 240 accent band points. Scales are
 * .5 + u²; seeds stay in [0, 1) after Float32 rounding.
 */
export function bipyramidParticles(seed: string, halfWidth: number, halfHeight: number): BipyramidParticles {
  const r = rng(seed), n = 6400, A = halfWidth, H = halfHeight;
  const positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), scale = new Float32Array(n),
    seeds = new Float32Array(n), kind = new Float32Array(n), edge = new Float32Array(n),
    face = new Float32Array(n), lane = new Float32Array(n);
  const faces = faceSet(A, H);
  for (let i = 0; i < n; i += 1) {
    const k = i < 4800 ? 0 : i < 5440 ? 1 : i < 6160 ? 2 : 3;
    let p: Vec3, nm: Vec3, e = 0, f = -1, l = -1;
    if (k === 0) {
      const fi = (i / 600) | 0, j = i % 600;
      const fc = faces[fi];
      let w: Vec3;
      if (j < 480) {
        w = areaBarycentrics(r);
      } else {
        // The edge cohort: an edge chosen uniformly, the opposite weight in [0, .045], the rest split evenly.
        const o = (r() * 3) | 0, wo = r() * 0.045, t = r();
        w = [0, 0, 0];
        w[o] = wo;
        w[(o + 1) % 3] = (1 - wo) * t;
        w[(o + 2) % 3] = (1 - wo) * (1 - t);
      }
      const d = Math.max(-2.5, Math.min(2.5, normal(r))) * 0.009 * A;
      p = baryPoint(w, fc.v);
      p = [p[0] + fc.n[0] * d, p[1] + fc.n[1] * d, p[2] + fc.n[2] * d];
      nm = fc.n;
      e = edgeScore(Math.min(w[0], w[1], w[2]));
      f = fi;
    } else if (k === 1) {
      // The interior: an equally likely face, an area point of it, scaled about the origin by .88·cbrt(u).
      const fi = (r() * 8) | 0;
      const q = baryPoint(areaBarycentrics(r), faces[fi].v);
      const s = 0.88 * Math.cbrt(r());
      p = [q[0] * s, q[1] * s, q[2] * s];
      nm = [0, 0, 0];
    } else {
      const b = k === 2 ? i - 5440 : i - 6160;
      l = b % 5;
      p = bandPoint(r, l, A, H);
      nm = [0, 0, 0];
    }
    positions.set(p, i * 3);
    normals.set(nm, i * 3);
    const u = r();
    scale[i] = 0.5 + u * u;
    seeds[i] = Math.min(r(), 0.99999994);
    kind[i] = k;
    edge[i] = e;
    face[i] = f;
    lane[i] = l;
  }
  return { positions, normals, scale, seed: seeds, kind, edge, face, lane };
}