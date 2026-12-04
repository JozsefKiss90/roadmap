/**
 * The sigil ring's glyphs, from the layout maths' sigilRing(): per tier its numeral (T0 is N) and its
 * zodiac sign, each on the bezel at y = 0, turned so its top faces the centre (a wedge brought round
 * to face the camera reads upright). Pure maths, no three.js.
 */
import type { Sigil, Vec3 } from '../../layout/index.ts';

export interface SigilGlyph {
  tier: string;
  /** The glyph atlas name: N, I to VII, or a zodiac sign by name. */
  glyph: string;
  kind: 'numeral' | 'zodiac';
  a: number;
  world: Vec3;
  /** Rotation about y of a flat quad whose top is local −z. */
  turn: number;
}

export function sigilGlyphs(sigils: readonly Sigil[]): SigilGlyph[] {
  return sigils.flatMap((s) => [
    { tier: s.tier, glyph: s.numeral, kind: 'numeral' as const, a: s.numeralAt.a, world: s.numeralAt.world, turn: Math.PI - s.numeralAt.a },
    { tier: s.tier, glyph: s.zodiac.sign, kind: 'zodiac' as const, a: s.zodiacAt.a, world: s.zodiacAt.world, turn: Math.PI - s.zodiacAt.a },
  ]);
}
