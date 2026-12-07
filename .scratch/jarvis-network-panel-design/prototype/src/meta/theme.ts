/**
 * The page's CSS custom properties, generated from the shared look so that meta.css names no colour
 * and no HUD number.
 *
 * ONE RULE (redesign spec D11): the page follows its theme, and everything drawn over the scene is
 * dark. The page roles are the Jarvis prototype's (template.html): light is the lavender sheet, dark
 * the night console. The in-panel overlays (L2.4, L2.5, L8.3 to L8.7) sit over the scene, which is
 * dark in both themes, so they take the dark block whatever the page's theme: each is, or sits in, a
 * `.hud` element or the chip layer `.g-labels`. Only the panel header (L8.8) follows the page
 * (HEADER_ROLES: since ticket 39 its dark theme is the HUD's ice glass).
 *
 * The HUD's colour roles come from the D6 hud.* roles (ticket 39) and the overlays' own look files
 * (src/look/assets/<overlay id>.ts), and so do its numbers: `--<overlay>-<name>`, in the same dark
 * block, so they resolve wherever the HUD is drawn.
 */
import { PALETTE, p, valueOf } from '../look/index.ts';
import type { AssetLook, PaletteName, Param, Tuned } from '../look/index.ts';
import type { Theme } from '../contract.ts';
import chip from '../look/assets/l2-tier-label.ts';
import notes from '../look/assets/l2-notes-wedge-label.ts';
import card from '../look/assets/l8-hover-card.ts';
import legend from '../look/assets/l8-legend.ts';
import controls from '../look/assets/l8-controls.ts';
import word from '../look/assets/l8-galaxy-word.ts';
import hint from '../look/assets/l8-hint.ts';

/** The legend and hover-card swatches (D11): the scene's own colours, as the legend's look file names them. */
export const SWATCH_ROLES = {
  'k-tool': legend.colours.tool, 'k-need': legend.colours.need, 'k-cluster': legend.colours.cluster, 'k-tier': legend.colours.tier, 'k-note': legend.colours.note,
  'k-attention': legend.colours.attention, 'k-active': legend.colours.active, 'k-idle': legend.colours.idle, 'k-retired': legend.colours.retired,
} as const satisfies Record<string, PaletteName>;

/**
 * The HUD's colour roles: what every in-panel overlay draws with. Since ticket 39 (spec revision 3,
 * D6 and D12) they are the direction frame's hud.* roles, as the tier chip's look file names them.
 */
export const HUD_ROLES = {
  'hud-glass': chip.colours.glass, 'hud-edge': chip.colours.rim, 'hud-neon': chip.colours.hot, 'hud-text': chip.colours.text, 'hud-mute': chip.colours.textMute,
  'hud-code': chip.colours.code, 'hud-numeral': chip.colours.numeral,
  'hud-papyrus': notes.colours.text, 'hud-papyrus-glass': notes.colours.glass,
  'hud-word': word.colours.word, 'hud-glow': word.colours.glow, 'hud-value': word.colours.value,
  ...SWATCH_ROLES,
} as const satisfies Record<string, PaletteName>;

/** The page's own roles: the region, the header (L8.8), the prototype bar, the stand-in tags and the no-WebGL fallback. */
const PAGE_ROLES: Record<string, PaletteName> = {
  bg: 'metaBg', panel: 'metaPanel', sunk: 'metaSunk', line: 'metaLine', soft: 'metaSoft',
  ink: 'metaInk', mute: 'metaMute', faint: 'metaFaint', mark: 'metaMark', 'mark-ink': 'metaMarkInk', hi: 'metaHi', flare: 'metaFlare',
  shadow: 'metaShadow',
  'si-tag': 'metaStandInTag', 'si-line': 'metaStandInLine',
  'fb-plate': 'metaFallbackPlate', 'fb-plate-alt': 'metaFallbackPlateAlt', 'fb-line': 'metaFallbackLine', 'fb-tool': 'metaFallbackTool', 'fb-need': 'metaFallbackNeed',
};

/**
 * L8.8, the panel header (ruling R4: colours only, structure unchanged). In the dark page theme, the
 * direction frame's, it is the HUD's ice glass with a hud.edge line under it and the HUD's text.
 * [designed: 39] In the light page theme it keeps the page's roles, as before: the glass is the
 * region's own panel colour and the line is drawn in it, so nothing there changes.
 */
export const HEADER_ROLES = {
  dark: { 'rh-glass': chip.colours.glass, 'rh-edge': chip.colours.rim, 'rh-ink': chip.colours.text, 'rh-mute': chip.colours.textMute, 'rh-dot': chip.colours.hot },
  light: { 'rh-glass': 'metaPanel', 'rh-edge': 'metaPanel', 'rh-ink': 'metaInk', 'rh-mute': 'metaMute', 'rh-dot': 'metaMark' },
} as const satisfies Record<Theme, Record<string, PaletteName>>;

/**
 * L8.8's own numbers (it has no look file), fed by page theme as HEADER_ROLES are: `--rh-<name>`.
 * In the dark page theme, the alpha of the hud.edge line under it: 45 %, the value it shared with the
 * tier chip's rim (L2.4) until it was given its own. [designed: 39] The light page theme sets none, as
 * before: its line is drawn in the region's own panel colour.
 */
export const HEADER_NUMBERS = {
  dark: { rimAlpha: p(0.45) },
  light: {},
} as const satisfies Record<Theme, Record<string, Param>>;

/** The overlays' look files, by the prefix of their CSS numbers. */
export const HUD_LOOKS = { chip, notes, card, legend, ctl: controls, word, hint } as const satisfies Record<string, AssetLook>;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const trim = (n: number) => String(+n.toFixed(4));
/**
 * One number as a CSS value, its unit read from its name: `…Px` px, `…Ms` ms, `tracking` em,
 * `…Opacity` and `…Weight` a plain number, anything else a share written as a percentage (an alpha, a tint).
 * A number CSS does not draw with (the anchor radius, a layout fact) gives null.
 */
function cssNumber(name: string, param: Param | Tuned): [name: string, value: string] | null {
  const value = valueOf(param);
  if (name === 'anchorRadius') return null;
  if (name.endsWith('Px')) return [kebab(name.slice(0, -2)), `${trim(value)}px`];
  if (name.endsWith('Ms')) return [kebab(name.slice(0, -2)), `${trim(value)}ms`];
  if (name === 'tracking') return [name, `${trim(value)}em`];
  if (name.endsWith('Opacity') || name.endsWith('Weight')) return [kebab(name), trim(value)];
  return [kebab(name), `${trim(value * 100)}%`];
}

/** The HUD's numbers as custom properties: `--chip-glass-alpha:86%`, `--ctl-corner-clip:6px`, and so on. */
export function hudNumbers(): Record<string, string> {
  const out: Record<string, string> = { 'hud-t': `${valueOf(chip.params.hoverMs)}ms` };
  for (const [prefix, own] of Object.entries(HUD_LOOKS)) {
    for (const [name, param] of Object.entries(own.params as Record<string, Param | Tuned>)) {
      const made = cssNumber(name, param);
      if (!made) continue;
      if (`${prefix}-${made[0]}` in out) throw new Error(`Two numbers of ${own.id} would share the custom property --${prefix}-${made[0]}.`);
      out[`${prefix}-${made[0]}`] = made[1];
    }
  }
  return out;
}

/**
 * One theme's roles as custom properties. The HUD's roles are painted from `hud`: at the page's root they
 * keep the dark values whatever the page theme (the HUD over the scene was only ever dark, and the page
 * reads one of them, the header dot's glow); the light HUD values apply over a light scene only (L9.7).
 */
const block = (theme: Theme, hud: Theme = theme) => [
  ...Object.entries({ ...PAGE_ROLES, ...HEADER_ROLES[theme] }).map(([role, key]) => `--${role}:${PALETTE[theme][key]};`),
  ...Object.entries(HUD_ROLES).map(([role, key]) => `--${role}:${PALETTE[hud][key]};`),
].join('');
const numbers = () => Object.entries(hudNumbers()).map(([name, value]) => `--${name}:${value};`).join('');

/** L8.8's numbers in a page theme, as custom properties: `--rh-rim-alpha:45%` in the dark one. */
export function headerNumbers(theme: Theme): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, param] of Object.entries(HEADER_NUMBERS[theme] as Record<string, Param>)) {
    const made = cssNumber(name, param);
    if (made) out[`rh-${made[0]}`] = made[1];
  }
  return out;
}
const header = (theme: Theme) => Object.entries(headerNumbers(theme)).map(([name, value]) => `--${name}:${value};`).join('');

/**
 * The style sheet text: one block per page theme, and the HUD (`.hud`, `.g-labels`) in the dark one,
 * unless the scene under it is light (L9.7, `[data-scene=light]` on the stage): then in the light one.
 * layout/build.mjs scopes the two blocks to the centre region by their exact selectors (scopePalette).
 */
export function paletteCss(): string {
  return `[data-theme=light]{color-scheme:light;${block('light', 'dark')}${header('light')}--glow-k:11%;--scan-k:3.5%}\n`
    + `[data-theme=dark],.hud,.g-labels{color-scheme:dark;${block('dark')}${header('dark')}--glow-k:17%;--scan-k:2.5%;${numbers()}}\n`
    // L9.7 light-scene: over a light scene the HUD is light glass too (the panel's stage carries data-scene)
    + `[data-scene=light] .hud,[data-scene=light] .g-labels{color-scheme:light;${block('light')}${header('light')}--glow-k:11%;--scan-k:3.5%;${numbers()}}`;
}
