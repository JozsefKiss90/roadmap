import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-rez-bipyramid',
  code: 'L3.5',
  family: null,
  colours: { amber: 'rezBipyramidAmber', gold: 'rezBipyramidGold', hot: 'rezBipyramidHot' },
  params: {
    halfWidth: g(0.245), halfHeight: g(0.445), lift: g(0.20),
    points: { sizeWorld: p(0.0075), minPx: p(0.95), maxPx: p(4) },
    face: {
      alpha: p(0.10), fresnel: p(0.08), edge: p(0.10), lower: p(0.65),
      emission: p(1.1), shimmer: p(0.06), rate: p(1.2),
    },
    inner: { minAlpha: p(0.035), maxAlpha: p(0.07) },
    band: {
      minAlpha: p(0.24), maxAlpha: p(0.50), emission: p(1.35),
      // Speed in half-widths per second, period in half-widths.
      speed: p(0.65), period: p(0.55),
    },
    hotThreshold: p(0.94),
    light: { particleDensity: p(2.5) },
  },
  fixed: { seed: 'rez-bipyramid', depthWrite: false, bloom: true, pick: false },
});
