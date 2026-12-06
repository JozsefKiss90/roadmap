/**
 * The shared look: the palette for both themes, the emissive levels, the bloom layer and
 * settings, the reduced-motion and effects-tier defaults, what each effects tier switches on, and
 * the generated textures (glyph atlas, meander strip, starfield sprite). Filled by the direction
 * pass (ticket 03). No React, no DOM: the textures are rasterised in plain code (textures.ts).
 *
 * The cyberspace redesign (spec D6, D11, D12) adds: the scene theme, the material families M01 to
 * M08 and their common rules, the luminance index with its reference and table, the look report's
 * helpers, and the shared GLSL chunks.
 */
import * as THREE from 'three';
import type { EffectsBudget, EffectsTier, SharedLook, Theme } from '../contract.ts';
import { GLSL } from './glsl.ts';
import { BLOOM, EMISSIVE, LAYERS, SCENE_THEME } from './levels.ts';
import { MATERIAL_RULES, MATERIALS } from './materials.ts';
import { LINES } from './lines.ts';
import { PALETTE } from './palette.ts';
import { attachLook, lookPeak, lookReport, LUMINANCE_REF, LUMINANCE_TABLE, luminanceIndex, luminanceLimits, luminanceRow, measurePasses, withinLuminance } from './report.ts';
import { glyphCell, sharedTextures } from './textures.ts';

export { CYBER_NAMES, D6_ROLES, DIRECTION_NAMES, PALETTE, PALETTE_GROUPS, RETIRED_STRUCTURE_KEYS } from './palette.ts';
export type { PaletteName } from './palette.ts';
export { GLYPH_NAMES, glyphCell, ATLAS, glyphAtlasRaster, madeTextures, meanderRaster, starSpriteRaster } from './textures.ts';
export type { Raster } from './raster.ts';
export { deltaE, lab } from './lab.ts';
// the cyberspace redesign
export { BLOOM, EMISSIVE, LAYERS, SCENE_THEME } from './levels.ts';
export type { EmissiveLevel } from './levels.ts';
export { cieLightness, cssRgb, hexToLinear, hexToSrgb, hueDistance, inGamut, lighterAtHue, luminance, oklab, oklabLightness, oklch, oklchToHex } from './oklab.ts';
export type { Lighter, Oklch } from './oklab.ts';
export { clampTo, emissionOf, emit, frozen, g, inRange, isParam, isTuned, p, paramProblems, paramsOf, paramTreeProblems, todayOf, tuned, valueOf } from './param.ts';
export type { Emission, Param, Tuned } from './param.ts';
export { ASSET_FAMILIES, defineAssetLook, familyOf, MATERIAL_RULES, MATERIALS } from './materials.ts';
export type { AssetFamily, AssetLook, BlendRule, DepthRule, MaterialFamily } from './materials.ts';
export {
  attachLook, FAMILY_IDS, linePathOf, lookPeak, lookReport, LUMINANCE_REF, LUMINANCE_TABLE, luminanceIndex, luminanceLimits, luminanceRow, luminanceRowsFor,
  measurePasses, withinLuminance,
} from './report.ts';
export type { FamilyId, LookAuthor, LookPass, LookPeak, LookReport, LuminanceMark, LuminanceRow, PassOverride, PeakSpec } from './report.ts';
export { createVectorLine, LINE_FLOOR_PX, LINES } from './lines.ts';
export type { SegmentStyle, VectorLine, VectorLineOptions } from './lines.ts';
export { rng } from './rng.ts';
export { CRYSTAL_GLSL, crystalGlsl, curveGlsl, facetEdgeGlsl, fresnelGlsl, GLSL, hashGlsl, hashOf, hashU, lineGlsl, lookGlsl, pixelGlsl } from './glsl.ts';

function colour(theme: Theme, name: string): THREE.Color {
  const hex = (PALETTE[theme] as Record<string, string | undefined>)[name];
  if (hex === undefined) throw new Error(`The shared look names no colour "${name}" for the ${theme} theme.`);
  return new THREE.Color(hex);
}

/**
 * What each tier switches on. The low tier: no bloom, one star shell, no nebula, one fog card.
 * frameMs (ticket 17): the frame-time budget at the Jarvis region size, the same on both tiers: the
 * panel keeps 60 frames a second whichever tier the machine needs. fallbackMs:
 * on the auto tier, frames slower than this (most of 180 in a row) drop the page to the low tier.
 */
const effects: Readonly<Record<EffectsTier, EffectsBudget>> = {
  high: { bloom: true, starShells: 3, nebula: true, fogCards: 2, dustSprites: 4000, grade: true, frameMs: 16.7, fallbackMs: 50 },
  low: { bloom: false, starShells: 1, nebula: false, fogCards: 1, dustSprites: 1500, grade: false, frameMs: 16.7, fallbackMs: 50 },
};

export const look: SharedLook = {
  palette: PALETTE,
  colour,
  // The emissive levels, the layers and the bloom settings live in levels.ts, with their reasons:
  // faint 0.35, glow 1.25, neon 3.0; base 0, bloom 11; threshold 0.5, smoothing 0.15, intensity 1.6.
  emissive: EMISSIVE,
  layers: LAYERS,
  bloom: BLOOM,
  defaults: { reduced: false, tier: 'high', theme: 'dark' },
  textures: sharedTextures,
  effects,
  glyph: glyphCell,
  // the cyberspace redesign: nothing draws with these until an asset adopts them, except the scene theme
  sceneTheme: SCENE_THEME,
  materials: MATERIALS,
  materialRules: MATERIAL_RULES,
  index: luminanceIndex,
  luminance: { ref: LUMINANCE_REF, table: LUMINANCE_TABLE, row: luminanceRow, limits: luminanceLimits, within: withinLuminance },
  report: { attach: attachLook, build: lookReport, passes: measurePasses, peak: lookPeak },
  glsl: GLSL,
  // spec revision 3 (ticket 32): the fat-line renderer, promoted from the L3.1 folder
  lines: LINES,
};
