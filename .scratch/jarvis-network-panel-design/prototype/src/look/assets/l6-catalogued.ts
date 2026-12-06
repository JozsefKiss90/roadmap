/**
 * L6.3 catalogued: the unlit crystal (spec D12 rank 5, D14 row L6.3). Its D12 index equals its edge
 * strength, because its edge is the reference colour at the neon level times that strength.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-catalogued',
  code: 'L6.3',
  family: 'M05',
  colours: { face: 'toolGreenCatalogued', edge: 'toolGreenEdge' },
  params: {
    /**
     * The edge strength over full neon, which is its D12 index. Today 0.2; 0.25 is D12's target (in
     * 0.18 to 0.32): it gives the catalogued mass presence at rest and keeps catalogued above
     * retired (0.218) inside rank 5, as today. The forms test, the factory test and check-meta-10
     * hold it to D12's top, 0.32.
     */
    edge: tuned(0.2, 0.25, 0.18, 0.32),
    /** The face: opaque, unlit, as today. */
    faceAlpha: g(1),
    /** The forms table's opacity: kept. Its size (1.8 / 3.2 of an implemented star's) is geometry and stays in form.ts. */
    opacity: g(1),
  },
});
