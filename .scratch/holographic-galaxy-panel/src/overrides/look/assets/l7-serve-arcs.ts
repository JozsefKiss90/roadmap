/**
 * Mock-up revision of L7.1 (l7-serve-arcs): luminescence and a travelling pulse (hot core and band: moves.ts); the halo up so the arc blooms.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l7-serve-arcs.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { haloAlpha: p(0.14, 0, 0.18) });
