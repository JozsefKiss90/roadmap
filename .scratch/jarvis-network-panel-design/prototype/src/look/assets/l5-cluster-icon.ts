/**
 * L5.3 cluster-icon v3: the cluster gem as a standalone icon. It wraps the L4.1 factory and so
 * inherits the whole holographic obsidian look (spec D7, D14 row L5.3) from
 * src/look/assets/l4-cluster-cartouche.ts; only what is the icon's own is here.
 */
import { defineAssetLook } from '../materials.ts';
import { p } from '../param.ts';
import gem from './l4-cluster-cartouche.ts';

export default defineAssetLook({
  id: 'l5-cluster-icon',
  code: 'L5.3',
  family: 'M04',
  colours: { ...gem.colours },
  params: {
    /**
     * Framebuffer px per px of edge width that the gem is told in the legend. The legend draws each
     * icon into a cell of 48 device px (src/meta/legend-icons.ts ICON_CELL) and shows it at 18 CSS px
     * (src/meta/meta.css .g-legend .icon), with a renderer whose own pixel ratio is 1; those two are
     * the legend's, not the icon's, and are not repeated here. The cell's real ratio (2.67) would hold
     * the edge at its full CSS width, which on a gem a dozen CSS px across leaves no face: the icon
     * turns into a pink blob. At 1 the facet edges are one cell pixel wide, so once the cell is
     * scaled down the table and the crown's faces stay dark between them.
     */
    legendEdgeScale: p(1.0),
  },
  notes: ['Every other number is L4.1\'s (l4-cluster-cartouche.ts): the icon is that factory given one tile.'],
});
