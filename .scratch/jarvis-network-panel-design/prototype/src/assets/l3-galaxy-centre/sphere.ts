/**
 * L3.4 v3's pure maths, which Node tests without a renderer: where the shell's and the halo's
 * particles sit, and where the orbital blocks sit on their broken rings. Seeded: the same seed gives
 * the same sphere. Lengths are world units, from the sphere's centre.
 */
import { rng } from '../../look/rng.ts';

export interface SphereParticles {
  /** x y z per particle. */
  positions: Float32Array;
  /** Per particle: its size scale, a seed in [0, 1) for its colour, and its kind (0 shell, 1 halo, 2 inner speck). */
  scale: Float32Array;
  seed: Float32Array;
  kind: Float32Array;
  shell: number;
  haloCount: number;
  innerCount: number;
}

/** A standard normal draw (Box–Muller) from a uniform source. */
function normal(r: () => number): number {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** A uniform direction on the unit sphere. */
function direction(r: () => number): [number, number, number] {
  const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
  return [s * Math.cos(a), z, s * Math.sin(a)];
}

export interface ParticleOptions {
  seed: string;
  radius: number;
  shell: { count: number; jitter: number; scaleMin: number; scaleMax: number };
  halo: { count: number; inner: number; outer: number };
  /** Specks inside the shell, uniform in the ball up to `radius` × the sphere's radius: the hollow's faint fill. */
  inner: { count: number; radius: number };
}

/**
 * The shell's particles first (uniform directions, radius jittered about `radius` by a normal draw of
 * `jitter` × radius, clamped to ±2.5 σ), then the halo's (uniform directions, radius uniform between
 * `inner` and `outer` × radius), then the inner specks (uniform in the ball). Scales are uniform
 * between scaleMin and scaleMax, skewed small.
 */
export function sphereParticles(o: ParticleOptions): SphereParticles {
  const r = rng(o.seed), n = o.shell.count + o.halo.count + o.inner.count;
  const positions = new Float32Array(n * 3), scale = new Float32Array(n), seed = new Float32Array(n), kind = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = i < o.shell.count ? 0 : i < o.shell.count + o.halo.count ? 1 : 2;
    const d = direction(r);
    const rr = k === 1
      ? o.radius * (o.halo.inner + (o.halo.outer - o.halo.inner) * r())
      : k === 2
        ? o.radius * o.inner.radius * Math.cbrt(r())
        : o.radius * (1 + Math.max(-2.5, Math.min(2.5, normal(r))) * o.shell.jitter);
    positions.set([d[0] * rr, d[1] * rr, d[2] * rr], i * 3);
    const u = r();
    scale[i] = o.shell.scaleMin + (o.shell.scaleMax - o.shell.scaleMin) * u * u;
    seed[i] = r();
    kind[i] = k;
  }
  return { positions, scale, seed, kind, shell: o.shell.count, haloCount: o.halo.count, innerCount: o.inner.count };
}

export interface Block {
  /** Which orbit, 0 to 2. */
  orbit: number;
  /** Its angle on the orbit, radians, and its distance from the centre. */
  angle: number;
  radius: number;
  /** Length (along the orbit), height, depth. */
  size: [number, number, number];
  /** A little roll of its own, radians, so the plates do not all lie flat. */
  roll: number;
}

export interface BlockOptions {
  seed: string;
  count: number;
  orbits: number;
  /** Shares of the sphere's radius. */
  inner: number;
  outer: number;
  sphereRadius: number;
  size: [number, number, number];
  spread: number;
  /** The share of each orbit left empty. */
  gap: number;
}

/** The arcs of an orbit that hold blocks: `arcs` runs, each covering (1 − gap) of its share of the turn. */
export function orbitArcs(gap: number, arcs: number, phase: number): [number, number][] {
  const share = (Math.PI * 2) / arcs, out: [number, number][] = [];
  for (let k = 0; k < arcs; k += 1) out.push([phase + k * share, phase + k * share + share * (1 - gap)]);
  return out;
}

/**
 * The blocks, shared between the orbits as evenly as the count allows (the first orbits take the
 * remainder). Each orbit holds three or four arcs with gaps between them; a block sits at a uniform
 * place along its orbit's arcs.
 */
export function orbitalBlocks(o: BlockOptions): Block[] {
  const r = rng(o.seed), out: Block[] = [];
  for (let orbit = 0; orbit < o.orbits; orbit += 1) {
    const n = Math.floor(o.count / o.orbits) + (orbit < o.count % o.orbits ? 1 : 0);
    const arcs = orbitArcs(o.gap, 3 + (orbit % 2), r() * Math.PI * 2);
    for (let i = 0; i < n; i += 1) {
      const [a0, a1] = arcs[Math.floor(r() * arcs.length)]!;
      const k = 1 + (r() * 2 - 1) * o.spread;
      out.push({
        orbit,
        angle: a0 + (a1 - a0) * r(),
        radius: o.sphereRadius * (o.inner + (o.outer - o.inner) * r()),
        size: [o.size[0] * k, o.size[1] * (1 + (r() * 2 - 1) * o.spread * 0.5), o.size[2] * k],
        roll: (r() * 2 - 1) * 0.6,
      });
    }
  }
  return out;
}

/** The chamfered octagon (closed, eight corners) and the centre × as segments in the xy plane. */
export function reticleSegments(size: number, bevel: number, tick: number): [number, number, number, number][] {
  const h = size / 2, b = bevel, t = tick / 2;
  const corners: [number, number][] = [[-h + b, h], [h - b, h], [h, h - b], [h, -h + b], [h - b, -h], [-h + b, -h], [-h, -h + b], [-h, h - b]];
  const segs: [number, number, number, number][] = corners.map((c, i) => { const d = corners[(i + 1) % corners.length]!; return [c[0], c[1], d[0], d[1]]; });
  segs.push([-t, -t, t, t], [-t, t, t, -t]);
  return segs;
}
