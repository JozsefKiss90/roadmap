import { defineEffect } from '../define.ts';

/**
 * L9.7 light-scene (the owner's request of 2026-12-07: "a version with a light mode … inverting the colour
 * of the background, backdrop grid and HUD. Regarding the galaxy, everything should remain the same, but
 * the colours should be a deeper hue with a slightly higher contrast against the light background"): in the
 * light page theme the 3D scene, its grid and the HUD follow the page and paint the light palette
 * (src/look/palette.ts) instead of keeping the dark scene theme (spec D11, O5). The void and the surfaces
 * that sat next to it are mirrored to paper; every lit colour keeps its hue, deeper. What added light on the
 * void (the additive sprites and the bloom) darkens toward its colour on paper instead (src/look/blend.ts).
 * The dark page theme is unchanged. Approved by the owner with layout v3 (2026-12-07).
 */
// v1 approved by the owner, 2026-12-07, released in layout v3
export const meta = defineEffect({ id: 'l9-light-scene', version: 'v1', status: 'approved', approvedVersion: 'v1' });
