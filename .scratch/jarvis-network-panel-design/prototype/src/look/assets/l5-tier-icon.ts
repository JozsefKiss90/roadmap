/**
 * L5.4 tier-icon: its numbers from the redesign (spec D12, D14 row L5.4, owner decision O7), as data.
 * The icon is the L2.1 plate (one wedge, shown in its active gold look at rest) with the tier's
 * numeral and sign in L2.3's glyph shader; it inherits both, with uniforms of its own.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l5-tier-icon',
  code: 'L5.4',
  family: 'M03',
  alsoFamily: 'M05',
  colours: {
    // the plate's gold outline (L2.1's), which the icon shows at rest
    outline: 'tierGoldEdge',
    outlineHot: 'tierGoldHot',
    // the sigil (L2.3's glyphs)
    numeral: 'bezelIvory',
    sign: 'bezelGold',
    ignited: 'sigilNeon',
  },
  params: {
    /**
     * O7 (taken provisionally, as the spec recommends): the glyph's side, in the icon's own units, from
     * 0.5 to 0.6, for legibility in the legend. The one sanctioned geometry change of the redesign: it
     * resizes the glyph quad and, through the spread between numeral and sign, moves the two instances.
     */
    glyphSize: tuned(0.5, 0.6),
    /** The glyphs at rest: the colour times this, as on the ring. */
    restLevel: g(0.95),
    /** An ignited glyph: as on the ring (l2-sigil-ring.ts), D12 "Tier glyph, ignited" 0.75 in 0.6 to 0.9; index 0.745. */
    ignited: emit('neon', p(0.8, 0.65, 0.96)),
    /** The ignite's duration in seconds, as today. */
    igniteS: g(0.25),
  },
  fixed: {
    plate: 'the L2.1 factory with rest: "active": its numbers are in l2-tier-plate.ts',
    bloom: 'the glyph mesh, partial: only an ignited glyph draws into the bloom source; the plate never',
  },
  notes: [
    'In the meta prototype the scene\'s tiers are L2.1\'s and L2.3\'s: this asset builds with sharedWith and draws nothing there; the legend draws it.',
    'Range proposed by the implementer, not by the spec: ignited [0.65, 0.96] x neon (M05 says "per status"; the range is the one that keeps the D12 index of the ignited glyph inside 0.6 to 0.9).',
  ],
});
