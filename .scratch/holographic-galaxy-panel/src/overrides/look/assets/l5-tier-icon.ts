/**
 * Mock-up revision of L5.4 (l5-tier-icon): luminescence: laser strokes, the outlines at full alpha.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l5-tier-icon.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { blockOutline: { alpha: p(1, 0.7, 1) }, cubeOutline: { alpha: p(0.9, 0.55, 0.9) } });
