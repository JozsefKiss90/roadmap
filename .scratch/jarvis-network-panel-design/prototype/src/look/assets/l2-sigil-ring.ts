/**
 * L2.3 sigil-ring v3, the block dial (spec revision 3, D9 [S0], ruling R1; ticket 34): at r 462 one
 * bar of voxel blocks per tier wedge (none for the notes wedge), lit by the tier's implemented share
 * on R1's log scale; the last lit block outlined in tile.hot. The numerals moved to the L2.4 chips
 * (D2). The numbers are the direction frame's (`blockDial` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), and the
 * tier light (a hovered or focused tier) is designed here [designed: 34].
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-sigil-ring',
  code: 'L2.3',
  family: 'M03',
  alsoFamily: 'M05',
  colours: {
    /** D6: a lit block. */
    lit: 'voxelLit',
    /** D6: an unlit block. */
    off: 'barOff',
    /** D6: the last lit block's outline. */
    outline: 'tileHot',
    /** [designed: 34] What a lit tier's unlit blocks lift toward (D6 tile.base). */
    offLit: 'tileBase',
  },
  params: {
    /** A lit block's edge, world units, and the pitch along the arc over the block [S0]. */
    block: p(0.05, 0.044, 0.056),
    pitch: p(1.35, 1.25, 1.5),
    /** A lit block is raised to this share of its size; an unlit one sits lower and smaller [S0]. */
    litRise: p(0.35, 0.3, 0.45),
    offRise: p(0.15, 0.1, 0.2),
    offScale: p(0.8, 0.7, 0.9),
    /** The last lit block's outline (D4 voxel outline family) [S0]: 1 px, alpha 0.8, halo 0.12; emission 1.1 [S0]. */
    outline: { widthPx: p(1, 1, 1.25), alpha: p(0.8, 0.7, 0.9), haloAlpha: p(0.12, 0, 0.18) },
    outlineEmission: p(1.1, 0.9, 1.2),
    /**
     * [designed: 34] A lit tier (hovered, or focused): its lit blocks' colour is multiplied up to
     * this, its unlit blocks lift this far from bar.off toward tile.base,
     * and its outline's alpha is multiplied up to this (at most 1). Eased over L2.1's settle time.
     */
    litGain: p(1.4, 1.15, 1.7),
    offLift: p(0.7, 0.4, 1),
    outlineGain: p(1.25, 1, 1.5),
    /** [designed: 34] The pick band round each half bar (two pick targets a tier, as v2's glyphs), world units across the ring. */
    pickDepth: g(0.24),
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
  },
  fixed: {
    kit: 'voxel (src/assets/kit/voxel.ts): every block of every bar in one instanced draw call; the outlines one vector line (two draws)',
    litCount: 'ruling R1: max(1 if any implemented, round(n × log(1 + 99·share) / log 100))',
    /**
     * Off the bloom layer, as the direction frame draws them (crisp blocks, no glow): D0, the frame
     * wins over D5's bloom list. Composed with bloom the lime washed out and the blocks merged (ticket 34
     * capture). For the lead and ticket 40 (post balance) to rule.
     */
    bloom: false,
    dimmed: 'another tier focused: the bar stays at rest [designed: 34]',
    low: 'the low tier draws the same blocks and outline; it has no bloom [designed: 34]',
    light: 'the D6 roles, which are the same in both themes [designed: 34]',
  },
  notes: [
    'The registry keeps the name sigil-ring (D2: identities stay): the dial is its re-role. The numerals and signs are gone; the tier digit leads the L2.4 chip.',
    'The picks keep v2\'s target: one instanced, never-rendered mesh "sigil-ring:glyphs" with two instances a tier (T0, T0, T1, T1, ...), now covering the two halves of the tier\'s bar.',
  ],
});
