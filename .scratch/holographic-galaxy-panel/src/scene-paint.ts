/**
 * The scene theme for the materials the mock-up adds outside a factory's setTheme: the tile and outline
 * grains (grain-mirror.ts) and the additive material moves (patch.ts). Each is registered with its paper
 * density and blended by today's scene blend (look/blend.ts sceneBlend, L9.7 light-scene): additive on
 * the void, multiply on paper, so what added light in the dark scene stains the light one in its own hue.
 * The effects override (overrides/meta/effects.ts) sets the theme as the panel does its effects'.
 */
import type * as THREE from 'three';
import { sceneBlend } from '@proto/look/blend.ts';
import type { Theme } from '@proto/contract.ts';

const painted = new Map<THREE.Material, number>();
let current: Theme = 'dark';

/** The scene theme the registered materials are painted in. */
export const sceneTheme = (): Theme => current;

/** Paints every registered material in this scene theme. */
export function setSceneTheme(theme: Theme): void {
  current = theme;
  for (const [material, density] of painted) sceneBlend(material, theme, density);
}

/** Registers a once-additive material, paints it in the current theme; the returned function lets it go. */
export function paintInScene(material: THREE.Material, density = 1): () => void {
  painted.set(material, density);
  sceneBlend(material, current, density);
  return () => { painted.delete(material); };
}
