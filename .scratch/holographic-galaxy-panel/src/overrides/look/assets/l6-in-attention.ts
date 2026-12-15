/**
 * Mock-up revision of L6.6 (l6-in-attention): emission by weight: attention is the heaviest liveness state, its pulse deeper.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l6-in-attention.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { pulseGain: p(0.9, 0.3, 0.9) });
