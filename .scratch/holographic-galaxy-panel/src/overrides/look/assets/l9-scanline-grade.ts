/**
 * Mock-up revision of L9.2 (l9-scanline-grade): the shared scanline: a faint screen scanline and a deeper, still faint, vignette (the pulse clock: pulse.ts).
 * Today's look with these params changed (revise refuses a param today's look does not have).
 */
import today from '@proto/look/assets/l9-scanline-grade.ts';
import { tuned } from '@proto/look/param.ts';
import { revise } from '@holo/revise.ts';

export default revise(today, { scan: tuned(0.045, 0.02, 0, 0.045), vignette: tuned(0.16, 0.2, 0.1, 0.2) });
