/**
 * L7.2 focus-beams, v2 (spec revision 3, D11; ticket 38): its tunable numbers, as data. The factory
 * (src/assets/l7-focus-beams/factory.ts) draws with these and hard-codes none of them.
 *
 * Today's neighbourhood rules [G] (app.js sceneState `one` and `near`): with a focus on a tool, need
 * or cluster, one-hop beams run from the focus to each neighbour and two-hop beams from each
 * neighbour to its own; a tier focus and no focus draw nothing. Redrawn as vector lines (look.lines)
 * in `tile.hot` (one hop, W 1.25) and `crystal.edge` (two hops, W 1), with no purple (D11).
 *
 * `[designed: 38]`: one hop and two hops differ without colour: the one-hop beam is wider, brighter,
 * solid and haloed; the two-hop beam is narrower, dimmer, DASHED (every other segment) and has no
 * halo. Today's timing [G]: a beam draws out from the focus in about 0.45 s on a new focus, and light
 * pulses travel along it away from the focus; under reduced motion it is drawn at once, without pulses.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l7-focus-beams',
  code: 'L7.2',
  family: 'M06',
  colours: {
    /** D6 tile.hot: the one-hop beams. */
    one: 'tileHot',
    /** D6 crystal.edge: the two-hop beams. */
    near: 'crystalEdge',
  },
  params: {
    one: {
      /** D11: W 1.25 (D4 range ±0.25). */
      widthPx: p(1.25, 1, 1.5),
      alpha: p(0.9, 0.8, 1),
      /** D4: halo alphas 0 to 0.18. */
      haloAlpha: p(0.14, 0.06, 0.18),
    },
    near: {
      /** D11: W 1 (D4 range ±0.25; the floor is 1 device px). */
      widthPx: p(1, 0.75, 1.25),
      alpha: p(0.5, 0.4, 0.6),
      /** [designed: 38] no halo: the two-hop beam is drawn flat, so its halo pass is hidden. */
      haloAlpha: p(0, 0, 0.06),
    },
    /** v1's rise [G]: base + gain × chord length, world units (galaxy.js arc()). */
    rise: { base: g(0.12), gain: g(0.22) },
    segments: g(14),
    /** Per second: a beam draws out in about 0.45 s (v1 GROW_RATE) [G]. */
    growRate: g(2.2),
    /** A pulse's peak, as a share of the beam's alpha (alphas are capped at 1). */
    pulseGain: p(1, 0.5, 1.5),
    /**
     * The pulse's shape [G: the v1 ribbon shader's, kept for today's timing]: cycles along a beam, cycles
     * a second, and where in its cycle a pulse starts to brighten and where it peaks (it falls back to
     * nothing by the cycle's end). Each beam's phase is offset by a golden-ratio step (kit/arc-line.ts).
     */
    pulse: { span: g(1.5), speed: g(0.6), riseFrom: g(0.82), peak: g(0.97) },
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
    /** Draw order: the two-hop beams over the serve arcs (L7.1, 2), the one-hop beams over both. */
    renderOrder: { near: g(3), one: g(4) },
  },
  fixed: {
    kit: 'look.lines',
    atRest: 'nothing drawn',
    twoHop: 'dashed, every other segment',
    depthWrite: false,
    bloom: false,
  },
  notes: [
    'Two colour groups: two line objects. The one-hop line draws cores and halo (two calls), the two-hop line its cores only (its halo pass, at alpha 0, is hidden): three calls under a focus, none at rest.',
    '[designed: 38] No purple or magenta: the v1 beamOne and beamNear keys are no longer read.',
    '[designed: 38] Light theme, low tier, both viewports: the same lines (the scene is identical in both themes; D6).',
  ],
});
