/**
 * L6.4 faint: catalogued under Dim (spec D12 rank 5, D14 row L6.4). Smaller and see-through; its D12
 * index is its edge strength times its opacity.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-faint',
  code: 'L6.4',
  family: 'M05',
  colours: { face: 'toolGreenFaint', edge: 'toolGreenEdge' },
  params: {
    /** The edge strength over full neon: D12's 0.08 to 0.16 over the opacity 0.4 is 0.2 to 0.4. Today's 0.2 is kept. */
    edge: tuned(0.2, 0.2, 0.2, 0.4),
    /** The original's faint opacity: grounded. Its size (0.45 of an implemented star's) is geometry and stays in form.ts. */
    opacity: g(0.4),
  },
});
