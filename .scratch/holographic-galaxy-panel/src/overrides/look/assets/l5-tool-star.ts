/**
 * Mock-up revision of L5.1 (l5-tool-star): luminescence: a hotter fill (the outline's hot core: moves.ts); the cross flare would need new geometry and is left out.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l5-tool-star.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { emission: p(1.4, 1, 1.4) });
