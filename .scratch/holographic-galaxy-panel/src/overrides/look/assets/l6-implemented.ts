/**
 * Mock-up revision of L6.1 (l6-implemented): emission by weight: implemented is the heaviest star state, its outline at the top of its range.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-implemented.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { outlineEmission: p(1.4, 1, 1.4) });
