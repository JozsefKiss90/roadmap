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
    /**
     * The edge strength over full neon: D12's 0.08 to 0.16 over the opacity 0.4 is 0.2 to 0.4. Today
     * 0.2 (index 0.08, D12's floor); 0.3 is D12's target, index 0.12, so the small faint stars keep
     * closed, visible outlines at rest. The look pins hold it to 0.4 (index 0.16).
     */
    edge: tuned(0.2, 0.3, 0.2, 0.4),
    /** The original's faint opacity: grounded. Its size (0.45 of an implemented star's) is geometry and stays in form.ts. */
    opacity: g(0.4),
  },
});
