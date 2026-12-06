/**
 * Keeping a saturated mark's hue when its emission is above 1 (spec D12's note: an emission above 1
 * on a saturated colour clips per channel and shifts its hue). Pure shader text, no three.js.
 *
 * Below 1 in every channel the colour is returned whole. Above, it is scaled so its largest channel
 * is 1 (statusAttention stays pink-red, not magenta; kindNeedEdge stays blue, not cyan), and the
 * excess emission lifts it toward white of the same top channel: a lighter tint of the same hue. The
 * lift grows with the excess, `lift × (1 − exp(−(top − 1) / reach))`, so what is drawn keeps rising
 * with emission: a pulse, a served or hollow level and a focus lift that differ only in emission
 * still differ on screen. The lift stays under `lift` (below 1): the mark never reaches white.
 *
 * The brackets apply it in every pass alike, the bloom source included: the bloom takes what the
 * screen shows, so its halo never outweighs the stroke (fix round 2). The need glyph applies it on
 * screen only and lets the bloom source take its whole emission, so its glow stays as today's ("blue
 * ankh → same", D14); `keepHueFor` tells that pass apart by its camera, which sees only the bloom
 * layer then (src/effects/l9-selective-bloom/effect.ts). That is an internal detail of the lead's
 * effect: an explicit signal from it would be sturdier (asked for in the report).
 *
 * A candidate for the look core's shared chunks (src/look/glsl.ts), which belong to the lead.
 */

/** `vec3 keepHue(vec3 colour, float lift, float reach)`: the colour, kept to its hue above 1 as described above. */
export const keepHueGlsl = /* glsl */ `
#ifndef KEEP_HUE
#define KEEP_HUE
vec3 keepHue(vec3 colour, float lift, float reach) {
  float top = max(colour.r, max(colour.g, colour.b));
  vec3 hue = colour / max(top, 1.0);
  float over = max(top - 1.0, 0.0);
  return mix(hue, vec3(1.0), lift * (1.0 - exp(-over / max(reach, 1e-3))));
}
#endif
`;

/** 0 while the camera draws the bloom source (it sees the bloom layer alone), 1 otherwise. */
export function keepHueFor(camera: { layers: { mask: number } }, bloomLayer: number): number {
  return camera.layers.mask === (1 << bloomLayer) >>> 0 ? 0 : 1;
}

/** The TypeScript twin of keepHue, for the tests and the reports. Linear light in and out. */
export function keepHue(colour: readonly [number, number, number], lift: number, reach: number): [number, number, number] {
  const top = Math.max(...colour);
  const k = lift * (1 - Math.exp(-Math.max(top - 1, 0) / Math.max(reach, 1e-3)));
  return colour.map((c) => (c / Math.max(top, 1)) * (1 - k) + k) as [number, number, number];
}
