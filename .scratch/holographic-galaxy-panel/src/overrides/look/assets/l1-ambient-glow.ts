/**
 * Mock-up revision of L1.3 (l1-ambient-glow): luminescence lower and tighter: the platform and its guide rings dimmer, so the void stays black.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l1-ambient-glow.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { face: { alpha: p(0.64, 0.64, 0.84) }, guide: { alpha: p(0.05, 0.05, 0.2) } });
