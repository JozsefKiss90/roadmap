/**
 * L5.2 need-glyph: its tunable numbers (spec D12, D14 row L5.2, family M05), as data. The factory
 * (src/assets/l5-need-glyph/factory.ts) draws with these and hard-codes none of them.
 *
 * What the redesign moves: the glass body goes darker (the edge colour × 0.12 → × 0.08), the facet
 * edges become a line of a fixed width on screen (1.0 CSS px, by the look's lookFacetEdge chunk) where
 * they were a width in barycentric units, and a hollow need's edge is dimmed to its D12 index. The
 * served fill (the core, its glow, its breath and its flash) is what it was.
 */
import { defineAssetLook } from '../materials.ts';
import { emit, g, p, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l5-need-glyph',
  code: 'L5.2',
  family: 'M05',
  colours: { edge: 'kindNeedEdge', body: 'kindNeedEdge', core: 'kindNeedCore' },
  params: {
    /** The dark glass of the hollow glyph: the edge colour times this (D14: × 0.12 → × 0.08 [0.05, 0.12]). */
    body: tuned(0.12, 0.08, 0.05, 0.12),
    /** The facet edge's width on screen, in CSS px (D14: "edge 1.0 px"; it gives no range). */
    edgeWidthPx: p(1.0),
    /** The antialiasing falloff beyond each side of the edge's core, in CSS px. Not in the spec: this piece's own, kept inside D8's 1.5 px. */
    edgeFeatherPx: p(0.75, 0.5, 1.5),
    /**
     * The edge of a served need: the neon level, as today. D12 "Served need" 0.65 to 0.95: on
     * kindNeedEdge that is a scale of 0.911 to 1.33. Kept at 1: above it the blue clips toward cyan,
     * which is the active colour.
     */
    edge: emit('neon', p(1.0, 0.911, 1.33)),
    /**
     * A hollow need's edge, as a share of the served edge (0.75 today). D12 "Unserved need" 0.35 to
     * 0.6: with the served edge at neon that is a share of 0.49 to 0.84; 0.63 gives the target, 0.45.
     */
    hollowEdge: tuned(0.75, 0.63, 0.49, 0.84),
    /** The edge's lift on a hovered, focused or legend-lit need: level × (1 + this). Today's. */
    highlight: g(0.5),
    /** How far the filling core lights the glass from inside: the edge colour times this, times the fill. Today's. */
    innerLight: g(0.22),
    /** The served core: the glow level. Today's (D14: "served fill unchanged"). */
    core: emit('glow', g(1)),
    /** The core's own facet lines: their width in barycentric units and their share of the neon level. Today's. */
    coreEdgeWidth: g(0.06),
    coreEdgeMix: g(0.35),
    /** The flash as a fill completes: the core colour at the neon level times this. Today's. */
    flash: g(0.6),
  },
  fixed: {
    /** D2: the ankh with the hole in its loop; silhouette.test.ts holds it. */
    silhouette: 'ankh, one hole',
    /** M05: as today. */
    blending: 'normal',
    bloom: 'all',
  },
  notes: [
    'D12 indices at rest: served edge 0.71 (range 0.65 to 0.95), hollow edge 0.45 (range 0.35 to 0.6).',
    'A hovered or focused need lifts its edge by half, as today: served 1.07, hollow 0.67. D12 rank 1 (the focused mark, 1.1 to 1.4) is not reached; reaching it would take kindNeedEdge past neon × 1.5, where it draws as cyan.',
  ],
});
