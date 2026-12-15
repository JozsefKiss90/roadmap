/**
 * Mock-up revision of L8.5 (l8-controls): transparency, a glass panel with a 1 px luminous border: the
 * glass more see-through, its 1 px rim (rimPx, unchanged) near full alpha. Type is unchanged.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l8-controls.ts';
import { tuned } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { glassAlpha: tuned(0.84, 0.55, 0.5, 0.92), rimAlpha: tuned(0.42, 0.9, 0.4, 0.9) });
