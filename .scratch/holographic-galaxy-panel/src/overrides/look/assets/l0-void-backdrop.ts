/**
 * Mock-up revision of L0.1 (l0-void-backdrop): deeper black: the ground grid recedes, so the void reads black; the faint vignette is L9.2's.
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l0-void-backdrop.ts';
import { p } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { grid: { alpha: p(0.6, 0.6, 1) } });
