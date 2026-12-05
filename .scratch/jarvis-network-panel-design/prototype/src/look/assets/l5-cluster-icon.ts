/**
 * L5.3 cluster-icon v3: the cluster gem as a standalone icon. It wraps the L4.1 factory and so
 * inherits the whole holographic obsidian look (spec D7, D14 row L5.3) from
 * src/look/assets/l4-cluster-cartouche.ts; only what is the icon's own is here.
 */
import { defineAssetLook } from '../materials.ts';
import { g } from '../param.ts';
import gem from './l4-cluster-cartouche.ts';

export default defineAssetLook({
  id: 'l5-cluster-icon',
  code: 'L5.3',
  family: 'M04',
  colours: { ...gem.colours },
  params: {
    /**
     * The legend draws each icon into a cell of this many device px and shows it at this many CSS
     * px (src/meta/legend-icons.ts ICON_CELL, src/meta/meta.css .icon), with a renderer whose own
     * pixel ratio is 1: the cell over the shown size is the pixel ratio the gem's screen-space edge
     * is drawn for there. Both kept.
     */
    legendCellPx: g(48),
    legendShownPx: g(18),
  },
  notes: ['Every other number is L4.1\'s (l4-cluster-cartouche.ts): the icon is that factory given one tile.'],
});
