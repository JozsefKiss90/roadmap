/**
 * Mock-up revision of L6.8 (l6-idle): emission by weight: idle a step quieter at rest.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-idle.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { rest: p(0.9, 0.8, 1.3) });
