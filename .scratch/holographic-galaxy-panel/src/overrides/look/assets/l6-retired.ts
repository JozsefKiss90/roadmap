/**
 * Mock-up revision of L6.5 (l6-retired): emission by weight: retired is the lightest, its outline emission down.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-retired.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { outlineEmission: p(1, 1, 1.8) });
