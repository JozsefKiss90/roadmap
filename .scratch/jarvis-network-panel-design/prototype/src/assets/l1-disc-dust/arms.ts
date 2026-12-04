/**
 * L1.1 disc-dust, the pure half: where the dust lies. No three.js, so Node tests it.
 *
 * One log-spiral arm per tier wedge (the notes wedge has none), taken from the layout maths'
 * wedges. Along an arm the flow phase f (0 to 1) sweeps the angle linearly across the wedge, less
 * a pad at each side, while the radius grows geometrically from DUST_R_IN to DUST_R_OUT: a log
 * spiral, r = r_in · exp(k · sweep). A sprite scatters about its arm by at most 90 % of the pad in
 * angle and 4 % in radius, so no flow phase or scatter takes it out of its wedge or into the reserved
 * centre. Angles and radii are in layout units (see src/layout/existing.ts).
 */
import { CENTRE_RADIUS, RADII } from '../../layout/index.ts';

/** Where the arms start and end, in layout units: clear of the reserved centre, inside the plates. */
export const DUST_R_IN = CENTRE_RADIUS + 32;
export const DUST_R_OUT = RADII.plateOuter - 18;
/** The share of a wedge's span left clear at each side of the arm's sweep (the scatter's room). */
export const DUST_PAD = 0.14;
/** Radial scatter about the arm, as a share of the radius. */
const R_SCATTER = 0.04;
/** The largest and smallest sprite edge, in world units. */
export const DUST_SPRITE_MAX = 0.13;
export const DUST_SPRITE_MIN = 0.035;

export interface DustArm { id: string; a0: number; a1: number }
/** A wedge of the layout maths (the notes wedge marked). */
export type DustWedge = { id: string; a0: number; a1: number; notes?: boolean };
export interface DustPoint { a: number; r: number }
export interface DustSprite {
  arm: DustArm;
  /** The flow phase at rest, 0 to 1 along the arm. */
  f: number;
  /** Angular and radial scatter, each in [-1, 1]. */
  ja: number;
  jr: number;
  /** Sprite edge, world units. */
  size: number;
  /** 0 violet to 1 orange. */
  mix: number;
  /** Twinkle phase, radians. */
  phase: number;
  /** Height above the plane, world units. */
  y: number;
}

/** One arm per tier wedge, in wedge order. */
export function dustArms(wedges: readonly DustWedge[]): DustArm[] {
  return wedges.filter((w) => !w.notes).map((w) => ({ id: w.id, a0: w.a0, a1: w.a1 }));
}

/** A point of an arm at flow phase f (wrapped into [0, 1)), scattered by ja and jr in [-1, 1]. */
export function dustPoint(arm: DustArm, f: number, ja: number, jr: number): DustPoint {
  const span = arm.a1 - arm.a0, pad = span * DUST_PAD;
  const u = f - Math.floor(f);
  const core = arm.a0 + pad + u * (span - 2 * pad);
  const r = DUST_R_IN * Math.pow(DUST_R_OUT / DUST_R_IN, u);
  return { a: core + clamp(ja) * pad * 0.9, r: r * (1 + clamp(jr) * R_SCATTER) };
}

/** A seeded field of `count` sprites, dealt round the arms in turn. */
export function dustField(wedges: readonly DustWedge[], count: number, seed = 1): DustSprite[] {
  const arms = dustArms(wedges);
  const rand = mulberry32(seed);
  const bell = () => (rand() + rand() + rand()) / 1.5 - 1; // [-1, 1], heaped at the arm's core
  const out: DustSprite[] = [];
  for (let i = 0; i < count; i += 1) {
    const big = Math.pow(rand(), 3);
    out.push({
      arm: arms[i % arms.length]!,
      f: rand(),
      ja: bell(),
      jr: bell(),
      size: DUST_SPRITE_MIN + big * (DUST_SPRITE_MAX - DUST_SPRITE_MIN),
      mix: rand(),
      phase: rand() * Math.PI * 2,
      y: 0.006 + rand() * 0.07,
    });
  }
  return out;
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
