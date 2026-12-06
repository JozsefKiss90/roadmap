/**
 * L3.3 centre-boundary, v3 (spec revision 3, D8 and D4; ticket 33): the centre boundary of the
 * direction frame, ported from the S0 drawings `centre` and the centre part of `pixelOutlines`.
 *
 * - A 1 px ring at the reserved radius (r 70) in structure.dim, alpha 0.55, with four ticks at
 *   45° + k·90° from r 62 to 78, alpha 0.6.
 * - A stepped pixel circle just inside it: radius 0.66 world units on a 0.06 grid, at y 0.003, in
 *   pixel.line, alpha 0.75.
 *
 * The values are the frame's [S0]; the ranges are D4's (±0.25 px, ±0.1 alpha).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-centre-boundary',
  code: 'L3.3',
  family: 'M03',
  colours: {
    /** D6 structure.dim: the ring and its ticks. */
    ring: 'structureDim',
    /** D6 pixel.line: the stepped pixel circle. */
    pixel: 'pixelLine',
  },
  params: {
    ring: {
      widthPx: p(1, 0.75, 1.25),
      alpha: p(0.55, 0.45, 0.65),
      /** Height above the plane, world units: the S0 drawing's. */
      y: g(0.002),
    },
    ticks: {
      widthPx: p(1, 0.75, 1.25),
      alpha: p(0.6, 0.5, 0.7),
      /** Layout units: from r 62 to 78, across the ring. */
      from: g(62),
      to: g(78),
      /** The first tick's angle, degrees; the others follow every 90°. */
      firstDeg: g(45),
    },
    pixel: {
      widthPx: p(1, 0.75, 1.25),
      alpha: p(0.75, 0.65, 0.85),
      /** World units: CENTRE_RADIUS (0.70) less 0.04, so the steps sit just inside the ring. */
      radius: p(0.66, 0.62, 0.69),
      cell: p(0.06, 0.05, 0.07),
      y: g(0.003),
    },
    /** The kit ink's vector-line settings (the S0 values): halo width, coverage filter, encoded alpha lift. */
    haloScale: g(3),
    filterPx: g(1),
    encodedAlphaPower: g(0.7),
  },
  fixed: {
    depthTest: true,
    depthWrite: false,
    bloom: false,
    worldUnits: false,
    antialias: 'analytic coverage',
  },
  notes: [
    'Two kit inks (look.lines), one per colour role. No halo alpha: the frame draws them flat, so their halo passes are hidden and they cost two draws.',
    '[designed: 33] No states: hover, focus and dim leave the centre boundary as it is, as in v1 (the frame shows it unchanged under a tool focus).',
    '[designed: 33] Low tier: the same lines (look.lines draws the same cores without the multisampled buffer). Light page theme: unchanged (D6 roles are the same in both themes).',
    'Never on the bloom layer (D5).',
  ],
});
