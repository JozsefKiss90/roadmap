/**
 * Mock-up revision of L2.3 (l2-sigil-ring): vibrating edges (moves.ts); the outline's halo at the top of its range so the beat reads.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l2-sigil-ring.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { outline: { haloAlpha: p(0.18, 0, 0.18) } });
