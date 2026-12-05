/**
 * L6.5 retired: the desaturated crystal whose facets split apart, struck in red (spec D12 rank 5,
 * D14 row L6.5). Its edge is statusRetired at `edge x edgeGain`: 0.35 x 1.4 = 0.49 today, which is
 * index 0.11; D12 asks 0.15 to 0.30, so the forms table's edge rises and the shader's gain stays.
 */
import { defineAssetLook } from '../materials.ts';
import { g, tuned } from '../param.ts';

export default defineAssetLook({
  id: 'l6-retired',
  code: 'L6.5',
  family: 'M05',
  colours: { crystal: 'statusRetired', strike: 'statusRetiredStrike' },
  params: {
    /** The forms table's edge strength. D12's 0.15 to 0.30 is an emission of 0.67 to 1.35, over the gain 1.4: 0.479 to 0.964. */
    edge: tuned(0.35, 0.7, 0.479, 0.964),
    /** The shader's own factor on a retired edge: kept. */
    edgeGain: g(1.4),
    /** The face: statusRetired, shaded, at this share; opaque: kept. */
    face: g(0.55),
    faceAlpha: g(1),
    /** The forms table's opacity: kept. Its size and its split facets are geometry and stay in form.ts. */
    opacity: g(1),
    /** The strike: its colour as it is (no emission), opaque. */
    strikeEmission: g(1),
    strikeAlpha: g(1),
  },
  fixed: {
    /** The strike stays off the bloom layer (D14 L6.5 [G]); the crystal blooms with the star mesh. */
    strikeBloom: 'none',
  },
});
