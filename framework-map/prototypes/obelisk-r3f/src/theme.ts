/**
 * theme: the page with the obelisk in its dark and its light mode. The dark mode is the black glass
 * of the specimen. The light mode is the same stone in platinum and silver on an ivory page: ivory
 * for what is light, platinum and silver and their deeper shades for what is dark.
 *
 * The scene's values (the glass, the cubes, the tokens the canvases draw with) are held in objects
 * that everything reads when it is made. `applyTheme` sets them to one mode's values; what is drawn
 * with them is then made again by the page.
 *
 * A colour on a light ground looks paler and flatter than the same colour on a dark one, so the
 * light mode's step colours are deeper and more saturated than the dark mode's, and a cube there
 * gives off less light of its own.
 */
import { CRYSTAL, GLASS, LOOK_HUES } from './asset/glass';
import { TOKENS } from './spec';

export type Theme = 'dark' | 'light';
export const THEMES: readonly Theme[] = ['dark', 'light'];

/** How a cut in the stone is drawn: of a stone that is off, at rest, under the pointer, and on. */
export type Tone = 'dormant' | 'rest' | 'hover' | 'on';

/**
 * The cuts of the stone: the colour of each tone, and the wall of the cut that the light leaves in
 * shadow. A cut in the light stone is dark already, so its wall is not drawn.
 */
export const STONE: { cut: Record<Tone, string>; wall: string | null } = {
  cut: { dormant: '#3B3936', rest: '#7F7C76', hover: '#C6C2BA', on: '#F2EFE8' },
  wall: 'rgba(0, 0, 0, 0.85)',
};

const MODES = {
  dark: {
    glass: { ...GLASS },
    hues: { ...LOOK_HUES },
    crystal: { ...CRYSTAL },
    tokens: { ...TOKENS },
    stone: { cut: { ...STONE.cut }, wall: STONE.wall },
  },
  light: {
    glass: {
      ...GLASS,
      stage: '#FFFFFF',
      topFace: '#E5E4E2',
      sideFace: '#C0C0C0',
      cellFloor: '#F7F7EA',
      room: '#4A4A48',
      ambient: { colour: '#FFFFFF', strength: 2.1 },
      direct: { colour: '#FFFFF0', strength: 0.8, position: GLASS.direct.position },
      contact: 0.2,
    },
    hues: { committed: '#009C18', planned: '#0091E0', optional: '#6B56BE', guarded: '#E5124E', faded: '#C0C0C0', accent: '#00A67C' },
    crystal: { body: '#FBFBF2', tint: 0.3, glow: 0.04, veil: 0, side: 0.72 },
    tokens: {
      ...TOKENS,
      stage: '#FFFFFF',
      plateTop: '#E5E4E2',
      plateTopLit: '#F0EFEA',
      plateSide: '#C0C0C0',
      plateSideLit: '#D2D2D0',
      cellFloor: '#F7F7EA',
      rim: '#C0C0C0',
      rimLit: '#8E8E8C',
      accent: '#008A66',
      count: '#7A5C00',
      ink: '#262624',
      inkStrong: '#FFFFF0',
      muted: '#6A6966',
    },
    stone: { cut: { dormant: '#CFCECB', rest: '#8B8A87', hover: '#55544F', on: '#1E1E1C' }, wall: null },
  },
} satisfies Record<Theme, unknown>;

let applied: Theme = 'dark';

/** Sets the scene's values and the page's tokens to one mode. */
export function applyTheme(theme: Theme): void {
  if (applied !== theme) {
    const mode = MODES[theme];
    Object.assign(GLASS, mode.glass);
    Object.assign(LOOK_HUES, mode.hues);
    Object.assign(CRYSTAL, mode.crystal);
    Object.assign(TOKENS, mode.tokens);
    Object.assign(STONE, mode.stone);
    applied = theme;
  }
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  root.style.background = TOKENS.stage;
}
