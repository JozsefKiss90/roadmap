/**
 * Mock-up revision of L5.5 (l5-free-note): luminescence: a laser stroke with a narrow halo (hot core: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l5-free-note.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { haloAlpha: p(0.08, 0, 0.08), onHaloAlpha: p(0.18, 0.08, 0.18) });
