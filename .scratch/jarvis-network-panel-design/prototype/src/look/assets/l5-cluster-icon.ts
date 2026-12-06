/**
 * L5.3 cluster-icon v3: the cluster gem as a standalone icon. It wraps the L4.1 factory and so
 * inherits the whole holographic obsidian look (spec D7, D14 row L5.3) from
 * src/look/assets/l4-cluster-cartouche.ts; only what is the icon's own is here.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';
import gem from './l4-cluster-cartouche.ts';

export default defineAssetLook({
  id: 'l5-cluster-icon',
  code: 'L5.3',
  family: 'M04',
  colours: { ...gem.colours },
  params: {
    /**
     * The legend draws each icon into a cell of `legendCellPx` device px and shows it at
     * `legendShownPx` CSS px (src/meta/legend-icons.ts ICON_CELL, src/meta/meta.css .icon), with a
     * renderer whose own pixel ratio is 1. Both kept.
     */
    legendCellPx: g(48),
    legendShownPx: g(18),
    /**
     * Framebuffer px per px of edge width that the gem is told there. The cell's real ratio (the
     * cell over the shown size, 2.67) would hold the edge at its full CSS width, which on a gem a
     * dozen CSS px across leaves no face: the icon turns into a pink blob. At this share the facet
     * edges stay lines and the dark faces stay between them once the cell is scaled down.
     */
    legendEdgeScale: p(1.25),
  },
  notes: ['Every other number is L4.1\'s (l4-cluster-cartouche.ts): the icon is that factory given one tile.'],
});
