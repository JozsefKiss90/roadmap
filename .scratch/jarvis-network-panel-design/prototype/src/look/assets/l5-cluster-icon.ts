/**
 * L5.3 cluster-icon v4 (ticket 35): the cluster crystal as a standalone icon. It wraps the L4.1
 * factory and so inherits the whole holographic obsidian crystal (spec revision 3 D7) from
 * src/look/assets/l4-cluster-cartouche.ts; only what is the icon's own is here.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, p } from '../param.ts';
import gem from './l4-cluster-cartouche.ts';

export default defineAssetLook({
  id: 'l5-cluster-icon',
  code: 'L5.3',
  family: 'M04',
  colours: { ...gem.colours },
  params: {
    /**
     * [designed: 35] The legend draws each icon into a cell of 48 device px with a renderer whose
     * pixel ratio is 1 (src/meta/legend-icons.ts) and shows it at 24 CSS px, so a line keeps its
     * device width at DPR 2. The crystal's edges, nodes and specks are drawn this many times their
     * scene width there, so a crystal some 30 device px tall still reads as lines of light.
     */
    legendEdgeScale: p(1.2, 1, 1.6),
    /**
     * [designed: 35] The glass's colour times this in the legend: drawn small and without the
     * composer's bloom, the dark violet glass needs a little light to read as glass against the
     * legend's dark HUD panel. Only the legend's offscreen render uses it.
     */
    legendFaceEmission: emit('glow', p(1.2, 0.8, 1.6)),
  },
  notes: ['Every other number is L4.1\'s (l4-cluster-cartouche.ts): the icon is that factory given one tile.'],
});
