/**
 * L5.1 tool voxels (spec revision 3, D10; ticket 36): the numbers shared by every standing status
 * the one factory draws. Each status's own form (its size, fill, outline) is in its own file
 * (l6-implemented, l6-raised, l6-catalogued, l6-faint, l6-retired); src/assets/l5-tool-star/form.ts
 * reads all six into one table.
 *
 * Every tool is a shaded cube (the kit's voxel: face shades top 1, ±x 0.72, ±z 0.5, bottom 0.3) at
 * its star position, yawed to face the centre [S0]. The colours are the D6 roles, painted in the
 * scene theme whatever the page theme (D6, D11).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l5-tool-star',
  code: 'L5.1',
  family: 'M05',
  colours: { lit: 'voxelLit', edge: 'voxelEdge', catalogued: 'voxelCatalogued', retired: 'structureDim' },
  params: {
    /** A hovered, focused or legend-highlighted tool's size over its resting one: kept from v1. */
    focusSize: g(1.25),
    /** The same tool's outline width and fill emission over its resting ones [designed: 36]. */
    focusOutline: p(1.3, 1, 1.6),
    focusEmission: p(1.25, 1, 1.5),
    /** The fill's emission over its D6 colour: the frame draws voxel.lit as it is [S0]. */
    emission: g(1),
    /** The ignite flash (on reveal and when a status becomes implemented): white mixed into the fill at its height [designed: 36]. */
    igniteFlash: p(0.7, 0.4, 0.9),
    /** Under a focus, an unrelated tool keeps this share of its alpha and outline, and of its height: kept from v1. */
    unrelatedAlpha: g(0.3),
    unrelatedOutline: g(0.4),
    unrelatedHeight: g(0.65),
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
    /** The reveal (L9.3): a mark grows from this share of its size to all of it, eased (kit/reveal.ts). */
    revealFloor: g(0.3),
  },
  fixed: {
    /** One instanced box for every tool, the pick target; one line object per outline colour group. */
    instanced: true,
    kit: 'voxel',
    /** Only implemented voxels and their outline feed the bloom (D5): the others draw black into its source. */
    bloom: 'implemented only',
    blending: 'normal',
    depthWrite: true,
  },
  notes: [
    'Hover, focus and a legend highlight are one flag (v1).',
    'The crystal of v1 (octahedron, spin, split facets) is gone: the frame draws still, yawed cubes [S0].',
  ],
});
