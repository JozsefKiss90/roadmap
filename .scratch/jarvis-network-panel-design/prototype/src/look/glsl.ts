/**
 * Shared GLSL chunks of the cyberspace redesign (spec D6, D7, D8), as template strings a factory
 * drops into its shader. The existing helpers stay where they are (edgeGlsl and billboardGlsl in
 * src/assets/l5-need-glyph/facets.ts); these sit beside them and replace nothing.
 *
 * Every chunk is GLSL ES 3.00, which every three.js ShaderMaterial compiles as. Each is wrapped in
 * its own include guard and carries the chunks it needs, so any chunk works alone, and any set of
 * them in any order, with no function defined twice. No chunk loops over data or reads a texture.
 * All widths are in framebuffer pixels: multiply a CSS width by the device pixel ratio.
 *
 * scripts/check-glsl-21.mjs compiles a WebGL2 fragment shader that calls every function here, and
 * measures what they return.
 *
 * Plain strings: no three.js, no React, no DOM.
 */

const guard = (name: string, body: string): string => `
#ifndef LOOK_${name}
#define LOOK_${name}
${body.trim()}
#endif
`;

/**
 * lookPx: how far the zero of a field lies from this fragment, in framebuffer pixels. It is |f|
 * over the length of f's screen-space gradient: the exact form of `abs(f) / fwidth(f)`, whose sum
 * of absolute derivatives overstates the gradient by up to 1.41 on a diagonal and thins the line
 * there. Fragment shader only (derivatives).
 *
 *   float lookPx(float f)   vec3 lookPx(vec3 f)
 */
export const pixelGlsl = guard('PIXEL', /* glsl */ `
float lookPx(float f) {
  return abs(f) / max(length(vec2(dFdx(f), dFdy(f))), 1e-7);
}
vec3 lookPx(vec3 f) {
  vec3 dx = dFdx(f), dy = dFdy(f);
  return abs(f) / max(sqrt(dx * dx + dy * dy), vec3(1e-7));
}
`);

/**
 * The antialiased line: coverage 1 across a core `corePx` wide centred on the line, falling smoothly
 * to 0 over `featherPx` beyond each side of the core.
 *
 *   float lookLinePx(float px, float corePx, float featherPx)   from a distance already in pixels
 *   float lookLine(float f, float corePx, float featherPx)      for the zero set of a field f
 */
export const lineGlsl = pixelGlsl + guard('LINE', /* glsl */ `
float lookLinePx(float px, float corePx, float featherPx) {
  float core = 0.5 * corePx;
  return 1.0 - smoothstep(core, core + max(featherPx, 1e-4), px);
}
float lookLine(float f, float corePx, float featherPx) {
  return lookLinePx(lookPx(f), corePx, featherPx);
}
`);

/**
 * The Fresnel term: 0 where the surface faces the viewer, 1 where it is seen edge-on, shaped by
 * `power` (higher keeps it nearer the rim). `n` and `v` (the direction to the eye) are in the same
 * space and need not be unit vectors. A back face counts as a front one, so the gem's back-face
 * pass (M04) uses it unchanged.
 *
 *   float lookFresnel(vec3 n, vec3 v, float power)
 */
export const fresnelGlsl = guard('FRESNEL', /* glsl */ `
float lookFresnel(vec3 n, vec3 v, float power) {
  return pow(1.0 - min(abs(dot(normalize(n), normalize(v))), 1.0), power);
}
`);

/**
 * The facet edge, from the facet's barycentric attribute as the fragment shader receives it: an
 * edge is where one component reaches 0. Each edge's distance is taken in pixels, so the line keeps
 * `widthPx` on screen at every zoom and on every facet size (spec D7), unlike edgeGlsl's width in
 * barycentric units. An edge shared by two facets is drawn half by each. A component raised by 1 on
 * all three corners marks an edge to hide (facets.ts facetedGeometry): it stays at 1 or above
 * across the facet, and is never drawn.
 *
 *   float lookFacetEdge(vec3 bary, float widthPx, float featherPx)
 */
export const facetEdgeGlsl = lineGlsl + guard('FACET_EDGE', /* glsl */ `
float lookFacetEdge(vec3 bary, float widthPx, float featherPx) {
  vec3 px = mix(lookPx(bary), vec3(1e6), step(vec3(0.999), bary));
  return lookLinePx(min(px.x, min(px.y, px.z)), widthPx, featherPx);
}
`);

/**
 * The background wireframe's curves (spec D8), each as a distance in pixels from the view
 * direction `d` (a unit vector) to the curve. Feed the distance to lookLinePx.
 *
 *   vec3 lookDirection(float azimuth, float elevation)
 *     A unit direction from angles in radians, in the layout's convention: azimuth 0 looks down -z
 *     and turns toward +x, elevation rises toward +y.
 *   vec3 lookTiltedPole(float tilt, float azimuth)
 *     The world up axis leaned by `tilt` radians toward `azimuth`: the pole of a tilted arc family.
 *   float lookArcPx(vec3 d, vec3 pole, float offset)
 *     The circle of directions at sine-latitude `offset` about `pole` (a unit vector): 0 is the
 *     great circle, any other value in -1 to 1 a latitude-like arc.
 *   float lookMeridianPx(vec3 d, vec3 point, float angle, float bend)
 *     A meridian-like curve through the convergence point `point` (a unit vector): the great circle
 *     whose plane is turned by `angle` about the point (0 is the upright meridian, a quarter turn
 *     lays it level), bowed sideways by `bend` (0 keeps the exact great circle; the bow is widest a
 *     quarter turn from the point). It passes through the point's antipode as well: fade that half
 *     with dot(d, point) where it should not show.
 */
export const curveGlsl = pixelGlsl + guard('CURVE', /* glsl */ `
vec3 lookDirection(float azimuth, float elevation) {
  float c = cos(elevation);
  return vec3(c * sin(azimuth), sin(elevation), -c * cos(azimuth));
}
vec3 lookTiltedPole(float tilt, float azimuth) {
  return lookDirection(azimuth, 1.5707963267948966 - tilt);
}
float lookArcPx(vec3 d, vec3 pole, float offset) {
  return lookPx(dot(d, pole) - offset);
}
float lookMeridianPx(vec3 d, vec3 point, float angle, float bend) {
  vec3 across = abs(point.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 u = normalize(cross(across, point));
  vec3 v = cross(point, u);
  float along = dot(d, point);
  return lookPx(dot(d, cos(angle) * u + sin(angle) * v) - bend * (1.0 - along * along));
}
`);

/**
 * A seeded hash with no texture and no loop: integer mixing (the lowbias32 finaliser), so it is
 * exact, and the same on every GPU. `lookHash` gives item `n` of the family seeded `seed` a value
 * in 0 to 1 (1 excluded), from the top 24 bits. hashOf below is the same function in TypeScript.
 *
 *   highp uint lookHashU(highp uint x)   highp float lookHash(highp uint n, highp uint seed)
 */
export const hashGlsl = guard('HASH', /* glsl */ `
highp uint lookHashU(highp uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}
highp float lookHash(highp uint n, highp uint seed) {
  return float(lookHashU(n ^ lookHashU(seed)) >> 8u) / 16777216.0;
}
`);

/** Every chunk, once: for a shader that uses several. */
export const lookGlsl = lineGlsl + fresnelGlsl + facetEdgeGlsl + curveGlsl + hashGlsl;

/** The chunks by name: `look.glsl`. */
export const GLSL = Object.freeze({ pixel: pixelGlsl, line: lineGlsl, fresnel: fresnelGlsl, facetEdge: facetEdgeGlsl, curve: curveGlsl, hash: hashGlsl, all: lookGlsl });

/** lookHashU in TypeScript: the same 32 bits the shader computes. */
export function hashU(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** lookHash in TypeScript: item `n` of the family seeded `seed`, in 0 to 1 (1 excluded). */
export function hashOf(n: number, seed: number): number {
  return (hashU(((n >>> 0) ^ hashU(seed)) >>> 0) >>> 8) / 16777216;
}

// ── Spec revision 3 (ticket 32): the crystal of the kit (src/assets/kit/crystal.ts), from the S0 drawings ──

/**
 * lookCrystal: one fragment of the holographic obsidian crystal (D7). Flat facets from the screen
 * derivatives of the view-space position, a Fresnel term, and each facet its own value as cut stone;
 * `back` 1 for the back pass (darker, flatter), 0 for the front. Returns the colour and its alpha:
 * `alpha` plus `fresnelAlpha` times the Fresnel term. Fragment shader only (derivatives).
 *
 *   vec4 lookCrystal(vec3 viewPos, vec3 interior, vec3 tint, float alpha, float fresnelAlpha, float back)
 *
 * lookCrystalShine (L4.1 v6, the owner's request, 2026-12-07: "sharp edges, shiny surfaces and a
 * slight glow"): the same crystal as polished obsidian. A fixed key light (view space, a little above
 * and left of the viewer) gives every flat facet its own clean value, so neighbouring facets meet at a
 * hard step; a Blinn-Phong highlight on the flat facet normal makes a facet facing the light flash
 * whole, in `spec`; and a sky reflection (the facet's mirror direction pointing up) adds a soft sheen.
 * shine = (highlight strength, highlight power, facet contrast 0..1, sky sheen). The highlight and the
 * sheen add to the alpha too, so they read on the dark glass. The back pass takes no highlight.
 *
 *   vec4 lookCrystalShine(vec3 viewPos, vec3 interior, vec3 tint, float alpha, float fresnelAlpha, float back, vec4 shine, vec3 spec)
 */
export const crystalGlsl = guard('CRYSTAL', /* glsl */ `
vec4 lookCrystal(vec3 viewPos, vec3 interior, vec3 tint, float alpha, float fresnelAlpha, float back) {
  vec3 n = normalize(cross(dFdx(viewPos), dFdy(viewPos)));
  vec3 v = normalize(-viewPos);
  float fres = pow(1.0 - abs(dot(n, v)), 2.0);
  float facet = 0.75 + 0.5 * abs(n.y) + 0.25 * n.x;
  vec3 c = mix(interior, tint, mix(0.18, 0.9, fres)) * mix(facet, 0.7, back);
  return vec4(c, alpha + fresnelAlpha * fres);
}
vec4 lookCrystalShine(vec3 viewPos, vec3 interior, vec3 tint, float alpha, float fresnelAlpha, float back, vec4 shine, vec3 spec) {
  vec3 n = normalize(cross(dFdx(viewPos), dFdy(viewPos)));
  vec3 v = normalize(-viewPos);
  if (dot(n, v) < 0.0) n = -n;
  float fres = pow(1.0 - abs(dot(n, v)), 2.0);
  vec3 l = normalize(vec3(-0.4, 0.35, 0.85));
  float cut = 0.75 + 0.5 * abs(n.y) + 0.25 * n.x;
  float lam = max(dot(n, l), 0.0);
  float facet = mix(cut, 0.25 + 1.4 * lam, shine.z);
  float front = 1.0 - back;
  vec3 c = mix(interior, tint, mix(0.18, 0.9, fres)) * mix(facet, 0.7, back);
  // a facet turned to the light takes the glass's tint: the stone's lighter planes against its dark ones
  c += tint * lam * lam * shine.z * 1.6 * front;
  float hi = pow(max(dot(n, normalize(l + v)), 0.0), shine.y) * shine.x * front;
  float sky = smoothstep(0.15, 0.85, reflect(-v, n).y) * shine.w * front;
  c += spec * (hi + sky * 0.5);
  return vec4(c, min(0.95, alpha + fresnelAlpha * fres + hi + sky * 0.25));
}
`);

/** The crystal's two shaders, whole: the vertex shader hands the fragment its view-space position. */
export const CRYSTAL_GLSL = Object.freeze({
  vertex: /* glsl */ `
  varying vec3 vView;
  void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vView = p.xyz; gl_Position = projectionMatrix * p; }`,
  fragment: /* glsl */ `
  uniform vec3 uInterior, uTint;
  uniform float uAlpha, uFresnelAlpha, uBack;
  varying vec3 vView;
  ${crystalGlsl}
  void main() {
    gl_FragColor = lookCrystal(vView, uInterior, uTint, uAlpha, uFresnelAlpha, uBack);
    #include <colorspace_fragment>
  }`,
});
