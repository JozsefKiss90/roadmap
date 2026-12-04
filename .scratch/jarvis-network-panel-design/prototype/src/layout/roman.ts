// Copied from framework-map/prototypes/obelisk-r3f/src/roman.ts, so Jarvis and the map write numerals alike.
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

/** A tier id as a Roman numeral, T0 written "N"; anything else is returned as is. */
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
