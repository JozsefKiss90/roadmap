/**
 * L1.3 ambient-glow: its numbers from the redesign (spec D10, D14 row L1.3), as data. The floor ring
 * moves from a lit Lambert material to an M03 ShaderMaterial: opaque cyberSurface, with hairline
 * polar contours only at the existing guide radii and at the wedge boundary angles.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l1-ambient-glow',
  code: 'L1.3',
  family: 'M03',
  colours: {
    /** The floor: opaque, as today. */
    surface: 'cyberSurface',
    /** The hairline contours drawn into it. */
    contour: 'cyberViolet',
    // the lights, unchanged
    sky: 'lightSky',
    ground: 'lightGround',
    key: 'lightKey',
    rim: 'lightRim',
  },
  params: {
    /** D10, D14: the contours' alpha over the floor. */
    contourAlpha: p(0.06, 0.03, 0.1),
    /** The contours are hairlines: a core of one CSS pixel, feathered over half a pixel more on each side (fix round 1: one pixel read soft at DPR 2). The spec names no width. */
    contourWidthPx: p(1),
    contourFeatherPx: p(0.5),
    /** The floor's alpha: opaque today, and D10 keeps it so. */
    floorAlpha: g(1),
    /** The 12 s breath (period and depth as today). It lived in the Lambert emissive; it now scales the contours' alpha. */
    breathPeriodS: g(12),
    breathDepth: g(0.12),
    /** D14: "light levels unchanged [G]", by the theme the asset is built in. */
    lights: {
      dark: { sky: g(0.85), key: g(1.3), rim: g(1.0) },
      light: { sky: g(1.1), key: g(1.2), rim: g(0.85) },
    },
  },
  fixed: {
    /** Where the contours are: the layout's guide radii and wedge boundary angles, nowhere else. */
    contoursAt: 'RADII.guideRings (160, 280, 360) and the wedge boundary angles, between the plate radii',
    bloom: 'none',
  },
  notes: [
    'The floor lies 0.24 below the disc: at alpha 0.06 its contours read as a parallax shadow of the rings, not as a second set.',
    'The lights stay in the scene graph with today\'s levels; nothing of this asset reads them now (the floor is unlit), the preview specimen aside.',
    'v1 lit the floor with a Lambert material and an emissive of lightKey x 0.035 (0.03 in the light theme); both are gone with that material.',
  ],
});
