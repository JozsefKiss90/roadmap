/**
 * Mock-up revision of L2.1 (l2-tier-plate): transparency: the hover light is lower, near-clear glass (the plate draws nothing at rest).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l2-tier-plate.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { hoverLight: p(0.4, 0.4, 0.8) });
