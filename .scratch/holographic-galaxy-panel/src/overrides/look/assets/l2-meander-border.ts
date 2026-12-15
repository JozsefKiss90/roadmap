/**
 * Mock-up revision of L2.2 (l2-meander-border): luminescence: laser tiles, edges at full alpha and lift, more of their light in the bloom (hot core: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l2-meander-border.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { glass: { edge: p(1, 0.8, 1), edgeLift: p(0.6, 0.1, 0.6) }, bloomEmission: p(3.8, 1.5, 4.5) });
