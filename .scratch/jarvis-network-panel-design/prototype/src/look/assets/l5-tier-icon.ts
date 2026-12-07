/**
 * L5.4 tier-icon v5 (spec revision 3, D9; ticket 34): the live legend's Tier entry, re-drawn from
 * the two marks a tier shows in the panel: one lit dial block (L2.3's, with its tile.hot outline)
 * beside one stack cube (L1.4's, with its voxel.edge outline) [designed: 34]. Not in the frame; the
 * proportions, colours and outlines are those of the two drawings it quotes.
 *
 * v6 (the owner's recolour, 2026-12-07): the dial block follows L2.3 v5, dial.lit outlined in
 * dial.edge; the stack cube keeps L1.4's voxel.lit and voxel.edge.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l5-tier-icon',
  code: 'L5.4',
  family: 'M03',
  alsoFamily: 'M05',
  colours: {
    /** D6 dial.lit: the dial block (L2.3's lit block, since the recolour). */
    blockLit: 'dialLit',
    /** D6 voxel.lit: the stack cube (L1.4's). */
    lit: 'voxelLit',
    /** D6 dial.edge: the dial block's outline (L2.3's last lit block, since the recolour). */
    blockEdge: 'dialEdge',
    /** D6: the stack cube's outline (L1.4's). */
    cubeEdge: 'voxelEdge',
  },
  params: {
    /** [designed: 34] The dial block over the stack cube: L2.3's 0.05 against L1.4's 0.075 (2 to 3). */
    blockShare: p(0.667, 0.55, 0.8),
    /** [designed: 34] The gap between them, as a share of the cube. */
    gap: p(0.45, 0.3, 0.7),
    /** [designed: 34] The block sits raised by this share of its size, as on the dial. */
    blockRise: p(0.35, 0.3, 0.45),
    /**
     * [designed: 34] Outlines, CSS px at the legend renderer's pixel ratio 1 (one icon cell is 48 device
     * px): a touch over the scene's 1 px so they hold at DPR 1, where the cell is shown at half size.
     * No halo (a halo in a 24 px icon smears its edges).
     */
    blockOutline: { widthPx: p(1.25, 1, 1.5), alpha: p(0.9, 0.7, 1) },
    cubeOutline: { widthPx: p(1.25, 1, 1.5), alpha: p(0.75, 0.55, 0.9) },
    /** [designed: 34] A lit icon (its legend entry hovered, or the tier focused): the voxels' colour multiplied up to this, the outlines' alpha too (at most 1). */
    litGain: p(1.3, 1.1, 1.6),
    /** [designed: 34] Dimmed (another legend entry hovered or isolated): colours and outlines times this. */
    dimShare: p(0.45, 0.3, 0.6),
    /** The ease, seconds (L2.1's settle time). */
    settleS: g(0.35),
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
  },
  fixed: {
    kit: 'voxel (one instanced call for both) and two vector lines (one per outline colour, halos never drawn)',
    bloom: 'none: the legend renderer has no composer',
  },
  notes: [
    'In the meta prototype the scene\'s tiers are L1.4\'s and L2.3\'s: this asset builds with sharedWith and draws nothing there; the legend draws it.',
    'v4 was the gold L2.1 plate with the tier\'s numeral and sign glyphs; spec revision 3 removes both (D2, D9).',
  ],
});
