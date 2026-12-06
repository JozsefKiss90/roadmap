/**
 * L2.1 tier-plate: its numbers from the redesign (spec D10, D14 row L2.1, owner decision O3), as data.
 * The plate draws nothing at rest; hovered or focused it shows its gold outline, tier identity. O3,
 * taken provisionally as the spec recommends, removes the lit wash, so the face carries no colour at
 * all and there is no face scan either (D10's scan applies only if a wash is kept).
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l2-tier-plate',
  code: 'L2.1',
  family: 'M03',
  colours: {
    /** The outline of a tier wedge, of the notes wedge, and what both brighten toward. */
    outline: 'tierGoldEdge',
    outlineNotes: 'tierGoldNotes',
    outlineHot: 'tierGoldHot',
  },
  params: {
    /** O3: the lit wash's most alpha, 0.03 today, removed. */
    wash: tuned(0.03, 0),
    /** The outline, unchanged (D14: "outline width and alpha unchanged [G]"): its alpha, its width in world units, and what hover or focus adds to the width. */
    outlineAlpha: g(0.95),
    outlineWidth: g(0.022),
    outlineWidthLit: g(0.008),
    /** How much of the outline a hovered wedge shows (a focused one shows all of it), and how far its colour goes toward the hot gold. */
    hoverOutline: g(0.85),
    hoverLit: g(0.6),
    /** A lit outline's emission: 1 plus this share of the look's glow level, at full focus. */
    litGlow: g(0.4),
    /** rest "active" (the legend's tier icon), dimmed: the outline keeps 1 minus this. */
    activeDim: g(0.6),
    /** How long hover, focus and dim take to settle, in seconds. */
    settleS: g(0.35),
  },
  fixed: {
    rest: 'draws nothing, and stays the tier\'s pick target',
    bloom: 'none',
  },
  notes: [
    'The unused sweep and sheen clocks of the factory are out of scope and left as they are (D14).',
  ],
});
