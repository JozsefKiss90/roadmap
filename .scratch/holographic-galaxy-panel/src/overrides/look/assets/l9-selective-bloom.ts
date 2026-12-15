/**
 * Mock-up revision of L9.1 (l9-selective-bloom): bloom strength raised; the threshold is kept, so only light sources bloom.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l9-selective-bloom.ts';
import { tuned } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { intensity: tuned(1.6, 0.8, 0.6, 1.2) });
