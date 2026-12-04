/**
 * The sigil glyphs as vector paths, in a unit cell (x right, y down, 0 to 1). The zodiac signs are
 * drawn here, not taken from a font: system fonts may lack them or turn them into emoji. The
 * Roman numerals are capitals with bar serifs, in the spirit of Marcellus. Every path keeps inside
 * [0.12, 0.88], so a stroke never reaches its cell's edge.
 */
import { arc, quad } from './raster.ts';
import type { Path, Point } from './raster.ts';

const line = (...points: Point[]): Path => points;
const circle = (cx: number, cy: number, r: number): Path => arc(cx, cy, r, 0, 360, 36);

/** The twelve signs from Aries, by name (the names of src/layout's ZODIAC). */
export const ZODIAC_PATHS: Readonly<Record<string, readonly Path[]>> = {
  // Two ram's horns curling outward from one stem.
  Aries: [line([0.5, 0.82], [0.5, 0.4]), arc(0.355, 0.4, 0.145, 0, 205), arc(0.645, 0.4, 0.145, 180, -25)],
  // A circle under a cradle of horns.
  Taurus: [circle(0.5, 0.63, 0.19), arc(0.5, 0.18, 0.25, 195, 345)],
  // Two pillars under a bowed lintel and on a bowed sill.
  Gemini: [line([0.38, 0.3], [0.38, 0.7]), line([0.62, 0.3], [0.62, 0.7]), quad([0.22, 0.22], [0.5, 0.34], [0.78, 0.22]), quad([0.22, 0.78], [0.5, 0.66], [0.78, 0.78])],
  // Two claws, each a small circle with a tail, turned about the centre.
  Cancer: [circle(0.3, 0.4, 0.085), quad([0.3, 0.315], [0.58, 0.18], [0.82, 0.34]), circle(0.7, 0.6, 0.085), quad([0.7, 0.685], [0.42, 0.82], [0.18, 0.66])],
  // A small circle, a loop over the top, a tail flicked out.
  Leo: [circle(0.3, 0.64, 0.1), [...arc(0.5, 0.4, 0.17, 215, -30), ...quad([0.647, 0.485], [0.56, 0.76], [0.82, 0.76]).slice(1)]],
  // An m whose last stroke loops back across itself.
  Virgo: [
    [[0.18, 0.76], [0.18, 0.38], ...arc(0.27, 0.38, 0.09, 180, 0, 12), [0.36, 0.76]],
    [[0.36, 0.38], ...arc(0.45, 0.38, 0.09, 180, 0, 12), [0.54, 0.7]],
    [...quad([0.54, 0.7], [0.58, 0.46], [0.8, 0.46]), ...quad([0.8, 0.46], [0.8, 0.72], [0.6, 0.86]).slice(1)],
  ],
  // A sun setting on the horizon: a bar, and a dome rising from shoulders.
  Libra: [line([0.18, 0.76], [0.82, 0.76]), [[0.18, 0.6], [0.38, 0.6], ...arc(0.5, 0.5, 0.157, 220, -40, 28), [0.82, 0.6]]],
  // An m whose last stroke ends in a raised arrow.
  Scorpio: [
    [[0.16, 0.74], [0.16, 0.38], ...arc(0.25, 0.38, 0.09, 180, 0, 12), [0.34, 0.74]],
    [[0.34, 0.38], ...arc(0.43, 0.38, 0.09, 180, 0, 12), ...quad([0.52, 0.38], [0.52, 0.76], [0.82, 0.72]).slice(1)],
    line([0.72, 0.63], [0.82, 0.72], [0.71, 0.8]),
  ],
  // An arrow loosed up and to the right, with a cross stroke.
  Sagittarius: [line([0.2, 0.8], [0.8, 0.2]), line([0.56, 0.2], [0.8, 0.2], [0.8, 0.44]), line([0.31, 0.47], [0.53, 0.69])],
  // A V that runs on into a loop and a tail.
  Capricorn: [line([0.18, 0.3], [0.3, 0.72], [0.42, 0.3], [0.5, 0.7]), circle(0.62, 0.66, 0.1), quad([0.62, 0.76], [0.58, 0.86], [0.42, 0.84])],
  // Two waves of water.
  Aquarius: [
    line([0.16, 0.44], [0.27, 0.34], [0.38, 0.44], [0.5, 0.34], [0.62, 0.44], [0.73, 0.34], [0.84, 0.44]),
    line([0.16, 0.66], [0.27, 0.56], [0.38, 0.66], [0.5, 0.56], [0.62, 0.66], [0.73, 0.56], [0.84, 0.66]),
  ],
  // Two fish back to back, bound by a cord.
  Pisces: [arc(0.0, 0.5, 0.34, -56, 56), arc(1.0, 0.5, 0.34, 124, 236), line([0.24, 0.5], [0.76, 0.5])],
};

/** Letter strokes in a box of the letter's own width, cap height from y 0.3 to 0.7. */
const TOP = 0.3;
const BASE = 0.7;
const SERIF = 0.045;
const LETTERS: Record<'I' | 'V' | 'N', { width: number; paths: (x: number) => Path[] }> = {
  I: {
    width: 0.09,
    paths: (x) => [line([x + 0.045, TOP], [x + 0.045, BASE]), line([x + 0.045 - SERIF, TOP], [x + 0.045 + SERIF, TOP]), line([x + 0.045 - SERIF, BASE], [x + 0.045 + SERIF, BASE])],
  },
  V: {
    width: 0.26,
    paths: (x) => [line([x + 0.03, TOP], [x + 0.13, BASE], [x + 0.23, TOP]), line([x + 0.03 - SERIF, TOP], [x + 0.03 + SERIF, TOP]), line([x + 0.23 - SERIF, TOP], [x + 0.23 + SERIF, TOP])],
  },
  N: {
    width: 0.28,
    paths: (x) => [
      line([x + 0.04, BASE], [x + 0.04, TOP], [x + 0.24, BASE], [x + 0.24, TOP]),
      line([x + 0.04 - SERIF, BASE], [x + 0.04 + SERIF, BASE]),
      line([x + 0.24 - SERIF, TOP], [x + 0.24 + SERIF, TOP]),
    ],
  },
};
const GAP = 0.03;

/** A numeral's paths, centred in the cell. */
export function numeralPaths(numeral: string): Path[] {
  const letters = [...numeral] as Array<keyof typeof LETTERS>;
  for (const letter of letters) if (!(letter in LETTERS)) throw new Error(`The glyph set draws no letter "${letter}".`);
  const total = letters.reduce((sum, letter) => sum + LETTERS[letter].width, 0) + GAP * (letters.length - 1);
  let x = 0.5 - total / 2;
  const out: Path[] = [];
  for (const letter of letters) {
    out.push(...LETTERS[letter].paths(x));
    x += LETTERS[letter].width + GAP;
  }
  return out;
}

/** The numerals the tier sigils use: T0 is N (nulla), then I to VII. */
export const NUMERALS = ['N', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;
