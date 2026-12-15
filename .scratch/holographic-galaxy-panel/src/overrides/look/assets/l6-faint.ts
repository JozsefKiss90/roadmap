/**
 * Mock-up revision of L6.4 (l6-faint): emission by weight: faint is light, its rest emission down.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-faint.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { restEmission: p(1, 1, 1.5) });
