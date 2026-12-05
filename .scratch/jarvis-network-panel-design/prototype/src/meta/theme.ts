/**
 * The page's CSS custom properties, generated from the shared look so that meta.css names no colour
 * and no HUD number.
 *
 * ONE RULE (redesign spec D11): the page follows its theme, and everything drawn over the scene is
 * dark. The page roles are the Jarvis prototype's (template.html): light is the lavender sheet, dark
 * the night console. The in-panel overlays (L2.4, L2.5, L8.3 to L8.7) sit over the scene, which is
 * dark in both themes, so they take the dark block whatever the page's theme: each is, or sits in, a
 * `.hud` element or the chip layer `.g-labels`. Only the panel header (L8.8) follows the page.
 *
 * The HUD's colour roles come from the M07 family and the overlays' own look files
 * (src/look/assets/<overlay id>.ts), and so do its numbers: `--<overlay>-<name>`, in the same dark
 * block, so they resolve wherever the HUD is drawn.
 */
import { MATERIALS, PALETTE, valueOf } from '../look/index.ts';
import type { AssetLook, PaletteName, Param, Tuned } from '../look/index.ts';
import type { Theme } from '../contract.ts';
import chip from '../look/assets/l2-tier-label.ts';
import notes from '../look/assets/l2-notes-wedge-label.ts';
import card from '../look/assets/l8-hover-card.ts';
import legend from '../look/assets/l8-legend.ts';
import controls from '../look/assets/l8-controls.ts';
import word from '../look/assets/l8-galaxy-word.ts';
import hint from '../look/assets/l8-hint.ts';

const M07 = MATERIALS.M07.colours as Record<'glass' | 'edge' | 'hot' | 'text' | 'textMute', PaletteName>;

/** The legend and hover-card swatches (D11): the scene's own colours, as the legend's look file names them. */
export const SWATCH_ROLES = {
  'k-tool': legend.colours.tool, 'k-need': legend.colours.need, 'k-cluster': legend.colours.cluster, 'k-tier': legend.colours.tier, 'k-note': legend.colours.note,
  'k-attention': legend.colours.attention, 'k-active': legend.colours.active, 'k-idle': legend.colours.idle, 'k-retired': legend.colours.retired, 'k-strike': legend.colours.strike,
} as const satisfies Record<string, PaletteName>;

/** The HUD's colour roles (M07): what every in-panel overlay draws with. */
export const HUD_ROLES = {
  'hud-glass': M07.glass, 'hud-edge': M07.edge, 'hud-neon': M07.hot, 'hud-text': M07.text, 'hud-mute': M07.textMute,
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

const ROLES: Record<string, PaletteName> = { ...PAGE_ROLES, ...HUD_ROLES };

/** The overlays' look files, by the prefix of their CSS numbers. */
export const HUD_LOOKS = { chip, notes, card, legend, ctl: controls, word, hint } as const satisfies Record<string, AssetLook>;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const trim = (n: number) => String(+n.toFixed(4));
/**
 * One number as a CSS value, its unit read from its name: `…Px` px, `…Ms` ms, `tracking` em,
 * `…Opacity` a plain number, anything else a share written as a percentage (an alpha, a tint).
 * A number CSS does not draw with (the anchor radius, a layout fact) gives null.
 */
function cssNumber(name: string, param: Param | Tuned): [name: string, value: string] | null {
  const value = valueOf(param);
  if (name === 'anchorRadius') return null;
  if (name.endsWith('Px')) return [kebab(name.slice(0, -2)), `${trim(value)}px`];
  if (name.endsWith('Ms')) return [kebab(name.slice(0, -2)), `${trim(value)}ms`];
  if (name === 'tracking') return [name, `${trim(value)}em`];
  if (name.endsWith('Opacity')) return [kebab(name), trim(value)];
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

const block = (theme: Theme) => Object.entries(ROLES).map(([role, key]) => `--${role}:${PALETTE[theme][key]};`).join('');
const numbers = () => Object.entries(hudNumbers()).map(([name, value]) => `--${name}:${value};`).join('');

/**
 * The style sheet text: one block per page theme, and the HUD (`.hud`, `.g-labels`) in the dark one.
 * layout/build.mjs scopes the two blocks to the centre region by their exact selectors (scopePalette).
 */
export function paletteCss(): string {
  return `[data-theme=light]{color-scheme:light;${block('light')}--glow-k:11%;--scan-k:3.5%}\n`
    + `[data-theme=dark],.hud,.g-labels{color-scheme:dark;${block('dark')}--glow-k:17%;--scan-k:2.5%;${numbers()}}`;
}
