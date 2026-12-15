/**
 * Mock-up revision of L7.2 (l7-focus-beams): luminescence and its travelling pulse stronger (hot core: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l7-focus-beams.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { one: { haloAlpha: p(0.18, 0.06, 0.18) }, pulseGain: p(1.5, 0.5, 1.5) });
