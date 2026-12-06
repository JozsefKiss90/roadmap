/**
 * L5.3 cluster-icon v3: the cluster gem as a standalone icon. It wraps the L4.1 factory and so
 * inherits the whole holographic obsidian look (spec D7, D14 row L5.3) from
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
     * Framebuffer px per px of edge width that the gem is told in the legend. The legend draws each
     * icon into a cell of 48 device px (src/meta/legend-icons.ts ICON_CELL) and shows it at 18 CSS px
     * (src/meta/meta.css .g-legend .icon), with a renderer whose own pixel ratio is 1; those two are
     * the legend's, not the icon's, and are not repeated here. The cell's real ratio (2.67) would hold
     * the edge at its full CSS width, which on a gem a dozen CSS px across leaves no face: the icon
     * turns into a pink blob; at 1 the icon is a dark oval in which no facet reads. At 1.3 the outline
     * and the table read as lines of light and the crown's faces stay dark between them.
     */
    legendEdgeScale: p(1.4),
    /**
     * The light a lit face gives off in the legend (D7.5's faint x 0.6 [P, 0.3-1.0], the spec's own
     * value): the legend draws the icon without the composer's bloom and some 13 device px across,
     * where L4.1's dark-glass faint x 0.3 leaves a dark spot. Here the body is tinted, so the icon
     * reads as an outlined rose stone. Only the legend's offscreen render uses it.
     */
    legendFaceEmission: emit('faint', p(1.0, 0.3, 1.0)),
  },
  notes: ['Every other number is L4.1\'s (l4-cluster-cartouche.ts): the icon is that factory given one tile.'],
});
