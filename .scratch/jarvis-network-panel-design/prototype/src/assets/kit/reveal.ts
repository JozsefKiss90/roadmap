/**
 * The kit's one ease and one reveal curve, shared by the marks the reveal (L9.3) grows in: the tool
 * voxels (L5.1), the need glyphs (L5.2) and the free notes (L5.5). Pure, no three.js. The floor each
 * mark starts from is its own look parameter (`revealFloor`).
 */

/** Ease-out cubic: 0 at 0, 1 at 1, fast first. */
export const ease = (k: number): number => 1 - Math.pow(1 - k, 3);

/** A mark's share of its size at reveal progress `k` (0..1): from `floor` up to 1, eased. */
export const reveal = (k: number, floor: number): number => floor + (1 - floor) * ease(k);
