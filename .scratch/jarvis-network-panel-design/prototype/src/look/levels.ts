/**
 * The look's shared levels: the emissive strengths, the render layers, the bloom settings and the
 * scene theme. They live here, apart from index.ts, so the look's own modules (report.ts,
 * materials.ts) read the very numbers the look hands to factories, with no import cycle.
 * index.ts puts them on the look unchanged.
 */
import type { Theme } from '../contract.ts';

/**
 * A material's emissive intensity (toneMapped off): faint never blooms, glow blooms softly
 * (the L1 glows, beams), neon blooms hard (the L5 and L6 icon edges and cores).
 */
export const EMISSIVE = { faint: 0.35, glow: 1.25, neon: 3.0 } as const;
export type EmissiveLevel = keyof typeof EMISSIVE;

/** What blooms is on layer 11 as well as its base layer 0. */
export const LAYERS = { base: 0, bloom: 11 } as const;

/**
 * Luminance above 0.5 blooms. Emissive scales a colour, and the threshold reads luminance, so a
 * saturated violet or blue (luminance about 0.2) blooms only at neon, a warm or pale one at glow.
 * Only objects on the bloom layer bloom at all, so text and structure stay crisp.
 */
export const BLOOM = { threshold: 0.5, smoothing: 0.15, intensity: 1.6 } as const;

/**
 * The scene-theme rule (spec D11; owner decision O5, taken provisionally as the spec recommends):
 * the 3D scene is built and painted in this theme whatever theme the page is in. The page chrome
 * around the scene still follows the page theme. Applied in exactly three places: where the meta
 * prototype composes its parts (src/meta/compose.ts), where it passes a theme change on to them
 * (src/meta/panel.ts), and the asset page's stage (src/asset-pages/AssetPage.tsx).
 * L9.7 light-scene (in review) lets the meta panel's scene follow a light page theme instead
 * (panel.ts hands its parts a look whose sceneTheme follows the page); the asset pages keep this.
 */
export const SCENE_THEME: Theme = 'dark';
