/**
 * Mock-up revision of L6.7 (l6-active): emission by weight: active a step brighter at rest.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-active.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { rest: p(1.2, 0.8, 1.2) });
