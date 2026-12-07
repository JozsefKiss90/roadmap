/**
 * L2.3 sigil-ring v3, the block dial (spec revision 3, D9 [S0], ruling R1; ticket 34): at r 462 one
 * bar of voxel blocks per tier wedge (none for the notes wedge), lit by the tier's implemented share
 * on R1's log scale; the last lit block outlined in tile.hot. The numerals moved to the L2.4 chips
 * (D2). The numbers are the direction frame's (`blockDial` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40), and the
 * tier light (a hovered or focused tier) is designed here [designed: 34].
 *
 * v5 (the owner's recolour, 2026-12-07): the lime lit blocks and dark green unlit blocks read like
 * the catalogued tool cubes. The dial now takes a variant of the authority ring's violets: lit blocks
 * dial.lit, an electric ultraviolet-magenta as vibrant as the lime, ON the bloom layer (D5 lists the lit
 * dial blocks), where only the lit blocks feed the bloom source, at `bloomEmission`, so the glow is
 * crisp; unlit blocks dial.off, a deep violet; the last lit block's outline dial.edge, a pale magenta;
 * a lit tier's unlit blocks lift toward dial.lift. Sizes and the tier light are as before.
 *
 * Recolour 2 (the owner's second request, 2026-12-07, still v5 in review): the unlit blocks glow too,
 * at their own bloom emission (`offBloomEmission`), clearly dimmer than the lit ones.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l2-sigil-ring',
  code: 'L2.3',
  family: 'M03',
  alsoFamily: 'M05',
  colours: {
    /** D6 dial.lit: a lit block (the owner's recolour; voxel.lit before). */
    lit: 'dialLit',
    /** D6 dial.off: an unlit block (bar.off before). */
    off: 'dialOff',
    /** D6 dial.edge: the last lit block's outline (tile.hot before). */
    outline: 'dialEdge',
    /** [designed: 34] What a lit tier's unlit blocks lift toward: D6 dial.lift (tile.base before). */
    offLit: 'dialLift',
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
     * this, its unlit blocks lift this far from dial.off toward dial.lift,
     * and its outline's alpha is multiplied up to this (at most 1). Eased over L2.1's settle time.
     */
    litGain: p(1.4, 1.15, 1.7),
    offLift: p(0.7, 0.4, 1),
    outlineGain: p(1.25, 1, 1.5),
    /**
     * The owner's recolour: a lit block's colour in the bloom source pass is dial.lit times this (the
     * screen draws it at 1). dial.lit's luminance is 0.25, so its top face clears the bloom threshold
     * (0.75, smoothing 0.08) only above about 3.3; the sides (0.72, 0.5 shades) stay under it, so the
     * glow comes off the top faces alone and stays tight. (Unlit blocks: offBloomEmission, below.)
     */
    bloomEmission: p(3.4, 3.2, 4.5),
    /**
     * Recolour 2 (the owner's second request, 2026-12-07: "Make the deep violet (#251A5E) blocks in the
     * dial glow"): an unlit block's colour in the bloom source is dial.off times this (its rest colour,
     * whatever the tier light). dial.off's luminance is 0.0194, so its top face lands at 0.78 to 0.80,
     * inside the threshold's smoothing band (0.75 to 0.83): it glows at about a third of a lit block's
     * strength, softly, and the sides stay under the threshold, so the glow stays as tight as the lit one.
     */
    offBloomEmission: p(40.5, 40, 41),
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
     * On the bloom layer since the owner's recolour (2026-12-07), as D5 lists the lit dial blocks: a
     * partial member (userData.bloomSource), whose source pass draws the lit blocks alone at
     * bloomEmission and, since recolour 2, the unlit ones at offBloomEmission (black before). Before the
     * recolour, off the bloom (the lime washed out composed with it).
     */
    bloom: 'every block, a partial member: lit at bloomEmission, unlit dimmer at offBloomEmission',
    dimmed: 'another tier focused: the bar stays at rest [designed: 34]',
    low: 'the low tier draws the same blocks and outline; it has no bloom [designed: 34]',
    light: 'the D6 roles, which are the same in both themes [designed: 34]',
  },
  notes: [
    'The registry keeps the name sigil-ring (D2: identities stay): the dial is its re-role. The numerals and signs are gone; the tier digit leads the L2.4 chip.',
    'The picks keep v2\'s target: one instanced, never-rendered mesh "sigil-ring:glyphs" with two instances a tier (T0, T0, T1, T1, ...), now covering the two halves of the tier\'s bar.',
  ],
});
