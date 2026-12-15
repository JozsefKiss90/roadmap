/**
 * Mock-up revision of L6.2 (l6-raised): emission by weight: the raised stem a step brighter.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-raised.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { stemAlpha: p(0.5, 0.3, 0.5) });
