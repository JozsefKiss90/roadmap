/**
 * Mock-up revision of L0.4 (l0-shooting-star): luminescence: a white-hot, fully opaque head and a longer tail (additive: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l0-shooting-star.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { alpha: p(1, 0.6, 1), cells: p(12, 6, 12) });
