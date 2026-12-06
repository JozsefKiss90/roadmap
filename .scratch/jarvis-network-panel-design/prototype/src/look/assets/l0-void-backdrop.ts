/**
 * L0.1 void-backdrop, v3 (spec revision 3, D8; ticket 33): the black void over the far ground grid of
 * the direction frame, ported from the S0 drawing `voidGround`. One background sphere (radius 90,
 * BackSide, no depth test or write, render order −1000), one draw call. Per fragment the view ray
 * meets the plane y = −9; there a lattice of cell 1.6 is drawn with `fwidth` antialiasing, faded by
 * distance (12 → 46), faded out where cells grow denser than 0.22 to 0.45 of a pixel (no moiré), and
 * only below the horizon. Colours: the D6 space roles.
 *
 * The values are the frame's [S0]; the ranges are what an agent may tune without changing the form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l0-void-backdrop',
  code: 'L0.1',
  family: 'M01',
  alsoFamily: 'M02',
  colours: {
    /** D6 space.void: the black of the sky and of the ground between lines. */
    void: 'spaceVoid',
    /** D6 space.gridFar / space.gridNear: a line's colour, far to near. */
    far: 'spaceGridFar',
    near: 'spaceGridNear',
  },
  params: {
    sphere: {
      /** World units; it sits inside the camera's far plane. */
      radius: g(90),
      widthSegments: g(64),
      heightSegments: g(32),
      renderOrder: g(-1000),
    },
    grid: {
      /** The ground plane's depth below the disc, world units (the plane y = −depth). */
      depth: p(9, 8, 10),
      /** The lattice cell, world units. */
      cell: p(1.6, 1.4, 1.8),
      /** The distance fade along the ray, world units: whole at `nearT`, gone at `farT`. */
      nearT: p(12, 10, 14),
      farT: p(46, 40, 52),
      /** The moiré floor: the lattice fades out as a pixel spans from this share of a cell to the next. */
      denseFrom: p(0.22, 0.18, 0.26),
      denseTo: p(0.45, 0.4, 0.5),
      /** The horizon: the lattice fades in as the ray dips from this far below level to the next (its y component). */
      horizonFrom: g(-0.02),
      horizonTo: g(-0.12),
      /** The lattice's strength over the void. */
      alpha: p(1, 0.6, 1),
    },
  },
  fixed: {
    depthTest: false,
    depthWrite: false,
    bloom: false,
    side: 'BackSide',
  },
  notes: [
    'Never on the bloom layer (D5). It adds no draw call beyond its own (D16): one ray–plane intersection and two fwidth lattice lines per fragment.',
    '[designed: 33] Motion: the grid is fixed in the world; only the reveal (L9.3) fades it in, as v1\'s void. v1\'s hue drift and its wireframe curves are gone (the frame has neither). Under reduced motion nothing moves.',
    '[designed: 33] Low tier: the same void and grid (the moiré floor holds at DPR 1 and 2, and at 1024 × 768 and 720 × 720). Light page theme: unchanged (D6 roles are the same in both themes).',
    'The grid\'s nearest colour, space.gridNear, is a quarter of voxel.catalogued in luminance (AC-8: at most a half).',
  ],
});
