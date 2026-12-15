/**
 * Mock-up revision of L5.2 (l5-need-glyph): luminescence: a laser stroke, its halo and bloom share up (hot core: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l5-need-glyph.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { servedHaloAlpha: p(0.18, 0.06, 0.18), bloomEmission: p(2.5, 1.9, 3) });
