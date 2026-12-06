/**
 * L1.4 rim-glow v4, re-roled as the rim tier stacks (spec revision 3, D2, D9 [S0], ruling R2;
 * ticket 34): at r halos[0] + 10, on each tier's mid angle, one voxel.lit cube per implemented tool,
 * stacked six high, then a second column; each cube outlined in voxel.edge. The numbers are the
 * direction frame's (`tierStacks` in src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40); a lit tier's stack (hovered or
 * focused) is designed here [designed: 34].
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l1-rim-glow',
  code: 'L1.4',
  family: 'M03',
  colours: {
    /** D6: a stack cube. */
    cube: 'voxelLit',
    /** D6: its outline. */
    edge: 'voxelEdge',
  },
  params: {
    /** A cube's edge, world units [S0]. */
    cube: p(0.075, 0.065, 0.085),
    /** The tier-stack outline (D4): 1 px at alpha 0.55, halo 0.12; emission 1.1 [S0]. */
    outline: { widthPx: p(1, 0.75, 1.25), alpha: p(0.55, 0.45, 0.65), haloAlpha: p(0.12, 0, 0.18) },
    outlineEmission: p(1.1, 0.9, 1.2),
    /**
     * [designed: 34] A lit tier (hovered, or focused; ruling R2): its cubes' colour is multiplied up to
     * this and its outline's alpha up to this (at most 1). Eased over L2.1's
     * settle time; instant under reduced motion.
     */
    litGain: p(1.4, 1.15, 1.7),
    outlineGain: p(1.6, 1, 1.8),
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
    /**
     * The stack spacing [S0] (`tierStacks`): a column steps along the arc by `columnGap` cube edges
     * over the inner halo's world radius plus `columnPad` (world units); a row rises `rowGap` cube edges.
     */
    stack: { columnGap: g(1.08), columnPad: g(0.2), rowGap: g(1.04) },
  },
  fixed: {
    kit: 'voxel (src/assets/kit/voxel.ts): every cube of every stack in one instanced draw call; the outlines one vector line (two draws)',
    /**
     * Off the bloom layer, as the direction frame draws them (crisp cubes, no glow): D0, the frame wins
     * over D5's bloom list. Composed with bloom the stacks washed out to a pale blur (ticket 34
     * capture). For the lead and ticket 40 (post balance) to rule.
     */
    bloom: false,
    counts: 'the scene state\'s implemented tools per tier (mock or day 1); day 1 has none, so no stack',
    dimmed: 'another tier focused: the stack stays at rest [designed: 34]',
    low: 'the low tier draws the same cubes and outlines; it has no bloom [designed: 34]',
    light: 'the D6 roles, which are the same in both themes [designed: 34]',
  },
  notes: [
    'The registry keeps the name rim-glow (D2: identities stay): the stacks are its re-role. v3\'s carved obsidian arch is gone; the particle halo the frame draws there is L3.2\'s (ticket 33).',
  ],
});
