/**
 * The shared look, a STUB: the palette for both themes, and placeholders for the emissive levels,
 * the bloom layer and settings, the reduced-motion and effects-tier defaults, and the generated
 * textures. Ticket 03 (direction pass) fills the real values. No React, no DOM.
 */
import * as THREE from 'three';
import type { SharedLook, Theme } from '../contract.ts';
import { PALETTE } from './palette.ts';

export { PALETTE } from './palette.ts';
export type { PaletteName } from './palette.ts';

function colour(theme: Theme, name: string): THREE.Color {
  const hex = (PALETTE[theme] as Record<string, string | undefined>)[name];
  if (hex === undefined) throw new Error(`The shared look names no colour "${name}" for the ${theme} theme.`);
  return new THREE.Color(hex);
}

export const look: SharedLook = {
  palette: PALETTE,
  colour,
  emissive: { faint: 0.2, glow: 0.8, neon: 2.4 },
  layers: { base: 0, bloom: 11 },
  bloom: { threshold: 0.9, smoothing: 0.025, intensity: 0.9 },
  defaults: { reduced: false, tier: 'high', theme: 'dark' },
  textures: {},
};
