/**
 * L5.5 free-note: its tunable numbers (spec D12, D14 row L5.5, family M05), as data. The factory
 * (src/assets/l5-free-note/factory.ts) draws with these and hard-codes none of them.
 *
 * What the redesign moves: the facet edges become a line of a fixed width on screen (1.0 CSS px),
 * their emission comes down from the neon level to the note's D12 index (at neon the pale rose
 * clipped to white), and the sheen's amplitude is × 0.6. The papyrus scroll, its rollers and its bob
 * (0.03 over 3.2 s, form.ts) are what they were.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l5-free-note',
  code: 'L5.5',
  family: 'M05',
  colours: { edge: 'kindNoteEdge', sheet: 'kindNoteCore', roller: 'kindNoteEdge' },
  params: {
    /** The facet edge's width on screen, in CSS px ("edge crisper"; as the need glyph's). */
    edgeWidthPx: p(1.0),
    /** The antialiasing falloff beyond each side of the edge's core, in CSS px. Not in the spec: this piece's own. */
    edgeFeatherPx: p(0.75, 0.5, 1.5),
    /**
     * The edge. Today the neon level × 1, which on kindNoteEdge is an index of 0.91. D12 "Note" 0.35
     * to 0.6: a scale of 0.385 to 0.658; 0.5 gives 0.46.
     */
    edge: emit('neon', p(0.5, 0.385, 0.658)),
    /** What the edge is drawn at today: the neon level whole. */
    edgeToday: g(1),
    /** The edge's lift on a hovered, focused or legend-lit note: level × (1 + this). Today's. */
    highlight: g(0.5),
    /** The sheen along the edges: today's amplitude, and the redesign's share of it (D14: "sheen × 0.6"). */
    sheen: g(0.12),
    sheenScale: p(0.6),
    /** The papyrus sheet: its base and shaded share, and its lift when highlighted. Today's. */
    sheetBase: g(0.3),
    sheetShade: g(0.4),
    sheetHighlight: g(0.3),
    /** The rollers: the edge colour times this. Today's. */
    roller: g(0.3),
    /** D6 M05's Fresnel: an edge-on boost of 0.3 [0, 0.5]. 0: the scroll is lit as today; a boost would lift its rim above the note's D12 range. */
    edgeOnBoost: p(0, 0, 0.5),
    /** The bob (form.ts BOB, BOB_PERIOD): unchanged, D14. */
    bob: g(0.03),
    bobPeriod: g(3.2),
  },
  fixed: {
    silhouette: 'scroll with hex rollers',
    blending: 'normal',
    bloom: 'all',
  },
  notes: [
    'D12 index at rest: edge 0.46 (range 0.35 to 0.6). Hovered or focused: 0.68.',
  ],
});
