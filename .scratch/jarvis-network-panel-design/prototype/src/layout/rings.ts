// Planar placements on y = 0: the cluster cartouches at the rim, the sigil ring, the reserved centre.
import { polar, RADII, S, type MockData, type Layout, type Vec3 } from './existing.ts';
import { roman } from './roman.ts';

/** The reserved centre radius, in layout units: nothing is placed, drawn or picked inside it. */
export const CENTRE_RADIUS = RADII.plateInner;
/** The reserved centre radius in world units. */
export const CENTRE_RADIUS_WORLD = CENTRE_RADIUS * S;
/** Whether a world position falls inside the reserved centre (planar distance; y is ignored). */
export function insideCentre(world: Vec3): boolean {
  return Math.hypot(world[0], world[2]) < CENTRE_RADIUS_WORLD - 1e-12;
}

/** Angular gap left at each end of a cartouche slot, as the old cells did (radians). */
export const CARTOUCHE_GAP = 0.004;

export interface Cartouche {
  id: string;
  tier: string;
  /** centre angle and radius */
  a: number; r: number;
  /** the tile's angular and radial extent */
  a0: number; a1: number; r0: number; r1: number;
  world: Vec3;
}

/** One cartouche per cluster, evenly spaced inside its tier wedge in data order, on the old cell band, y = 0. */
export function clusterCartouches(data: MockData, layout: Layout): Cartouche[] {
  const out: Cartouche[] = [];
  const r0 = RADII.cellInner, r1 = RADII.cellOuter, r = (r0 + r1) / 2;
  for (const w of layout.wedges) {
    if (w.notes) continue;
    const row = data.clusters.filter((c) => c.tier === w.id);
    const step = (w.a1 - w.a0) / row.length;
    row.forEach((c, k) => {
      const s0 = w.a0 + k * step, a = s0 + step / 2;
      out.push({ id: c.id, tier: w.id, a, r, a0: s0 + CARTOUCHE_GAP, a1: s0 + step - CARTOUCHE_GAP, r0, r1, world: polar(a, r, 0) });
    });
  }
  return out;
}

/** The twelve signs in their traditional order from Aries; tier Tk takes sign k (T0 Aries … T7 Scorpio). */
export const ZODIAC = [
  ['Aries', '♈'], ['Taurus', '♉'], ['Gemini', '♊'], ['Cancer', '♋'], ['Leo', '♌'], ['Virgo', '♍'],
  ['Libra', '♎'], ['Scorpio', '♏'], ['Sagittarius', '♐'], ['Capricorn', '♑'], ['Aquarius', '♒'], ['Pisces', '♓'],
] as const;

/** A tier's zodiac sign: tier Tk takes ZODIAC[k mod 12]. */
export function zodiacOf(tier: string): { sign: string; glyph: string } {
  const k = Number(/^T(\d+)$/.exec(tier)?.[1] ?? 0);
  const [sign, glyph] = ZODIAC[k % ZODIAC.length]!;
  return { sign, glyph };
}

/** Arc length between a wedge's mid line and each of its two sigils, in layout units. */
export const SIGIL_SPACING = 14;

export interface SigilPlace { a: number; r: number; world: Vec3 }
export interface Sigil {
  tier: string;
  numeral: string;
  zodiac: { sign: string; glyph: string };
  /** the numeral sits just before the wedge's mid line, the sign just after (clockwise) */
  numeralAt: SigilPlace;
  zodiacAt: SigilPlace;
}

/** One numeral and one zodiac sign per tier wedge on the bezel ring (RADII.sigilRing), y = 0, T0 written "N". */
export function sigilRing(layout: Layout): Sigil[] {
  const r = RADII.sigilRing;
  const place = (a: number): SigilPlace => ({ a, r, world: polar(a, r, 0) });
  return layout.wedges.filter((w) => !w.notes).map((w) => {
    const mid = (w.a0 + w.a1) / 2, d = Math.min(SIGIL_SPACING / r, (w.a1 - w.a0) / 4);
    return { tier: w.id, numeral: roman(w.id), zodiac: zodiacOf(w.id), numeralAt: place(mid - d), zodiacAt: place(mid + d) };
  });
}
