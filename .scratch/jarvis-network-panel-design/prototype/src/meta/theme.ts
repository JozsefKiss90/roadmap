/**
 * The page's CSS custom properties, generated from the shared look so that meta.css names no colour.
 * The roles are the Jarvis prototype's (template.html): light is the lavender sheet, dark the night
 * console, and `.hud` cards and the tier chips (`.g-labels`, ticket 15) always take the dark roles: they sit
 * over the scene, which is dark in both themes.
 */
import { PALETTE } from '../look/index.ts';
import type { Theme } from '../contract.ts';

const ROLES: Record<string, keyof (typeof PALETTE)['dark']> = {
  bg: 'metaBg', panel: 'metaPanel', sunk: 'metaSunk', line: 'metaLine', soft: 'metaSoft',
  ink: 'metaInk', mute: 'metaMute', faint: 'metaFaint', mark: 'metaMark', 'mark-ink': 'metaMarkInk', hi: 'metaHi', flare: 'metaFlare',
  'k-tool': 'metaKTool', 'k-need': 'metaKNeed', 'k-cluster': 'metaKCluster', 'k-tier': 'metaKTier', 'k-note': 'metaKNote',
  shadow: 'metaShadow',
  'si-tag': 'metaStandInTag', 'si-line': 'metaStandInLine',
  'hud-glass': 'hudGlass', 'hud-edge': 'hudEdge', 'hud-neon': 'hudNeon', 'hud-numeral': 'hudNumeral', 'hud-papyrus': 'hudPapyrus', 'hud-papyrus-glass': 'hudPapyrusGlass', 'hud-glow': 'hudGlow',
  'fb-plate': 'metaFallbackPlate', 'fb-plate-alt': 'metaFallbackPlateAlt', 'fb-line': 'metaFallbackLine', 'fb-tool': 'metaFallbackTool', 'fb-need': 'metaFallbackNeed',
};

const block = (theme: Theme) => Object.entries(ROLES).map(([role, key]) => `--${role}:${PALETTE[theme][key]};`).join('');

/** The style sheet text: one block per theme, and the HUD cards and chips in the dark roles. */
export function paletteCss(): string {
  return `[data-theme=light]{color-scheme:light;${block('light')}--glow-k:11%;--scan-k:3.5%}\n`
    + `[data-theme=dark],.hud,.g-labels{color-scheme:dark;${block('dark')}--glow-k:17%;--scan-k:2.5%}`;
}
