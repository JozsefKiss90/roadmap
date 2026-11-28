/**
 * The tiers' numbers as Roman numerals: "T7" is "VII". Rome had no numeral for nought; the
 * computists of the early Middle Ages wrote N, for nulla, and so does the stone.
 */
const NUMERALS: readonly (readonly [number, string])[] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function roman(tier: string): string {
  const found = /^T(\d+)$/.exec(tier);
  if (!found) return tier;
  let left = Number(found[1]);
  if (left === 0) return 'N';
  let numeral = '';
  for (const [worth, letters] of NUMERALS) {
    while (left >= worth) {
      numeral += letters;
      left -= worth;
    }
  }
  return numeral;
}

/** The face the tiers are written in where they are numbered so: its capitals are those of Roman inscriptions. */
export const ROMAN_FACE = '"Marcellus", "Instrument Serif", serif';
