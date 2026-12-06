/**
 * L1.3 ambient-glow, v3 (spec revision 3, D8 and D4; ticket 33): the platform of the direction
 * frame, ported from the S0 drawing `platform`. A dark translucent ring from 0.70 to 5.1 world units
 * at y −0.24, platform.face at α 0.74, carrying the three guide rings (160, 280, 360) at y −0.235 in
 * structure.dim, 1 px at α 0.1. No radial lines: the spokes replace them. No lights: the language
 * is unlit (the coherence check's Absent list).
 *
 * The values are the frame's [S0]; the line ranges are D4's (±0.25 px, ±0.1 alpha).
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l1-ambient-glow',
  code: 'L1.3',
  family: 'M03',
  colours: {
    /** D6 platform.face. */
    face: 'platformFace',
    /** D6 structure.dim: the guide rings. */
    guide: 'structureDim',
  },
  params: {
    face: {
      /** World units: from the reserved centre out past the rim (S0). */
      inner: g(0.7),
      outer: g(5.1),
      y: g(-0.24),
      /** D6: platform.face is drawn at α 0.74. */
      alpha: p(0.74, 0.64, 0.84),
      /** The face's segments round the ring. */
      segments: g(256),
      /** Drawn before the structure on it (S0). */
      renderOrder: g(-10),
    },
    guide: {
      /** World units: a hair above the face. */
      y: g(-0.235),
      widthPx: p(1, 0.75, 1.25),
      alpha: p(0.1, 0.05, 0.2),
    },
  },
  fixed: {
    depthTest: true,
    depthWrite: false,
    bloom: false,
    radialLines: false,
    lights: false,
  },
  notes: [
    'The platform is the only full-view transparent layer (D16). It writes no depth, so what lies under it (the ground grid) shows through at 0.26.',
    '[designed: 33] No states and no motion: v1\'s 12 s breath and its three lights are gone (the frame has neither). Hover, focus and dim leave it as it is.',
    '[designed: 33] Low tier: the same face and guide rings. Light page theme: unchanged (D6 roles are the same in both themes).',
    'The face is one draw; the guide rings one kit ink, whose halo pass (alpha 0) is hidden: two draws.',
  ],
});
