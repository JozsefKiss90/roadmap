/**
 * The shared look: the palette for both themes, the emissive levels, the bloom layer and
 * settings, the reduced-motion and effects-tier defaults, what each effects tier switches on, and
 * the generated textures (glyph atlas, meander strip, starfield sprite). Filled by the direction
 * pass (ticket 03). No React, no DOM: the textures are rasterised in plain code (textures.ts).
 */
import * as THREE from 'three';
import type { EffectsBudget, EffectsTier, SharedLook, Theme } from '../contract.ts';
import { PALETTE } from './palette.ts';
import { glyphCell, sharedTextures } from './textures.ts';

export { PALETTE, PALETTE_GROUPS } from './palette.ts';
export type { PaletteName } from './palette.ts';
export { GLYPH_NAMES, glyphCell, ATLAS, glyphAtlasRaster, madeTextures, meanderRaster, starSpriteRaster } from './textures.ts';
export type { Raster } from './raster.ts';
export { deltaE } from './lab.ts';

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
  // A material's emissive intensity (toneMapped off): faint never blooms, glow blooms softly
  // (the L1 glows, beams), neon blooms hard (the L5 and L6 icon edges and cores).
  emissive: { faint: 0.35, glow: 1.25, neon: 3.0 },
  // What blooms is on layer 11 as well as its base layer 0.
  layers: { base: 0, bloom: 11 },
  // Luminance above 0.5 blooms. Emissive scales a colour, and the threshold reads luminance, so a
  // saturated violet or blue (luminance about 0.2) blooms only at neon, a warm or pale one at glow.
  // Only objects on the bloom layer bloom at all, so text and structure stay crisp.
  bloom: { threshold: 0.5, smoothing: 0.15, intensity: 1.6 },
  defaults: { reduced: false, tier: 'high', theme: 'dark' },
  textures: sharedTextures,
  effects,
  glyph: glyphCell,
};
