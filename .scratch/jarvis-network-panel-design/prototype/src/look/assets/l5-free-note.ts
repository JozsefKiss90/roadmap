/**
 * L5.5 free-note: its tunable numbers (spec revision 3, D4 and D10), as data. The factory
 * (src/assets/l5-free-note/factory.ts) draws with these and hard-codes none of them.
 *
 * The direction frame has no free note (the mock has none). `[designed: 37]`, for the owner, checked
 * with `#notes=demo`: a flat wire square tile with one folded corner, lying on the disc at the note's
 * place and squared to its radius, the fold on the outer corner, in `hud.text` at 0.8 (D10). It is
 * the same language as the needs' wire (1 px vector lines through `look.lines`), and a tile as the
 * spoke and authority tiles are, but the only flat outline with a dog-ear, so it reads as a note.
 * - Hover and focus: the tile grows by `highlight` and its wire lifts to `onAlpha` with a halo.
 * - The legend: receded (level 1) and dimmed (level 2) scale every alpha by `recede` and `dim`.
 * - The bob (form.ts BOB, BOB_PERIOD) is as it was; it rests under reduced motion.
 * - Light theme, low tier: the same lines (the scene is identical in both themes; D6).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l5-free-note',
  code: 'L5.5',
  family: 'M05',
  colours: { wire: 'hudIceText' },
  params: {
    /** [designed: 37] the tile's half-size, world units: the need octahedron's (D10). */
    halfSize: p(0.035, 0.03, 0.045),
    /** [designed: 37] the folded corner's leg, as a share of the tile's side. */
    fold: p(0.35, 0.25, 0.45),
    /** D4: a 1 px vector line (±0.25). */
    widthPx: p(1.0, 0.75, 1.25),
    /** D10: hud.text at 0.8 (±0.1). */
    alpha: p(0.8, 0.7, 0.9),
    /** [designed: 37] the fold's own alpha: as the outline. */
    foldAlpha: p(0.8, 0.6, 0.9),
    /** [designed: 37] no halo at rest (D4: halo alphas 0 to 0.18). */
    haloAlpha: p(0, 0, 0.08),
    /** [designed: 37] hover and focus: the tile's scale (1.35 as v1), its wire alpha and its halo alpha. */
    highlight: p(1.35, 1.15, 1.5),
    onAlpha: p(1.0, 0.9, 1.0),
    onHaloAlpha: p(0.14, 0.08, 0.18),
    /** [designed: 37] the legend: every alpha × recede when another entry is hovered, × dim when another kind is isolated. */
    recede: p(0.55, 0.4, 0.7),
    dim: p(0.28, 0.15, 0.4),
    /** The halo is drawn this many times the core's width (the kit's ink default). */
    haloScale: p(3, 2, 4),
    /** The coverage filter's width, device px (as every vector line). */
    filterPx: p(1),
    /** The alpha lift on an sRGB-encoded target (as every vector line). */
    encodedAlphaPower: p(0.7),
    /** The bob (form.ts BOB, BOB_PERIOD): unchanged. */
    bob: g(0.03),
    bobPeriod: g(3.2),
    /** The reveal (L9.3): a mark grows from this share of its size to all of it, eased (kit/reveal.ts). */
    revealFloor: g(0.3),
  },
  fixed: {
    kit: 'look.lines',
    silhouette: 'flat square tile with one folded corner',
    blending: 'normal',
    bloom: 'none',
    depthWrite: false,
  },
  notes: [
    'One line object for every note (one colour group, hud.text): two draw calls, the cores and the halo.',
    'Picking: an invisible instanced flat box per note (userData.ids by instance), which draws nothing.',
  ],
});
