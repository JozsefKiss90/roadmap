/**
 * Mock-up revision of L3.2 (l3-orbit-halos): transparency: thinner and fainter specks, added as light (additive: moves.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l3-orbit-halos.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { classes: { small: { sizePx: p(1.25, 1.25, 1.75), alpha: p(0.35, 0.35, 0.55) }, mid: { sizePx: p(2.25, 2.25, 2.75), alpha: p(0.6, 0.6, 0.8) }, big: { sizePx: p(3.75, 3.75, 4.25), alpha: p(0.85, 0.85, 1) } } });
