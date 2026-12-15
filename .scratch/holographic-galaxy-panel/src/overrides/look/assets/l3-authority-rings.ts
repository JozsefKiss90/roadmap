/**
 * Mock-up revision of L3.1 (l3-authority-rings): luminescence along a travelling band (moves.ts); a little more of the tiles' light in the bloom.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l3-authority-rings.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { bloomEmission: p(4, 1.5, 4.5) });
