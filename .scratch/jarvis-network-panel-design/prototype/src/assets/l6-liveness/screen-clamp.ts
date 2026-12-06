/**
 * Keeping a saturated mark's hue on screen when its emission is above 1 (spec D12's note: an
 * emission above 1 on a saturated colour clips per channel and shifts its hue). Pure three.js.
 *
 * On screen the mark's colour is scaled down until its largest channel is 1, so statusAttention
 * stays pink-red (not magenta) and kindNeedEdge stays blue (not cyan); in the bloom source, which
 * is a half-float buffer, the mark keeps its full emission, so the bloom it feeds is unchanged.
 * The mark stays a whole member of the bloom layer: the bloom source pass is told apart by its
 * camera, which sees only the bloom layer then (src/effects/l9-selective-bloom/effect.ts).
 *
 * A candidate for the look core's shared chunks (src/look/glsl.ts), which belong to the lead.
 */
import type * as THREE from 'three';

/** `vec3 screenClamp(vec3 colour, float on)`: on 1 scales the colour so its largest channel is at most 1; on 0 returns it whole. */
export const screenClampGlsl = /* glsl */ `
#ifndef SCREEN_CLAMP
#define SCREEN_CLAMP
vec3 screenClamp(vec3 colour, float on) {
  float top = max(colour.r, max(colour.g, colour.b));
  return colour / mix(1.0, max(1.0, top), on);
}
#endif
`;

/** 0 while the camera draws the bloom source (it sees the bloom layer alone), 1 otherwise. */
export function screenClampFor(camera: THREE.Camera, bloomLayer: number): number {
  return camera.layers.mask === (1 << bloomLayer) >>> 0 ? 0 : 1;
}
